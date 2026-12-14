import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getServiceRoleClient } from '../_shared/supabaseAdmin.ts';

// One-time secure admin bootstrap for Nisha Sharma.
// Requires ADMIN_ONBOARDING_SECRET and works ONLY if no active OWNER exists yet.
serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);

  const expectedSecret = Deno.env.get('ADMIN_ONBOARDING_SECRET');
  const providedSecret = req.headers.get('X-Onboarding-Secret') ?? '';
  if (!expectedSecret || providedSecret !== expectedSecret) {
    return jsonResponse({ error: 'Unauthorized onboarding request' }, 401, corsHeaders);
  }

  try {
    const adminClient = getServiceRoleClient();
    const { count } = await adminClient
      .from('admin_users')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'OWNER')
      .eq('is_active', true);

    if ((count ?? 0) > 0) {
      return jsonResponse(
        { error: 'An active owner account is already onboarded.' },
        409,
        corsHeaders
      );
    }

    const body = (await req.json()) as {
      email: string;
      password: string;
      full_name?: string;
    };

    if (!body.email || !body.password || body.password.length < 10) {
      return jsonResponse(
        { error: 'Valid email and password (minimum 10 characters) are required.' },
        400,
        corsHeaders
      );
    }

    const { data: createdAuth, error: authErr } = await adminClient.auth.admin.createUser({
      email: body.email.trim().toLowerCase(),
      password: body.password,
      email_confirm: true,
    });

    if (authErr || !createdAuth.user) {
      return jsonResponse({ error: authErr?.message ?? 'Failed to create auth user' }, 400, corsHeaders);
    }

    const { data: adminRow, error: rowErr } = await adminClient
      .from('admin_users')
      .insert({
        auth_user_id: createdAuth.user.id,
        email: body.email.trim().toLowerCase(),
        full_name: body.full_name?.trim() || 'Nisha Sharma',
        role: 'OWNER',
        is_active: true,
      })
      .select('id, email, full_name, role')
      .single();

    if (rowErr) {
      return jsonResponse({ error: rowErr.message }, 500, corsHeaders);
    }

    return jsonResponse(
      {
        success: true,
        admin: adminRow,
        message: 'Initial owner account created. You may now sign in through the Android app.',
      },
      201,
      corsHeaders
    );
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500,
      corsHeaders
    );
  }
});
