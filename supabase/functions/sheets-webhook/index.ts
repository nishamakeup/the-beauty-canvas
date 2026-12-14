import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { dispatchNotifications } from '../_shared/notifications.ts';
import { getServiceRoleClient } from '../_shared/supabaseAdmin.ts';

const VALID_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUOTATION_SENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
];

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  NEW: ['CONTACTED', 'QUOTATION_SENT', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  CONTACTED: ['QUOTATION_SENT', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  QUOTATION_SENT: ['AWAITING_CONFIRMATION', 'CONFIRMED', 'CONTACTED', 'CANCELLED'],
  AWAITING_CONFIRMATION: ['CONFIRMED', 'QUOTATION_SENT', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: ['NEW', 'CONTACTED'],
};

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);

  const expectedSecret = Deno.env.get('APPS_SCRIPT_WEBHOOK_SECRET');
  const providedSecret = req.headers.get('X-Apps-Script-Secret') ?? '';
  if (!expectedSecret || !constantTimeEquals(providedSecret, expectedSecret)) {
    return jsonResponse({ error: 'Unauthorized webhook caller' }, 401, corsHeaders);
  }

  try {
    const adminClient = getServiceRoleClient();
    const body = (await req.json()) as {
      enquiry_code: string;
      status?: string;
      internal_notes?: string;
      confirmed_appointment_date?: string;
      confirmed_start_time?: string;
      confirmed_end_time?: string;
      expected_version?: number;
      editor_email?: string;
    };

    if (!body.enquiry_code) {
      return jsonResponse({ error: 'enquiry_code is required' }, 400, corsHeaders);
    }

    const { data: enquiry, error: fetchErr } = await adminClient
      .from('enquiries')
      .select('*')
      .eq('enquiry_code', body.enquiry_code)
      .maybeSingle();

    if (fetchErr || !enquiry) {
      await adminClient.from('sync_logs').insert({
        enquiry_code: body.enquiry_code,
        direction: 'SHEETS_TO_SUPABASE',
        status: 'FAILED',
        details: `Enquiry ${body.enquiry_code} not found during Google Sheets edit webhook.`,
      });
      return jsonResponse({ error: 'Enquiry not found' }, 404, corsHeaders);
    }

    // Conflict detection via optimistic version check — preserve original data on conflict
    if (
      typeof body.expected_version === 'number' &&
      body.expected_version !== enquiry.version
    ) {
      await adminClient.from('sync_logs').insert({
        enquiry_id: enquiry.id,
        enquiry_code: enquiry.enquiry_code,
        direction: 'SHEETS_TO_SUPABASE',
        status: 'CONFLICT',
        details: `Version conflict: Sheets expected v${body.expected_version}, Supabase is at v${enquiry.version}. Original record preserved.`,
        conflict_payload: body as unknown as Record<string, unknown>,
      });
      return jsonResponse(
        {
          error: 'Version conflict detected; original Supabase record preserved',
          current_version: enquiry.version,
        },
        409,
        corsHeaders
      );
    }

    // Validate approved operational columns only (customer fields are NEVER overwritten)
    const nextStatus = body.status ? body.status.trim().toUpperCase() : enquiry.status;
    if (!VALID_STATUSES.includes(nextStatus)) {
      return jsonResponse({ error: `Invalid status value: ${nextStatus}` }, 400, corsHeaders);
    }

    if (
      nextStatus !== enquiry.status &&
      !(ALLOWED_TRANSITIONS[enquiry.status] ?? []).includes(nextStatus)
    ) {
      await adminClient.from('sync_logs').insert({
        enquiry_id: enquiry.id,
        enquiry_code: enquiry.enquiry_code,
        direction: 'SHEETS_TO_SUPABASE',
        status: 'CONFLICT',
        details: `Disallowed transition from ${enquiry.status} to ${nextStatus} via Google Sheets.`,
        conflict_payload: body as unknown as Record<string, unknown>,
      });
      return jsonResponse(
        { error: `Invalid status transition: ${enquiry.status} -> ${nextStatus}` },
        409,
        corsHeaders
      );
    }

    // If confirming from Sheets, use the transactional confirmation RPC
    if (nextStatus === 'CONFIRMED' && enquiry.status !== 'CONFIRMED') {
      const apptDate = body.confirmed_appointment_date || enquiry.preferred_date;
      const startTime = body.confirmed_start_time || enquiry.preferred_time;
      let endTime = body.confirmed_end_time || '';
      if (!endTime || endTime <= startTime) {
        const [h, m] = startTime.split(':').map(Number);
        const total = Math.min(23 * 60 + 59, (Number.isFinite(h) ? h : 10) * 60 + (Number.isFinite(m) ? m : 0) + 120);
        endTime = `${Math.floor(total / 60).toString().padStart(2, '0')}:${(total % 60).toString().padStart(2, '0')}`;
      }

      const { data: confirmResult, error: confirmErr } = await adminClient.rpc(
        'confirm_enquiry_appointment',
        {
          p_enquiry_id: enquiry.id,
          p_appointment_date: apptDate,
          p_start_time: startTime,
          p_end_time: endTime,
          p_notes: body.internal_notes ?? enquiry.internal_notes,
          p_override_conflict: false,
          p_actor_user_id: null,
          p_source: 'GOOGLE_SHEETS',
        }
      );

      if (confirmErr || confirmResult?.result === 'CONFLICT') {
        await adminClient.from('sync_logs').insert({
          enquiry_id: enquiry.id,
          enquiry_code: enquiry.enquiry_code,
          direction: 'SHEETS_TO_SUPABASE',
          status: 'CONFLICT',
          details: 'Appointment slot conflict prevented confirmation from Google Sheets.',
          conflict_payload: (confirmResult ?? body) as Record<string, unknown>,
        });
        return jsonResponse(
          { error: 'Appointment conflict detected', details: confirmResult },
          409,
          corsHeaders
        );
      }

      await adminClient.from('sync_logs').insert({
        enquiry_id: enquiry.id,
        enquiry_code: enquiry.enquiry_code,
        direction: 'SHEETS_TO_SUPABASE',
        status: 'SUCCESS',
        details: `Confirmed enquiry via Google Sheets by ${body.editor_email ?? 'sheet editor'}`,
      });

      await dispatchNotifications(adminClient, {
        eventType: 'BOOKING_CONFIRMED',
        enquiryId: enquiry.id,
        enquiryCode: enquiry.enquiry_code,
        customerName: enquiry.customer_name,
        customerPhone: enquiry.phone,
        customerEmail: enquiry.email,
        consentToContact: enquiry.consent_to_contact,
        serviceName: enquiry.service_name_snapshot,
        preferredDate: apptDate,
        preferredTime: startTime,
        eventLocation: enquiry.event_location,
      });

      return jsonResponse({ success: true, result: confirmResult }, 200, corsHeaders);
    }

    // Standard operational update (status + internal_notes)
    const newVersion = enquiry.version + 1;
    const { data: updated, error: updateErr } = await adminClient
      .from('enquiries')
      .update({
        status: nextStatus,
        internal_notes:
          body.internal_notes !== undefined ? body.internal_notes : enquiry.internal_notes,
        version: newVersion,
        sheets_last_synced_at: new Date().toISOString(),
      })
      .eq('id', enquiry.id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return jsonResponse({ error: 'Failed to update enquiry from Sheets' }, 500, corsHeaders);
    }

    if (nextStatus !== enquiry.status) {
      await adminClient.from('enquiry_status_history').insert({
        enquiry_id: enquiry.id,
        previous_status: enquiry.status,
        new_status: nextStatus,
        changed_by_source: 'GOOGLE_SHEETS',
        note: `Updated via Google Sheets by ${body.editor_email ?? 'owner'}`,
      });
    }

    await adminClient.from('sync_logs').insert({
      enquiry_id: enquiry.id,
      enquiry_code: enquiry.enquiry_code,
      direction: 'SHEETS_TO_SUPABASE',
      status: 'SUCCESS',
      details: `Updated operational fields from Google Sheets (v${newVersion}).`,
    });

    return jsonResponse({ success: true, enquiry: updated }, 200, corsHeaders);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500,
      corsHeaders
    );
  }
});
