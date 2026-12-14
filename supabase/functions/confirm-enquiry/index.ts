import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { dispatchNotifications } from '../_shared/notifications.ts';
import { syncEnquiryToSheets } from '../_shared/sheets.ts';
import { requireAdminUser } from '../_shared/supabaseAdmin.ts';

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  try {
    const { adminClient, authUserId } = await requireAdminUser(req);
    const body = (await req.json()) as {
      enquiry_id: string;
      appointment_date: string;
      start_time: string;
      end_time: string;
      notes?: string;
      override_conflict?: boolean;
    };

    if (!body.enquiry_id || !body.appointment_date || !body.start_time || !body.end_time) {
      return jsonResponse({ error: 'Missing required appointment confirmation fields' }, 400, corsHeaders);
    }

    if (body.end_time <= body.start_time) {
      return jsonResponse({ error: 'End time must be after start time' }, 400, corsHeaders);
    }

    const { data: rpcResult, error: rpcError } = await adminClient.rpc(
      'confirm_enquiry_appointment',
      {
        p_enquiry_id: body.enquiry_id,
        p_appointment_date: body.appointment_date,
        p_start_time: body.start_time,
        p_end_time: body.end_time,
        p_notes: body.notes ?? null,
        p_override_conflict: body.override_conflict === true,
        p_actor_user_id: authUserId,
        p_source: 'ANDROID_APP',
      }
    );

    if (rpcError) {
      return jsonResponse({ error: rpcError.message }, 400, corsHeaders);
    }

    if (rpcResult?.result === 'CONFLICT') {
      return jsonResponse(rpcResult, 409, corsHeaders);
    }

    if (rpcResult?.result === 'CONFIRMED' && rpcResult.appointment && rpcResult.enquiry) {
      const enquiry = rpcResult.enquiry;
      const appointment = rpcResult.appointment;

      await dispatchNotifications(adminClient, {
        eventType: 'BOOKING_CONFIRMED',
        enquiryId: enquiry.id,
        appointmentId: appointment.id,
        enquiryCode: enquiry.enquiry_code,
        customerName: enquiry.customer_name,
        customerPhone: enquiry.phone,
        customerEmail: enquiry.email,
        consentToContact: enquiry.consent_to_contact,
        serviceName: appointment.service_name,
        preferredDate: appointment.appointment_date,
        preferredTime: `${appointment.start_time} - ${appointment.end_time}`,
        eventLocation: appointment.event_location,
      });

      const syncResult = await syncEnquiryToSheets(adminClient, enquiry.id);
      if (syncResult.status === 'FAILED') {
        await dispatchNotifications(adminClient, {
          eventType: 'SYNC_FAILURE',
          enquiryId: enquiry.id,
          enquiryCode: enquiry.enquiry_code,
          detailsText: `Sheets sync failed after confirming ${enquiry.enquiry_code}: ${syncResult.details}`,
        });
      }
    }

    return jsonResponse(rpcResult, 200, corsHeaders);
  } catch (err) {
    if (err instanceof Response) {
      const text = await err.text();
      return new Response(text, {
        status: err.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500,
      corsHeaders
    );
  }
});
