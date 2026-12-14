/**
 * THE BEAUTY CANVAS — by Nisha Sharma
 * Google Apps Script: Authenticated Google Sheets -> Supabase Two-Way Sync
 *
 * IMPORTANT:
 * 1. Owned by Nisha Sharma's Google Account (bound to her Google Spreadsheet).
 * 2. Configure Script Properties (Project Settings -> Script Properties):
 *    - SUPABASE_WEBHOOK_URL : https://<NISHA_PROJECT_REF>.supabase.co/functions/v1/sheets-webhook
 *    - APPS_SCRIPT_SECRET   : Same value as APPS_SCRIPT_WEBHOOK_SECRET in Supabase Edge Functions
 * 3. Install an installable "On edit" trigger pointing to `handleSheetEdit`
 *    (Simple onEdit cannot call UrlFetchApp).
 * 4. API writes from Supabase to Sheets do NOT fire onEdit triggers, preventing sync loops.
 */

const SHEET_ENQUIRIES = 'Enquiries';
const SHEET_SYNC_LOGS = 'Sync Logs';

// 1-indexed column numbers in Enquiries tab
const COL_ENQUIRY_CODE = 1; // A
const COL_STATUS = 14; // N (approved operational column)
const COL_INTERNAL_NOTES = 15; // O (approved operational column)
const COL_VERSION = 16; // P
const COL_CONFIRMED_DATE = 18; // R (approved operational column)
const COL_CONFIRMED_START = 19; // S (approved operational column)
const COL_CONFIRMED_END = 20; // T (approved operational column)

const APPROVED_EDIT_COLUMNS = new Set([
  COL_STATUS,
  COL_INTERNAL_NOTES,
  COL_CONFIRMED_DATE,
  COL_CONFIRMED_START,
  COL_CONFIRMED_END,
]);

const ALLOWED_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUOTATION_SENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
];

function setupSheetHeaders() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetsConfig = [
    {
      name: 'Enquiries',
      headers: [
        'Enquiry ID',
        'UUID',
        'Submitted At',
        'Customer Name',
        'Phone',
        'Email',
        'Service',
        'Preferred Date',
        'Preferred Time',
        'Event Date',
        'Location / Venue',
        'Preferred Channel',
        'Additional Requirements',
        'Status',
        'Internal Notes',
        'Version',
        'Last Updated',
        'Confirmed Date (YYYY-MM-DD)',
        'Confirmed Start (HH:MM)',
        'Confirmed End (HH:MM)',
      ],
    },
    {
      name: 'Appointments',
      headers: [
        'Enquiry ID',
        'Appointment UUID',
        'Customer Name',
        'Phone',
        'Service',
        'Appointment Date',
        'Start Time',
        'End Time',
        'Location',
        'Status',
        'Notes',
        'Conflict Overridden',
        'Version',
        'Updated At',
      ],
    },
    {
      name: 'Services',
      headers: [
        'Service UUID',
        'Slug',
        'Category',
        'Name (EN)',
        'Name (HI)',
        'Starting Price',
        'Duration (mins)',
        'Visibility',
        'Display Order',
        'Updated At',
      ],
    },
    {
      name: 'Sync Logs',
      headers: ['Log Key', 'Timestamp', 'Enquiry ID', 'Direction', 'Status', 'Details'],
    },
  ];

  for (const cfg of sheetsConfig) {
    let sheet = ss.getSheetByName(cfg.name);
    if (!sheet) {
      sheet = ss.insertSheet(cfg.name);
    }
    sheet.getRange(1, 1, 1, cfg.headers.length).setValues([cfg.headers]);
    sheet.setFrozenRows(1);
  }

  // Apply dropdown validation on Enquiries Status column (N2:N1000)
  const enqSheet = ss.getSheetByName(SHEET_ENQUIRIES);
  if (enqSheet) {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(ALLOWED_STATUSES, true)
      .setAllowInvalid(false)
      .build();
    enqSheet.getRange('N2:N1000').setDataValidation(rule);
  }
}

function handleSheetEdit(e) {
  if (!e || !e.range) return;

  const sheet = e.range.getSheet();
  if (sheet.getName() !== SHEET_ENQUIRIES) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();
  if (row <= 1) return; // Ignore header edits

  // Ignore edits to customer-submitted or read-only columns
  if (!APPROVED_EDIT_COLUMNS.has(col)) {
    // Revert unauthorized column edits if oldValue is available
    if (typeof e.oldValue !== 'undefined') {
      e.range.setValue(e.oldValue);
      SpreadsheetApp.getActiveSpreadsheet().toast(
        'Customer-submitted columns are read-only. Edit only Status, Internal Notes, or Confirmed Date/Time.',
        'THE BEAUTY CANVAS',
        5
      );
    }
    return;
  }

  const rowValues = sheet.getRange(row, 1, 1, 20).getValues()[0];
  const enquiryCode = String(rowValues[COL_ENQUIRY_CODE - 1] || '').trim();
  if (!enquiryCode) return;

  const statusValue = String(rowValues[COL_STATUS - 1] || '').trim().toUpperCase();
  if (statusValue && ALLOWED_STATUSES.indexOf(statusValue) === -1) {
    SpreadsheetApp.getActiveSpreadsheet().toast(
      `Invalid status "${statusValue}". Allowed: ${ALLOWED_STATUSES.join(', ')}`,
      'Sync Rejected',
      6
    );
    return;
  }

  const props = PropertiesService.getScriptProperties();
  const webhookUrl = props.getProperty('SUPABASE_WEBHOOK_URL');
  const secret = props.getProperty('APPS_SCRIPT_SECRET');
  if (!webhookUrl || !secret) {
    appendSyncLog(
      enquiryCode,
      'SHEETS_TO_SUPABASE',
      'AWAITING_CONFIGURATION',
      'Missing SUPABASE_WEBHOOK_URL or APPS_SCRIPT_SECRET in Script Properties.'
    );
    return;
  }

  const expectedVersionRaw = rowValues[COL_VERSION - 1];
  const payload = {
    enquiry_code: enquiryCode,
    status: statusValue || undefined,
    internal_notes: String(rowValues[COL_INTERNAL_NOTES - 1] || ''),
    confirmed_appointment_date: formatCellDate(rowValues[COL_CONFIRMED_DATE - 1]),
    confirmed_start_time: formatCellTime(rowValues[COL_CONFIRMED_START - 1]),
    confirmed_end_time: formatCellTime(rowValues[COL_CONFIRMED_END - 1]),
    expected_version:
      typeof expectedVersionRaw === 'number' ? expectedVersionRaw : undefined,
    editor_email: Session.getActiveUser().getEmail() || 'sheet-owner',
  };

  try {
    const response = UrlFetchApp.fetch(webhookUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'X-Apps-Script-Secret': secret,
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    const code = response.getResponseCode();
    const bodyText = response.getContentText();

    if (code >= 200 && code < 300) {
      const parsed = JSON.parse(bodyText);
      const updatedVersion =
        parsed?.enquiry?.version || parsed?.result?.enquiry?.version || null;
      if (updatedVersion) {
        sheet.getRange(row, COL_VERSION).setValue(updatedVersion);
      }
      sheet.getRange(row, 17).setValue(new Date().toISOString());
      appendSyncLog(
        enquiryCode,
        'SHEETS_TO_SUPABASE',
        'SUCCESS',
        `Synced operational edit (status: ${statusValue}).`
      );
      SpreadsheetApp.getActiveSpreadsheet().toast(
        `Synced ${enquiryCode} to studio database.`,
        'THE BEAUTY CANVAS',
        3
      );
    } else if (code === 409) {
      appendSyncLog(
        enquiryCode,
        'SHEETS_TO_SUPABASE',
        'CONFLICT',
        `Conflict prevented overwrite: ${bodyText}`
      );
      SpreadsheetApp.getActiveSpreadsheet().toast(
        `Sync conflict for ${enquiryCode}. Refresh from Android app before retrying.`,
        'Sync Conflict',
        6
      );
    } else {
      appendSyncLog(
        enquiryCode,
        'SHEETS_TO_SUPABASE',
        'FAILED',
        `HTTP ${code}: ${bodyText}`
      );
    }
  } catch (err) {
    appendSyncLog(
      enquiryCode,
      'SHEETS_TO_SUPABASE',
      'FAILED',
      err && err.message ? err.message : String(err)
    );
  }
}

function appendSyncLog(enquiryCode, direction, status, details) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SYNC_LOGS);
  if (!sheet) return;
  const ts = new Date().toISOString();
  sheet.appendRow([`${enquiryCode}-${ts}`, ts, enquiryCode, direction, status, details]);
}

/**
 * 100% FREE KEEP-ALIVE:
 * Prevents Supabase Free Tier from pausing after 7 days of inactivity.
 * Run setupKeepAliveTrigger() once from the Apps Script editor (or add a Daily time-driven trigger).
 * Script Properties required:
 *   - SUPABASE_URL      : https://<NISHA_PROJECT_REF>.supabase.co
 *   - SUPABASE_ANON_KEY : Nisha's public Supabase anon key
 */
function keepSupabaseAwake() {
  const props = PropertiesService.getScriptProperties();
  const supabaseUrl = props.getProperty('SUPABASE_URL');
  const anonKey = props.getProperty('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !anonKey) return;

  try {
    const res = UrlFetchApp.fetch(`${supabaseUrl}/rest/v1/services?select=id&limit=1`, {
      method: 'get',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      muteHttpExceptions: true,
    });
    Logger.log(`Keep-alive HTTP ${res.getResponseCode()}`);
  } catch (err) {
    Logger.log(`Keep-alive error: ${err}`);
  }
}

function setupKeepAliveTrigger() {
  const existing = ScriptApp.getProjectTriggers().filter(
    (t) => t.getHandlerFunction() === 'keepSupabaseAwake'
  );
  if (existing.length === 0) {
    ScriptApp.newTrigger('keepSupabaseAwake').timeBased().everyDays(2).create();
  }
}

/**
 * 100% FREE GMAIL EMAIL BRIDGE (Optional — requires zero paid domain):
 * Deploy as Apps Script Web App (Execute as: Me, Who has access: Anyone)
 * and set APPS_SCRIPT_EMAIL_WEBHOOK_URL in Supabase secrets to send transactional emails via Nisha's Gmail.
 */
function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('APPS_SCRIPT_SECRET');
    const body = JSON.parse(e.postData.contents || '{}');

    if (!expectedSecret || body.secret !== expectedSecret) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (!body.to || !body.subject || !body.html) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Missing to/subject/html' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    GmailApp.sendEmail(body.to, body.subject, '', {
      htmlBody: body.html,
      name: 'THE BEAUTY CANVAS by Nisha Sharma',
    });

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err && err.message ? err.message : String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function formatCellDate(val) {
  if (!val) return undefined;
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Kolkata', 'yyyy-MM-dd');
  }
  const str = String(val).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : undefined;
}

function formatCellTime(val) {
  if (!val) return undefined;
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Kolkata', 'HH:mm');
  }
  const str = String(val).trim();
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(str) ? str : undefined;
}
