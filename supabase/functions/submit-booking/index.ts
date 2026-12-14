import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { dispatchNotifications } from '../_shared/notifications.ts';
import { syncEnquiryToSheets } from '../_shared/sheets.ts';
import { getServiceRoleClient, sha256Hex } from '../_shared/supabaseAdmin.ts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sanitize(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (hasPlus) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

function generateEnquiryCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomBytes = new Uint8Array(3);
  crypto.getRandomValues(randomBytes);
  const codePart = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
    .slice(0, 5);
  return `TBC-${datePart}-${codePart}`;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;

    // 1. Honeypot anti-spam trap
    if (sanitize(body.website_url, 200).length > 0) {
      return jsonResponse({ error: 'Spam check failed' }, 400, corsHeaders);
    }

    // 2. Optional Cloudflare Turnstile verification if configured
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
    if (turnstileSecret) {
      const token = sanitize(body.turnstile_token, 2048);
      if (!token) {
        return jsonResponse({ error: 'Verification challenge is required' }, 400, corsHeaders);
      }
      const verifyRes = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ secret: turnstileSecret, response: token }),
        }
      );
      const verifyData = (await verifyRes.json()) as { success?: boolean };
      if (!verifyData.success) {
        return jsonResponse({ error: 'Verification challenge failed' }, 400, corsHeaders);
      }
    }

    // 3. Validate fields on backend
    const customerName = sanitize(body.customer_name, 120);
    const rawPhone = sanitize(body.phone, 24);
    const digits = rawPhone.replace(/\D/g, '');
    const email = sanitize(body.email, 160);
    const serviceId = sanitize(body.service_id, 64);
    const preferredDate = sanitize(body.preferred_date, 10);
    const preferredTime = sanitize(body.preferred_time, 10);
    const eventDate = sanitize(body.event_date, 10);
    const eventLocation = sanitize(body.event_location, 200);
    const additionalRequirements = sanitize(body.additional_requirements, 1000);
    const preferredComm = sanitize(body.preferred_communication, 20) || 'WHATSAPP';
    const consentToContact = body.consent_to_contact === true;
    const language = body.language === 'hi' ? 'hi' : 'en';

    if (customerName.length < 2) {
      return jsonResponse({ error: 'Customer name is required' }, 400, corsHeaders);
    }
    if (digits.length < 10 || digits.length > 15) {
      return jsonResponse({ error: 'Valid phone number is required' }, 400, corsHeaders);
    }
    if (email && !EMAIL_RE.test(email)) {
      return jsonResponse({ error: 'Invalid email address' }, 400, corsHeaders);
    }
    if (!UUID_RE.test(serviceId)) {
      return jsonResponse({ error: 'Valid service selection is required' }, 400, corsHeaders);
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    if (!ISO_DATE_RE.test(preferredDate) || preferredDate < todayIso) {
      return jsonResponse({ error: 'Valid future or today preferred date is required' }, 400, corsHeaders);
    }
    if (!TIME_24_RE.test(preferredTime)) {
      return jsonResponse({ error: 'Valid preferred time (HH:MM) is required' }, 400, corsHeaders);
    }
    if (eventDate && !ISO_DATE_RE.test(eventDate)) {
      return jsonResponse({ error: 'Invalid event date format' }, 400, corsHeaders);
    }
    if (eventLocation.length < 2) {
      return jsonResponse({ error: 'Event location is required' }, 400, corsHeaders);
    }
    if (!['WHATSAPP', 'PHONE', 'EMAIL'].includes(preferredComm)) {
      return jsonResponse({ error: 'Invalid preferred communication method' }, 400, corsHeaders);
    }
    if (preferredComm === 'EMAIL' && !email) {
      return jsonResponse({ error: 'Email is required for email communication' }, 400, corsHeaders);
    }
    if (!consentToContact) {
      return jsonResponse({ error: 'Consent to be contacted is required' }, 400, corsHeaders);
    }

    const adminClient = getServiceRoleClient();
    const normalizedPhone = normalizePhone(rawPhone);

    // 4. Rate limiting (5 requests per 15 minutes per IP hash or phone hash)
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('cf-connecting-ip') ||
      'unknown';
    const ipHash = await sha256Hex(`ip:${clientIp}`);
    const phoneHash = await sha256Hex(`phone:${normalizedPhone}`);
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    const { count: recentIpCount } = await adminClient
      .from('booking_rate_limits')
      .select('id', { count: 'exact', head: true })
      .in('identifier_hash', [ipHash, phoneHash])
      .gte('created_at', fifteenMinAgo);

    if ((recentIpCount ?? 0) >= 5) {
      return jsonResponse(
        { error: 'Too many booking requests submitted recently. Please wait and try again.' },
        429,
        corsHeaders
      );
    }

    await adminClient.from('booking_rate_limits').insert([
      { identifier_hash: ipHash },
      { identifier_hash: phoneHash },
    ]);

    // 5. Verify requested service is active
    const { data: serviceRow, error: serviceErr } = await adminClient
      .from('services')
      .select('id, name_en, name_hi, is_active')
      .eq('id', serviceId)
      .eq('is_active', true)
      .maybeSingle();

    if (serviceErr || !serviceRow) {
      return jsonResponse({ error: 'Selected service is unavailable' }, 400, corsHeaders);
    }

    // 6. Check full-day blocked availability
    const { data: availabilityData } = await adminClient.rpc('get_public_availability', {
      p_date: preferredDate,
    });

    if (availabilityData?.is_full_day_blocked) {
      return jsonResponse(
        { error: 'Selected date is unavailable. Please choose another date.' },
        409,
        corsHeaders
      );
    }

    // 7. Insert enquiry with status NEW (never auto-confirm!)
    const enquiryCode = generateEnquiryCode();
    const { data: enquiry, error: insertErr } = await adminClient
      .from('enquiries')
      .insert({
        enquiry_code: enquiryCode,
        customer_name: customerName,
        phone: normalizedPhone,
        email: email || null,
        service_id: serviceRow.id,
        service_name_snapshot: serviceRow.name_en,
        preferred_date: preferredDate,
        preferred_time: preferredTime,
        event_date: eventDate || null,
        event_location: eventLocation,
        additional_requirements: additionalRequirements || null,
        preferred_communication: preferredComm,
        consent_to_contact: true,
        language,
        status: 'NEW',
        source: 'WEBSITE',
      })
      .select('*')
      .single();

    if (insertErr || !enquiry) {
      return jsonResponse({ error: 'Unable to save booking request' }, 500, corsHeaders);
    }

    // Record initial status history
    await adminClient.from('enquiry_status_history').insert({
      enquiry_id: enquiry.id,
      previous_status: null,
      new_status: 'NEW',
      changed_by_source: 'WEBSITE',
      note: 'Booking request submitted via public website',
    });

    // 8. Dispatch Notifications & Synchronise to Google Sheets (non-blocking failure handling)
    await dispatchNotifications(adminClient, {
      eventType: 'NEW_ENQUIRY',
      enquiryId: enquiry.id,
      enquiryCode: enquiry.enquiry_code,
      customerName: enquiry.customer_name,
      customerPhone: enquiry.phone,
      customerEmail: enquiry.email,
      consentToContact: enquiry.consent_to_contact,
      serviceName: enquiry.service_name_snapshot,
      preferredDate: enquiry.preferred_date,
      preferredTime: enquiry.preferred_time,
      eventLocation: enquiry.event_location,
    });

    const syncResult = await syncEnquiryToSheets(adminClient, enquiry.id);
    if (syncResult.status === 'FAILED') {
      await dispatchNotifications(adminClient, {
        eventType: 'SYNC_FAILURE',
        enquiryId: enquiry.id,
        enquiryCode: enquiry.enquiry_code,
        detailsText: `Google Sheets sync failed for ${enquiry.enquiry_code}: ${syncResult.details}`,
      });
    }

    return jsonResponse(
      {
        success: true,
        enquiry_id: enquiry.id,
        enquiry_code: enquiry.enquiry_code,
        status: 'NEW',
        submitted_at: enquiry.created_at,
        message:
          'Your booking request has been received. Nisha will review your request and contact you to confirm the appointment.',
      },
      201,
      corsHeaders
    );
  } catch (err) {
    console.error('submit-booking error:', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'Internal server error' }, 500, corsHeaders);
  }
});
