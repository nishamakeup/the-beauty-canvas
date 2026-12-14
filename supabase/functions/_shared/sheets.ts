import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { getGoogleAccessToken, parseServiceAccountJson } from './googleAuth.ts';

const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

type CellValue = string | number | boolean | null | undefined;

function normalizeRow(values: CellValue[]): string[] {
  return values.map((v) => (v === null || v === undefined ? '' : String(v)));
}

function summarizeSheetsError(prefix: string, status: number, rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string; status?: string } };
    const msg = parsed?.error?.message;
    if (msg) return `${prefix} (${status}): ${msg}`;
  } catch {
    // raw text fallback below
  }
  return `${prefix} (${status}): ${rawBody.slice(0, 220)}`;
}

async function readSheetRows(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string
): Promise<string[][]> {
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values`;
  const res = await fetch(`${baseUrl}/${encodeURIComponent(`${sheetName}!A:Z`)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(summarizeSheetsError(`Sheets read failed (${sheetName})`, res.status, await res.text()));
  }
  const data = (await res.json()) as { values?: string[][] };
  return data.values ?? [];
}

async function appendRowsDirect(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  rows: CellValue[][]
): Promise<void> {
  if (rows.length === 0) return;
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values`;
  const res = await fetch(
    `${baseUrl}/${encodeURIComponent(`${sheetName}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows.map(normalizeRow) }),
    }
  );
  if (!res.ok) {
    throw new Error(summarizeSheetsError(`Sheets append failed (${sheetName})`, res.status, await res.text()));
  }
}

async function batchUpdateRanges(
  accessToken: string,
  spreadsheetId: string,
  updates: Array<{ range: string; values: CellValue[] }>
): Promise<void> {
  if (updates.length === 0) return;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: updates.map((u) => ({
          range: u.range,
          values: [normalizeRow(u.values)],
        })),
      }),
    }
  );
  if (!res.ok) {
    throw new Error(summarizeSheetsError('Sheets batch update failed', res.status, await res.text()));
  }
}

function buildRowIndexMap(rows: string[][], keyColumnIndex = 0): Map<string, number> {
  const map = new Map<string, number>();
  for (let i = 1; i < rows.length; i++) {
    const key = (rows[i]?.[keyColumnIndex] ?? '').trim();
    if (key && !map.has(key)) {
      map.set(key, i + 1);
    }
  }
  return map;
}

async function upsertRowByKey(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  keyColumnIndex: number,
  keyValue: string,
  rowValues: CellValue[]
): Promise<void> {
  const rows = await readSheetRows(accessToken, spreadsheetId, sheetName);
  const rowIndex = buildRowIndexMap(rows, keyColumnIndex);
  const matchRowNumber = rowIndex.get(keyValue) ?? -1;

  if (matchRowNumber > 0) {
    await batchUpdateRanges(accessToken, spreadsheetId, [
      { range: `${sheetName}!A${matchRowNumber}`, values: rowValues },
    ]);
  } else {
    await appendRowsDirect(accessToken, spreadsheetId, sheetName, [rowValues]);
  }
}

function mapEnquiryRow(enquiry: Record<string, unknown>): CellValue[] {
  return [
    enquiry.enquiry_code as string,
    enquiry.id as string,
    enquiry.created_at as string,
    enquiry.customer_name as string,
    enquiry.phone as string,
    (enquiry.email as string | null) ?? '',
    enquiry.service_name_snapshot as string,
    enquiry.preferred_date as string,
    enquiry.preferred_time as string,
    (enquiry.event_date as string | null) ?? '',
    enquiry.event_location as string,
    enquiry.preferred_communication as string,
    (enquiry.additional_requirements as string | null) ?? '',
    enquiry.status as string,
    (enquiry.internal_notes as string | null) ?? '',
    enquiry.version as number,
    enquiry.updated_at as string,
  ];
}

function mapAppointmentRow(appointment: Record<string, unknown>): CellValue[] {
  return [
    appointment.enquiry_code as string,
    appointment.id as string,
    appointment.customer_name as string,
    appointment.phone as string,
    appointment.service_name as string,
    appointment.appointment_date as string,
    appointment.start_time as string,
    appointment.end_time as string,
    appointment.event_location as string,
    appointment.status as string,
    (appointment.notes as string | null) ?? '',
    appointment.conflict_overridden ? 'YES' : 'NO',
    appointment.version as number,
    appointment.updated_at as string,
  ];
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

  const maxAttempts = 2;
  let lastErr = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const accessToken = await getGoogleAccessToken(creds, [SHEETS_SCOPE]);

      await upsertRowByKey(
        accessToken,
        spreadsheetId,
        'Enquiries',
        0,
        enquiry.enquiry_code,
        mapEnquiryRow(enquiry)
      );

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
          mapAppointmentRow(appointment)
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

      await appendRowsDirect(accessToken, spreadsheetId, 'Sync Logs', [
        [
          `${enquiry.enquiry_code}-${nowIso}`,
          nowIso,
          enquiry.enquiry_code,
          'SUPABASE_TO_SHEETS',
          'SUCCESS',
          `Synced status ${enquiry.status} (v${enquiry.version})`,
        ],
      ]);

      return { status: 'SUCCESS', details: 'Synchronised to Google Sheets' };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Unknown Google Sheets error';
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 600));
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

export async function syncAllEnquiriesToSheets(
  adminClient: SupabaseClient
): Promise<{
  enquiries_synced: number;
  status: 'SUCCESS' | 'FAILED' | 'AWAITING_CONFIGURATION';
  details: string;
}> {
  const spreadsheetId = Deno.env.get('GOOGLE_SHEETS_SPREADSHEET_ID');
  const creds = parseServiceAccountJson(Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON'));
  if (!spreadsheetId || !creds) {
    return {
      enquiries_synced: 0,
      status: 'AWAITING_CONFIGURATION',
      details: 'Google Sheets credentials not configured.',
    };
  }

  try {
    const accessToken = await getGoogleAccessToken(creds, [SHEETS_SCOPE]);
    const [{ data: enquiries }, { data: appointments }] = await Promise.all([
      adminClient.from('enquiries').select('*').order('created_at', { ascending: true }),
      adminClient.from('appointments').select('*').order('created_at', { ascending: true }),
    ]);

    const enqRows = await readSheetRows(accessToken, spreadsheetId, 'Enquiries');
    const enqIndex = buildRowIndexMap(enqRows, 0);
    const enqUpdates: Array<{ range: string; values: CellValue[] }> = [];
    const enqAppends: CellValue[][] = [];

    for (const enq of enquiries ?? []) {
      const rowValues = mapEnquiryRow(enq);
      const existingRow = enqIndex.get(enq.enquiry_code);
      if (existingRow) {
        enqUpdates.push({ range: `Enquiries!A${existingRow}`, values: rowValues });
      } else {
        enqAppends.push(rowValues);
      }
    }

    await batchUpdateRanges(accessToken, spreadsheetId, enqUpdates);
    await appendRowsDirect(accessToken, spreadsheetId, 'Enquiries', enqAppends);

    const apptList = appointments ?? [];
    if (apptList.length > 0) {
      const apptRows = await readSheetRows(accessToken, spreadsheetId, 'Appointments');
      const apptIndex = buildRowIndexMap(apptRows, 0);
      const apptUpdates: Array<{ range: string; values: CellValue[] }> = [];
      const apptAppends: CellValue[][] = [];

      for (const appt of apptList) {
        const rowValues = mapAppointmentRow(appt);
        const existingRow = apptIndex.get(appt.enquiry_code);
        if (existingRow) {
          apptUpdates.push({ range: `Appointments!A${existingRow}`, values: rowValues });
        } else {
          apptAppends.push(rowValues);
        }
      }

      await batchUpdateRanges(accessToken, spreadsheetId, apptUpdates);
      await appendRowsDirect(accessToken, spreadsheetId, 'Appointments', apptAppends);
    }

    const nowIso = new Date().toISOString();
    const total = (enquiries ?? []).length;
    if (total > 0) {
      await adminClient
        .from('enquiries')
        .update({ sheets_last_synced_at: nowIso })
        .in(
          'id',
          (enquiries ?? []).map((e) => e.id)
        );
    }

    const summary = `Batch synced ${total} enquiries and ${apptList.length} appointments.`;
    await adminClient.from('sync_logs').insert({
      enquiry_code: 'FULL_SYNC',
      direction: 'SUPABASE_TO_SHEETS',
      status: 'SUCCESS',
      details: summary,
      attempts: 1,
    });

    await appendRowsDirect(accessToken, spreadsheetId, 'Sync Logs', [
      [`FULL_SYNC-${nowIso}`, nowIso, 'FULL_SYNC', 'SUPABASE_TO_SHEETS', 'SUCCESS', summary],
    ]);

    return { enquiries_synced: total, status: 'SUCCESS', details: summary };
  } catch (err) {
    const details = err instanceof Error ? err.message : 'Batch sync failed';
    await adminClient.from('sync_logs').insert({
      enquiry_code: 'FULL_SYNC',
      direction: 'SUPABASE_TO_SHEETS',
      status: 'FAILED',
      details,
      attempts: 1,
    });
    return { enquiries_synced: 0, status: 'FAILED', details };
  }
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

    const existingRows = await readSheetRows(accessToken, spreadsheetId, 'Services');
    const rowIndex = buildRowIndexMap(existingRows, 0);
    const updates: Array<{ range: string; values: CellValue[] }> = [];
    const appends: CellValue[][] = [];

    for (const svc of services ?? []) {
      const rowValues: CellValue[] = [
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
      ];
      const existingRow = rowIndex.get(svc.id);
      if (existingRow) {
        updates.push({ range: `Services!A${existingRow}`, values: rowValues });
      } else {
        appends.push(rowValues);
      }
    }

    await batchUpdateRanges(accessToken, spreadsheetId, updates);
    await appendRowsDirect(accessToken, spreadsheetId, 'Services', appends);

    return { status: 'SUCCESS', details: `Synced ${(services ?? []).length} services.` };
  } catch (err) {
    return {
      status: 'FAILED',
      details: err instanceof Error ? err.message : 'Services sync failed',
    };
  }
}
