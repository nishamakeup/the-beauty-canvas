# External Integrations Setup Guide

All external accounts below must belong to **Nisha Sharma**. Any integration without credentials safely logs `AWAITING_CONFIGURATION` without blocking core booking storage or falsely reporting delivery.

---

## 1. Google Sheets Two-Way Synchronisation

### A. Create Nisha's Spreadsheet
1. Sign in to Google Drive / Google Sheets under **Nisha's Google Account**.
2. Create a new spreadsheet named `THE BEAUTY CANVAS — Studio Operations`.
3. Copy the Spreadsheet ID from its URL (`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`).

### B. Configure Google Apps Script (Sheets -> Supabase)
1. In the spreadsheet, open **Extensions -> Apps Script**.
2. Replace `Code.gs` with the contents of `integrations/apps-script/Code.gs` and update `appsscript.json` (`Project Settings -> Show "appsscript.json" manifest file`).
3. Run `setupSheetHeaders()` once from the Apps Script editor to create and format all 4 tabs (`Enquiries`, `Appointments`, `Services`, `Sync Logs`) and add Status dropdown validation.
4. Open **Project Settings -> Script Properties** and add:
   - `SUPABASE_WEBHOOK_URL`: `https://<NISHA_PROJECT_REF>.supabase.co/functions/v1/sheets-webhook`
   - `APPS_SCRIPT_SECRET`: Same random secret set in Supabase `APPS_SCRIPT_WEBHOOK_SECRET`
   - `SUPABASE_URL`: `https://<NISHA_PROJECT_REF>.supabase.co`
   - `SUPABASE_ANON_KEY`: Nisha's public Supabase anon key
5. Open **Triggers (clock icon) -> Add Trigger**:
   - Function: `handleSheetEdit`
   - Event source: `From spreadsheet`
   - Event type: `On edit`
   - Authorize with Nisha's Google account.
6. **Prevent Supabase Free Tier 7-Day Pause (100% Free Keep-Alive)**:
   - In the Apps Script editor, select `setupKeepAliveTrigger` from the function dropdown and click **Run** once.
   - This schedules `keepSupabaseAwake()` to run automatically every 2 days using Nisha's free Google account so Supabase never goes to sleep from inactivity.

### C. Configure Google Service Account (Supabase -> Sheets)
1. In Google Cloud Console (under Nisha's Google account), enable the **Google Sheets API**.
2. Create a Service Account, download its JSON key, and share the Google Spreadsheet as **Editor** with the service account's `client_email`.
3. Set Supabase secrets:
   ```bash
   npx supabase secrets set \
     GOOGLE_SHEETS_SPREADSHEET_ID="<SPREADSHEET_ID>" \
     GOOGLE_SERVICE_ACCOUNT_JSON='<single-line-json>'
   ```

---

## 2. Firebase Cloud Messaging (Android Push Notifications)

1. Under Nisha's Google account, create a Firebase project in [Firebase Console](https://console.firebase.google.com).
2. Add an Android app with package name `com.thebeautycanvas.nishasharma.admin`.
3. Download `google-services.json` into `apps/android/google-services.json` before building the APK.
4. In **Project Settings -> Service Accounts**, generate a private key JSON for Firebase Admin SDK.
5. Set Supabase secrets:
   ```bash
   npx supabase secrets set \
     FIREBASE_PROJECT_ID="<firebase-project-id>" \
     FIREBASE_SERVICE_ACCOUNT_JSON='<single-line-json>'
   ```

---

## 3. Email Notifications (100% Free Option: Nisha's Gmail via Apps Script)

This option costs **$0** and requires **no custom domain**:
1. In the same Apps Script project (`Code.gs`), click **Deploy -> New deployment**.
2. Select Type: **Web app**.
   - Execute as: **Me** (Nisha's Google account)
   - Who has access: **Anyone** (protected inside `doPost` by `APPS_SCRIPT_SECRET`)
3. Copy the Web App URL and set Supabase secrets:
   ```bash
   npx supabase secrets set \
     APPS_SCRIPT_EMAIL_WEBHOOK_URL="https://script.google.com/macros/s/.../exec" \
     OWNER_NOTIFICATION_EMAIL="<nisha-gmail>"
   ```

*(Optional paid-domain alternative: Resend Free supports 3,000 emails/month if you set `RESEND_API_KEY` and `EMAIL_FROM_ADDRESS`.)*

---

## 4. WhatsApp Notifications (100% Free Option vs. Cloud API)

- **100% Free Forever (Recommended)**: Both the public website (`Contact` section) and the Android app (`Enquiry Detail -> WhatsApp`) include built-in **WhatsApp click-to-chat** buttons (`wa.me`) with pre-filled messages. This requires **no Meta Business API fees** and **no template approval**.
- **Optional Paid Automated Templates (Meta Cloud API)**: If you ever want automated server-sent WhatsApp templates later:
2. Create and submit the following utility templates for approval:
   - `owner_new_enquiry`: parameters `{{1}}` Enquiry ID, `{{2}}` Customer Name, `{{3}}` Service, `{{4}}` Date/Time
   - `booking_confirmed`: parameters `{{1}}` Customer Name, `{{2}}` Enquiry ID, `{{3}}` Service, `{{4}}` Date/Time
   - `booking_rescheduled`: parameters `{{1}}` Customer Name, `{{2}}` Enquiry ID, `{{3}}` Service, `{{4}}` New Date/Time
   - `booking_cancelled`: parameters `{{1}}` Customer Name, `{{2}}` Enquiry ID, `{{3}}` Service, `{{4}}` Date/Time
3. Set Supabase secrets:
   ```bash
   npx supabase secrets set \
     WHATSAPP_API_TOKEN="<permanent-system-user-token>" \
     WHATSAPP_PHONE_NUMBER_ID="<phone-number-id>" \
     WHATSAPP_OWNER_PHONE="+91<nisha-whatsapp-number>"
   ```
