import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { dispatchNotifications } from '../_shared/notifications.ts';
import { syncEnquiryToSheets } from '../_shared/sheets.ts';
import { requireAdminUser } from '../_shared/supabaseAdmin.ts';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  NEW: ['CONTACTED', 'QUOTATION_SENT', 'AWAITING_CONFIRMATION', 'CANCELLED'],
  CONTACTED: ['QUOTATION_SENT', 'AWAITING_CONFIRMATION', 'CANCELLED'],
  QUOTATION_SENT: ['AWAITING_CONFIRMATION', 'CONTACTED', 'CANCELLED'],
  AWAITING_CONFIRMATION: ['QUOTATION_SENT', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: ['NEW', 'CONTACTED'],
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);

  try {
    const { adminClient, authUserId } = await requireAdminUser(req);
    const body = (await req.json()) as {
      enquiry_id: string;
      new_status?: string;
      internal_notes?: string;
      reschedule?: {
        appointment_id: string;
        appointment_date: string;
        start_time: string;
        end_time: string;
      };
    };

    if (!body.enquiry_id) {
      return jsonResponse({ error: 'enquiry_id is required' }, 400, corsHeaders);
    }

    const { data: enquiry, error: fetchErr } = await adminClient
      .from('enquiries')
      .select('*')
      .eq('id', body.enquiry_id)
      .single();

    if (fetchErr || !enquiry) {
      return jsonResponse({ error: 'Enquiry not found' }, 404, corsHeaders);
    }

    // Handle appointment rescheduling separately if requested
    if (body.reschedule) {
      const r = body.reschedule;
      if (r.end_time <= r.start_time) {
        return jsonResponse({ error: 'End time must be after start time' }, 400, corsHeaders);
      }
      const { data: updatedAppt, error: apptErr } = await adminClient
        .from('appointments')
        .update({
          appointment_date: r.appointment_date,
          start_time: r.start_time,
          end_time: r.end_time,
          status: 'RESCHEDULED',
        })
        .eq('id', r.appointment_id)
        .eq('enquiry_id', enquiry.id)
        .select('*')
        .single();

      if (apptErr || !updatedAppt) {
        return jsonResponse({ error: 'Unable to reschedule appointment' }, 400, corsHeaders);
      }

      await adminClient.from('enquiry_status_history').insert({
        enquiry_id: enquiry.id,
        previous_status: enquiry.status,
        new_status: enquiry.status,
        changed_by_user_id: authUserId,
        changed_by_source: 'ANDROID_APP',
        note: `Appointment rescheduled to ${r.appointment_date} ${r.start_time}-${r.end_time}`,
      });

      await dispatchNotifications(adminClient, {
        eventType: 'BOOKING_RESCHEDULED',
        enquiryId: enquiry.id,
        appointmentId: updatedAppt.id,
        enquiryCode: enquiry.enquiry_code,
        customerName: enquiry.customer_name,
        customerPhone: enquiry.phone,
        customerEmail: enquiry.email,
        consentToContact: enquiry.consent_to_contact,
        serviceName: updatedAppt.service_name,
        preferredDate: updatedAppt.appointment_date,
        preferredTime: `${updatedAppt.start_time} - ${updatedAppt.end_time}`,
        eventLocation: updatedAppt.event_location,
      });

      await syncEnquiryToSheets(adminClient, enquiry.id);
      return jsonResponse({ enquiry, appointment: updatedAppt }, 200, corsHeaders);
    }

    // Validate status transition (CONFIRMED must go through confirm-enquiry)
    const nextStatus = body.new_status ?? enquiry.status;
    if (nextStatus !== enquiry.status) {
      if (nextStatus === 'CONFIRMED') {
        return jsonResponse(
          { error: 'Use confirm-enquiry endpoint to confirm appointments' },
          400,
          corsHeaders
        );
      }
      const allowed = ALLOWED_TRANSITIONS[enquiry.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        return jsonResponse(
          { error: `Invalid status transition from ${enquiry.status} to ${nextStatus}` },
          400,
          corsHeaders
        );
      }
    }

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      version: enquiry.version + 1,
    };
    if (body.internal_notes !== undefined) {
      updatePayload.internal_notes = body.internal_notes;
    }

    const { data: updated, error: updateErr } = await adminClient
      .from('enquiries')
      .update(updatePayload)
      .eq('id', enquiry.id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return jsonResponse({ error: 'Failed to update enquiry' }, 500, corsHeaders);
    }

    if (nextStatus !== enquiry.status) {
      await adminClient.from('enquiry_status_history').insert({
        enquiry_id: enquiry.id,
        previous_status: enquiry.status,
        new_status: nextStatus,
        changed_by_user_id: authUserId,
        changed_by_source: 'ANDROID_APP',
        note: body.internal_notes ?? `Status updated to ${nextStatus}`,
      });

      if (nextStatus === 'CANCELLED' || nextStatus === 'COMPLETED') {
        await adminClient
          .from('appointments')
          .update({ status: nextStatus })
          .eq('enquiry_id', enquiry.id)
          .neq('status', 'CANCELLED');
      }

      if (nextStatus === 'CANCELLED') {
        await dispatchNotifications(adminClient, {
          eventType: 'BOOKING_CANCELLED',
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
      }
    }

    await syncEnquiryToSheets(adminClient, enquiry.id);
    return jsonResponse({ enquiry: updated }, 200, corsHeaders);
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
