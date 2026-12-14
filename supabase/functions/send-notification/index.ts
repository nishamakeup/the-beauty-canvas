import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { dispatchNotifications, type NotificationDispatchContext } from '../_shared/notifications.ts';
import { requireAdminUser } from '../_shared/supabaseAdmin.ts';

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);

  try {
    const { adminClient } = await requireAdminUser(req);
    const ctx = (await req.json()) as NotificationDispatchContext;
    if (!ctx.eventType) {
      return jsonResponse({ error: 'eventType is required' }, 400, corsHeaders);
    }

    await dispatchNotifications(adminClient, ctx);
    return jsonResponse({ success: true }, 200, corsHeaders);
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
