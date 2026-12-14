import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { getGoogleAccessToken, parseServiceAccountJson } from './googleAuth.ts';

export interface NotificationDispatchContext {
  eventType:
    | 'NEW_ENQUIRY'
    | 'BOOKING_CONFIRMED'
    | 'BOOKING_RESCHEDULED'
    | 'BOOKING_CANCELLED'
    | 'SYNC_FAILURE'
    | 'UPCOMING_REMINDER';
  enquiryId?: string | null;
  appointmentId?: string | null;
  enquiryCode?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string | null;
  consentToContact?: boolean;
  serviceName?: string;
  preferredDate?: string;
  preferredTime?: string;
  eventLocation?: string;
  detailsText?: string;
}

async function logNotification(
  adminClient: SupabaseClient,
  entry: {
    enquiry_id?: string | null;
    appointment_id?: string | null;
    channel: 'PUSH' | 'EMAIL' | 'WHATSAPP';
    recipient_type: 'OWNER' | 'CUSTOMER';
    recipient_target: string;
    event_type: string;
    status: 'SENT' | 'FAILED' | 'AWAITING_CONFIGURATION' | 'SKIPPED_NO_CONSENT';
    provider_message_id?: string | null;
    error_message?: string | null;
    payload_summary?: Record<string, unknown>;
  }
) {
  await adminClient.from('notifications').insert({
    enquiry_id: entry.enquiry_id ?? null,
    appointment_id: entry.appointment_id ?? null,
    channel: entry.channel,
    recipient_type: entry.recipient_type,
    recipient_target: entry.recipient_target,
    event_type: entry.event_type,
    status: entry.status,
    provider_message_id: entry.provider_message_id ?? null,
    error_message: entry.error_message ?? null,
    payload_summary: entry.payload_summary ?? null,
  });
}

async function sendFcmPushToOwner(
  adminClient: SupabaseClient,
  ctx: NotificationDispatchContext,
  title: string,
  body: string
) {
  const fcmCreds = parseServiceAccountJson(Deno.env.get('FIREBASE_SERVICE_ACCOUNT_JSON'));
  const projectId = Deno.env.get('FIREBASE_PROJECT_ID') || fcmCreds?.project_id;

  const { data: tokens } = await adminClient
    .from('push_subscriptions')
    .select('id, device_token')
    .eq('is_active', true);

  if (!fcmCreds || !projectId) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'PUSH',
      recipient_type: 'OWNER',
      recipient_target: `devices:${tokens?.length ?? 0}`,
      event_type: ctx.eventType,
      status: 'AWAITING_CONFIGURATION',
      error_message: 'FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_PROJECT_ID is not configured.',
      payload_summary: { title, body },
    });
    return;
  }

  if (!tokens || tokens.length === 0) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'PUSH',
      recipient_type: 'OWNER',
      recipient_target: 'no-registered-devices',
      event_type: ctx.eventType,
      status: 'AWAITING_CONFIGURATION',
      error_message: 'No active Android device tokens registered yet.',
      payload_summary: { title, body },
    });
    return;
  }

  try {
    const accessToken = await getGoogleAccessToken(fcmCreds, [
      'https://www.googleapis.com/auth/firebase.messaging',
    ]);

    for (const row of tokens) {
      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: row.device_token,
              notification: { title, body },
              data: {
                event_type: ctx.eventType,
                enquiry_id: ctx.enquiryId ?? '',
                appointment_id: ctx.appointmentId ?? '',
                enquiry_code: ctx.enquiryCode ?? '',
              },
              android: {
                priority: 'high',
                notification: {
                  channel_id: 'beauty-canvas-alerts',
                },
              },
            },
          }),
        }
      );

      if (res.ok) {
        const result = (await res.json()) as { name?: string };
        await logNotification(adminClient, {
          enquiry_id: ctx.enquiryId,
          appointment_id: ctx.appointmentId,
          channel: 'PUSH',
          recipient_type: 'OWNER',
          recipient_target: row.device_token.slice(0, 12) + '...',
          event_type: ctx.eventType,
          status: 'SENT',
          provider_message_id: result.name ?? null,
          payload_summary: { title },
        });
      } else {
        const errBody = await res.text();
        // Deactivate unregistered tokens automatically
        if (res.status === 404 || errBody.includes('UNREGISTERED')) {
          await adminClient
            .from('push_subscriptions')
            .update({ is_active: false })
            .eq('id', row.id);
        }
        await logNotification(adminClient, {
          enquiry_id: ctx.enquiryId,
          appointment_id: ctx.appointmentId,
          channel: 'PUSH',
          recipient_type: 'OWNER',
          recipient_target: row.device_token.slice(0, 12) + '...',
          event_type: ctx.eventType,
          status: 'FAILED',
          error_message: `FCM ${res.status}: ${errBody.slice(0, 300)}`,
        });
      }
    }
  } catch (err) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'PUSH',
      recipient_type: 'OWNER',
      recipient_target: 'owner-devices',
      event_type: ctx.eventType,
      status: 'FAILED',
      error_message: err instanceof Error ? err.message : 'Push dispatch failed',
    });
  }
}

async function sendEmailMessage(
  adminClient: SupabaseClient,
  ctx: NotificationDispatchContext,
  recipientType: 'OWNER' | 'CUSTOMER',
  toEmail: string,
  subject: string,
  html: string
) {
  const appsScriptEmailUrl = Deno.env.get('APPS_SCRIPT_EMAIL_WEBHOOK_URL');
  const appsScriptSecret = Deno.env.get('APPS_SCRIPT_WEBHOOK_SECRET');
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const fromAddress = Deno.env.get('EMAIL_FROM_ADDRESS');

  // Option 1 (100% Free, no custom domain required): Google Apps Script Gmail Bridge
  if (appsScriptEmailUrl && appsScriptSecret && toEmail) {
    try {
      const res = await fetch(appsScriptEmailUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: appsScriptSecret,
          to: toEmail,
          subject,
          html,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        await logNotification(adminClient, {
          enquiry_id: ctx.enquiryId,
          appointment_id: ctx.appointmentId,
          channel: 'EMAIL',
          recipient_type: recipientType,
          recipient_target: toEmail,
          event_type: ctx.eventType,
          status: 'SENT',
          provider_message_id: 'gmail-apps-script',
          payload_summary: { subject },
        });
        return;
      }
      await logNotification(adminClient, {
        enquiry_id: ctx.enquiryId,
        appointment_id: ctx.appointmentId,
        channel: 'EMAIL',
        recipient_type: recipientType,
        recipient_target: toEmail,
        event_type: ctx.eventType,
        status: 'FAILED',
        error_message: `Apps Script email error: ${data.error || res.status}`,
      });
      return;
    } catch (err) {
      await logNotification(adminClient, {
        enquiry_id: ctx.enquiryId,
        appointment_id: ctx.appointmentId,
        channel: 'EMAIL',
        recipient_type: recipientType,
        recipient_target: toEmail,
        event_type: ctx.eventType,
        status: 'FAILED',
        error_message: err instanceof Error ? err.message : 'Apps Script email failed',
      });
      return;
    }
  }

  // Option 2: Resend API (if configured with a verified domain)
  if (!apiKey || !fromAddress || !toEmail) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'EMAIL',
      recipient_type: recipientType,
      recipient_target: toEmail || 'unconfigured',
      event_type: ctx.eventType,
      status: 'AWAITING_CONFIGURATION',
      error_message:
        'Email provider credentials (APPS_SCRIPT_EMAIL_WEBHOOK_URL or RESEND_API_KEY) or recipient email missing.',
      payload_summary: { subject },
    });
    return;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [toEmail],
        subject,
        html,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as { id?: string };
      await logNotification(adminClient, {
        enquiry_id: ctx.enquiryId,
        appointment_id: ctx.appointmentId,
        channel: 'EMAIL',
        recipient_type: recipientType,
        recipient_target: toEmail,
        event_type: ctx.eventType,
        status: 'SENT',
        provider_message_id: data.id ?? null,
        payload_summary: { subject },
      });
    } else {
      const errText = await res.text();
      await logNotification(adminClient, {
        enquiry_id: ctx.enquiryId,
        appointment_id: ctx.appointmentId,
        channel: 'EMAIL',
        recipient_type: recipientType,
        recipient_target: toEmail,
        event_type: ctx.eventType,
        status: 'FAILED',
        error_message: `Email API ${res.status}: ${errText.slice(0, 300)}`,
      });
    }
  } catch (err) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'EMAIL',
      recipient_type: recipientType,
      recipient_target: toEmail,
      event_type: ctx.eventType,
      status: 'FAILED',
      error_message: err instanceof Error ? err.message : 'Email request failed',
    });
  }
}

async function sendWhatsAppTemplate(
  adminClient: SupabaseClient,
  ctx: NotificationDispatchContext,
  recipientType: 'OWNER' | 'CUSTOMER',
  toPhone: string,
  templateName: string,
  bodyParams: string[]
) {
  const token = Deno.env.get('WHATSAPP_API_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  const apiVersion = Deno.env.get('WHATSAPP_API_VERSION') ?? 'v21.0';

  if (recipientType === 'CUSTOMER' && ctx.consentToContact === false) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'WHATSAPP',
      recipient_type: recipientType,
      recipient_target: toPhone,
      event_type: ctx.eventType,
      status: 'SKIPPED_NO_CONSENT',
      error_message: 'Customer consent_to_contact is false.',
    });
    return;
  }

  if (!token || !phoneNumberId || !toPhone) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'WHATSAPP',
      recipient_type: recipientType,
      recipient_target: toPhone || 'unconfigured',
      event_type: ctx.eventType,
      status: 'AWAITING_CONFIGURATION',
      error_message: 'WhatsApp Cloud API credentials (WHATSAPP_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID) or phone missing.',
      payload_summary: { templateName, bodyParams },
    });
    return;
  }

  const normalizedDigits = toPhone.replace(/\D/g, '');
  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: normalizedDigits,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: bodyParams.map((text) => ({ type: 'text', text })),
              },
            ],
          },
        }),
      }
    );

    if (res.ok) {
      const data = (await res.json()) as { messages?: Array<{ id?: string }> };
      await logNotification(adminClient, {
        enquiry_id: ctx.enquiryId,
        appointment_id: ctx.appointmentId,
        channel: 'WHATSAPP',
        recipient_type: recipientType,
        recipient_target: toPhone,
        event_type: ctx.eventType,
        status: 'SENT',
        provider_message_id: data.messages?.[0]?.id ?? null,
        payload_summary: { templateName },
      });
    } else {
      const errText = await res.text();
      await logNotification(adminClient, {
        enquiry_id: ctx.enquiryId,
        appointment_id: ctx.appointmentId,
        channel: 'WHATSAPP',
        recipient_type: recipientType,
        recipient_target: toPhone,
        event_type: ctx.eventType,
        status: 'FAILED',
        error_message: `WhatsApp API ${res.status}: ${errText.slice(0, 300)}`,
      });
    }
  } catch (err) {
    await logNotification(adminClient, {
      enquiry_id: ctx.enquiryId,
      appointment_id: ctx.appointmentId,
      channel: 'WHATSAPP',
      recipient_type: recipientType,
      recipient_target: toPhone,
      event_type: ctx.eventType,
      status: 'FAILED',
      error_message: err instanceof Error ? err.message : 'WhatsApp send failed',
    });
  }
}

export async function dispatchNotifications(
  adminClient: SupabaseClient,
  ctx: NotificationDispatchContext
): Promise<void> {
  const { data: prefsRow } = await adminClient
    .from('app_settings')
    .select('value')
    .eq('key', 'notification_preferences')
    .maybeSingle();

  const prefs = (prefsRow?.value ?? {}) as Record<string, boolean>;
  const ownerEmail = Deno.env.get('OWNER_NOTIFICATION_EMAIL') ?? '';
  const ownerPhone = Deno.env.get('WHATSAPP_OWNER_PHONE') ?? '';

  const titleMap: Record<NotificationDispatchContext['eventType'], string> = {
    NEW_ENQUIRY: `New Booking Request (${ctx.enquiryCode ?? ''})`,
    BOOKING_CONFIRMED: `Appointment Confirmed (${ctx.enquiryCode ?? ''})`,
    BOOKING_RESCHEDULED: `Appointment Rescheduled (${ctx.enquiryCode ?? ''})`,
    BOOKING_CANCELLED: `Booking Cancelled (${ctx.enquiryCode ?? ''})`,
    SYNC_FAILURE: `Google Sheets Sync Alert`,
    UPCOMING_REMINDER: `Upcoming Appointment Reminder`,
  };

  const title = titleMap[ctx.eventType];
  const summary =
    ctx.detailsText ??
    `${ctx.customerName ?? 'Client'} • ${ctx.serviceName ?? ''} • ${ctx.preferredDate ?? ''} ${ctx.preferredTime ?? ''}`.trim();

  // 1. Push notification to Nisha's Android device
  const pushEnabled =
    ctx.eventType === 'NEW_ENQUIRY'
      ? prefs.push_new_enquiry !== false
      : ctx.eventType === 'UPCOMING_REMINDER'
        ? prefs.push_upcoming_reminders !== false
        : prefs.push_booking_updates !== false;

  if (pushEnabled) {
    await sendFcmPushToOwner(adminClient, ctx, title, summary);
  }

  // 2. Owner Email
  if (prefs.email_owner_alerts !== false && ownerEmail) {
    await sendEmailMessage(
      adminClient,
      ctx,
      'OWNER',
      ownerEmail,
      `[THE BEAUTY CANVAS] ${title}`,
      `<p><strong>${title}</strong></p><p>${summary}</p><p>Location: ${ctx.eventLocation ?? '-'}</p>`
    );
  }

  // 3. Customer Email (only if email present and consented)
  if (
    prefs.email_customer_updates !== false &&
    ctx.customerEmail &&
    ctx.consentToContact !== false &&
    ctx.eventType !== 'SYNC_FAILURE'
  ) {
    const customerMsg =
      ctx.eventType === 'NEW_ENQUIRY'
        ? 'Your booking request has been received. Nisha Sharma will review your request and contact you to confirm the appointment.'
        : ctx.eventType === 'BOOKING_CONFIRMED'
          ? `Your appointment for ${ctx.serviceName ?? 'your requested service'} on ${ctx.preferredDate ?? ''} at ${ctx.preferredTime ?? ''} is confirmed.`
          : ctx.eventType === 'BOOKING_RESCHEDULED'
            ? `Your appointment has been rescheduled to ${ctx.preferredDate ?? ''} at ${ctx.preferredTime ?? ''}.`
            : `Your booking request (${ctx.enquiryCode ?? ''}) has been cancelled.`;

    await sendEmailMessage(
      adminClient,
      ctx,
      'CUSTOMER',
      ctx.customerEmail,
      `THE BEAUTY CANVAS by Nisha Sharma — ${title}`,
      `<p>Dear ${ctx.customerName ?? 'Guest'},</p><p>${customerMsg}</p><p>Reference ID: <strong>${ctx.enquiryCode ?? ''}</strong></p><p>Warm regards,<br/>THE BEAUTY CANVAS by Nisha Sharma</p>`
    );
  }

  // 4. WhatsApp Owner & Customer notifications
  if (prefs.whatsapp_owner_alerts !== false && ctx.eventType === 'NEW_ENQUIRY') {
    await sendWhatsAppTemplate(
      adminClient,
      ctx,
      'OWNER',
      ownerPhone,
      Deno.env.get('WHATSAPP_TEMPLATE_OWNER_NEW_ENQUIRY') ?? 'owner_new_enquiry',
      [
        ctx.enquiryCode ?? '',
        ctx.customerName ?? '',
        ctx.serviceName ?? '',
        `${ctx.preferredDate ?? ''} ${ctx.preferredTime ?? ''}`.trim(),
      ]
    );
  }

  if (
    prefs.whatsapp_customer_updates !== false &&
    ctx.customerPhone &&
    ['BOOKING_CONFIRMED', 'BOOKING_RESCHEDULED', 'BOOKING_CANCELLED'].includes(ctx.eventType)
  ) {
    const templateMap: Record<string, string> = {
      BOOKING_CONFIRMED:
        Deno.env.get('WHATSAPP_TEMPLATE_BOOKING_CONFIRMED') ?? 'booking_confirmed',
      BOOKING_RESCHEDULED:
        Deno.env.get('WHATSAPP_TEMPLATE_BOOKING_RESCHEDULED') ?? 'booking_rescheduled',
      BOOKING_CANCELLED:
        Deno.env.get('WHATSAPP_TEMPLATE_BOOKING_CANCELLED') ?? 'booking_cancelled',
    };

    await sendWhatsAppTemplate(
      adminClient,
      ctx,
      'CUSTOMER',
      ctx.customerPhone,
      templateMap[ctx.eventType],
      [
        ctx.customerName ?? '',
        ctx.enquiryCode ?? '',
        ctx.serviceName ?? '',
        `${ctx.preferredDate ?? ''} ${ctx.preferredTime ?? ''}`.trim(),
      ]
    );
  }
}
