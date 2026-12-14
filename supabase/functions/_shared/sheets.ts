import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { getGoogleAccessToken, parseServiceAccountJson } from './googleAuth.ts';

const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

async function upsertRowByKey(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  keyColumnIndex: number,
  keyValue: string,
  rowValues: Array<string | number | boolean | null>
): Promise<void> {
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values`;
  const range = `${sheetName}!A:Z`;

  const getRes = await fetch(`${baseUrl}/${encodeURIComponent(range)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!getRes.ok) {
    throw new Error(`Sheets read failed (${sheetName}): ${getRes.status} ${await getRes.text()}`);
  }
  const sheetData = (await getRes.json()) as { values?: string[][] };
  const rows = sheetData.values ?? [];

  let matchRowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    if ((rows[i]?.[keyColumnIndex] ?? '').trim() === keyValue) {
      matchRowNumber = i + 1;
      break;
    }
  }

  const normalizedValues = rowValues.map((v) => (v === null || v === undefined ? '' : String(v)));

  if (matchRowNumber > 0) {
    const updateRange = `${sheetName}!A${matchRowNumber}`;
    const putRes = await fetch(
      `${baseUrl}/${encodeURIComponent(updateRange)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [normalizedValues] }),
      }
    );
    if (!putRes.ok) {
      throw new Error(`Sheets update failed (${sheetName}): ${putRes.status} ${await putRes.text()}`);
    }
  } else {
    const appendRes = await fetch(
      `${baseUrl}/${encodeURIComponent(`${sheetName}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [normalizedValues] }),
      }
    );
    if (!appendRes.ok) {
      throw new Error(`Sheets append failed (${sheetName}): ${appendRes.status} ${await appendRes.text()}`);
    }
  }
}

export async function syncEnquiryToSheets(
  adminClient: SupabaseClient,
  enquiryId: string
): Promise<{ status: 'SUCCESS' | 'FAILED' | 'AWAITING_CONFIGURATION'; details: string }> {
  const spreadsheetId = Deno.env.get('GOOGLE_SHEETS_SPREADSHEET_ID');
  const creds = parseServiceAccountJson(Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON'));

  const { data: enquiry } = await adminClient
    .from('enquiries')
    .select('*')
    .eq('id', enquiryId)
    .maybeSingle();

  if (!enquiry) {
    return { status: 'FAILED', details: 'Enquiry not found' };
  }

  if (!spreadsheetId || !creds) {
    const details = 'GOOGLE_SHEETS_SPREADSHEET_ID or GOOGLE_SERVICE_ACCOUNT_JSON is not configured.';
    await adminClient.from('sync_logs').insert({
      enquiry_id: enquiry.id,
      enquiry_code: enquiry.enquiry_code,
      direction: 'SUPABASE_TO_SHEETS',
      status: 'AWAITING_CONFIGURATION',
      details,
    });
    return { status: 'AWAITING_CONFIGURATION', details };
  }

  const maxAttempts = 3;
  let lastErr = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const accessToken = await getGoogleAccessToken(creds, [SHEETS_SCOPE]);

      // 1. Upsert Enquiries sheet row (Column A = enquiry_code)
      await upsertRowByKey(accessToken, spreadsheetId, 'Enquiries', 0, enquiry.enquiry_code, [
        enquiry.enquiry_code,
        enquiry.id,
        enquiry.created_at,
        enquiry.customer_name,
        enquiry.phone,
        enquiry.email ?? '',
        enquiry.service_name_snapshot,
        enquiry.preferred_date,
        enquiry.preferred_time,
        enquiry.event_date ?? '',
        enquiry.event_location,
        enquiry.preferred_communication,
        enquiry.additional_requirements ?? '',
        enquiry.status,
        enquiry.internal_notes ?? '',
        enquiry.version,
        enquiry.updated_at,
      ]);

      // 2. If an appointment exists, upsert Appointments sheet row
      const { data: appointment } = await adminClient
        .from('appointments')
        .select('*')
        .eq('enquiry_id', enquiry.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (appointment) {
        await upsertRowByKey(
          accessToken,
          spreadsheetId,
          'Appointments',
          0,
          appointment.enquiry_code,
          [
            appointment.enquiry_code,
            appointment.id,
            appointment.customer_name,
            appointment.phone,
            appointment.service_name,
            appointment.appointment_date,
            appointment.start_time,
            appointment.end_time,
            appointment.event_location,
            appointment.status,
            appointment.notes ?? '',
            appointment.conflict_overridden ? 'YES' : 'NO',
            appointment.version,
            appointment.updated_at,
          ]
        );
      }

      const nowIso = new Date().toISOString();
      await adminClient
        .from('enquiries')
        .update({ sheets_last_synced_at: nowIso })
        .eq('id', enquiry.id);

      await adminClient.from('sync_logs').insert({
        enquiry_id: enquiry.id,
        enquiry_code: enquiry.enquiry_code,
        direction: 'SUPABASE_TO_SHEETS',
        status: 'SUCCESS',
        details: 'Enquiry synchronised to Google Sheets.',
        attempts: attempt,
      });

      // Append Sync Log row to Google Sheets Sync Logs tab
      await upsertRowByKey(
        accessToken,
        spreadsheetId,
        'Sync Logs',
        0,
        `${enquiry.enquiry_code}-${nowIso}`,
        [
          `${enquiry.enquiry_code}-${nowIso}`,
          nowIso,
          enquiry.enquiry_code,
          'SUPABASE_TO_SHEETS',
          'SUCCESS',
          `Synced status ${enquiry.status} (v${enquiry.version})`,
        ]
      );

      return { status: 'SUCCESS', details: 'Synchronised to Google Sheets' };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Unknown Google Sheets error';
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }

  await adminClient.from('sync_logs').insert({
    enquiry_id: enquiry.id,
    enquiry_code: enquiry.enquiry_code,
    direction: 'SUPABASE_TO_SHEETS',
    status: 'FAILED',
    details: lastErr,
    attempts: maxAttempts,
  });

  return { status: 'FAILED', details: lastErr };
}

export async function syncServicesCatalogToSheets(
  adminClient: SupabaseClient
): Promise<{ status: 'SUCCESS' | 'FAILED' | 'AWAITING_CONFIGURATION'; details: string }> {
  const spreadsheetId = Deno.env.get('GOOGLE_SHEETS_SPREADSHEET_ID');
  const creds = parseServiceAccountJson(Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON'));
  if (!spreadsheetId || !creds) {
    return {
      status: 'AWAITING_CONFIGURATION',
      details: 'Google Sheets credentials not configured.',
    };
  }

  try {
    const accessToken = await getGoogleAccessToken(creds, [SHEETS_SCOPE]);
    const { data: services } = await adminClient
      .from('services')
      .select('*')
      .order('display_order', { ascending: true });

    for (const svc of services ?? []) {
      await upsertRowByKey(accessToken, spreadsheetId, 'Services', 0, svc.id, [
        svc.id,
        svc.slug,
        svc.category,
        svc.name_en,
        svc.name_hi,
        svc.starting_price === null ? 'Contact for pricing' : svc.starting_price,
        svc.duration_minutes ?? '',
        svc.is_active ? 'ACTIVE' : 'INACTIVE',
        svc.display_order,
        svc.updated_at,
      ]);
    }
    return { status: 'SUCCESS', details: `Synced ${(services ?? []).length} services.` };
  } catch (err) {
    return {
      status: 'FAILED',
      details: err instanceof Error ? err.message : 'Services sync failed',
    };
  }
}
