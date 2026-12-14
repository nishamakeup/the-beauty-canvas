import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  syncAllEnquiriesToSheets,
  syncEnquiryToSheets,
  syncServicesCatalogToSheets,
} from '../_shared/sheets.ts';
import { requireAdminUser } from '../_shared/supabaseAdmin.ts';

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);

  try {
    const { adminClient } = await requireAdminUser(req);
    const body = (await req.json().catch(() => ({}))) as {
      mode?: 'enquiry' | 'services' | 'full';
      enquiry_id?: string;
    };

    const mode = body.mode ?? (body.enquiry_id ? 'enquiry' : 'full');

    if (mode === 'enquiry' && body.enquiry_id) {
      const result = await syncEnquiryToSheets(adminClient, body.enquiry_id);
      return jsonResponse(result, 200, corsHeaders);
    }

    if (mode === 'services') {
      const result = await syncServicesCatalogToSheets(adminClient);
      return jsonResponse(result, 200, corsHeaders);
    }

    // Batch full sync (uses <= 3 Sheets read calls total regardless of row count)
    const enquiriesResult = await syncAllEnquiriesToSheets(adminClient);
    const servicesResult = await syncServicesCatalogToSheets(adminClient);

    return jsonResponse(
      {
        enquiries_synced: enquiriesResult.enquiries_synced,
        enquiriesResult,
        servicesResult,
      },
      200,
      corsHeaders
    );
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
