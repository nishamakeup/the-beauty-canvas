# Security Architecture — THE BEAUTY CANVAS

## 1. Row Level Security (RLS)

RLS is enabled on all 15 tables in `public`:
- **Public (`anon`) read-only access**:
  - `services`: only `is_active = true`
  - `portfolio_items`: only `is_published = true`
  - `availability`: non-PII open/blocked windows
  - `faqs`: only `is_published = true`
  - `testimonials`: only `is_published = true`
  - `app_settings`: only `is_public = true` (`contact_info`)
- **Zero public access to customer or internal records**:
  - `enquiries`, `appointments`, `admin_users`, `notifications`, `push_subscriptions`, `sync_logs`, `enquiry_status_history`, `admin_audit_logs`, `booking_rate_limits`, and private `app_settings` deny all `anon` access.
- **Admin access**:
  - Verified server-side via `public.is_admin()` (`SECURITY DEFINER`) checking `admin_users.auth_user_id = auth.uid()` and `is_active = true`.

## 2. Public Booking Submission Controls (`submit-booking`)

- Requests go exclusively through the `submit-booking` Edge Function.
- Input validation runs on both frontend (`@beauty-canvas/validation`) and backend.
- Anti-spam honeypot field (`website_url`) and optional Cloudflare Turnstile verification (`TURNSTILE_SECRET_KEY`).
- Rate limiting (`booking_rate_limits`): maximum 5 submissions per 15 minutes per IP hash or phone hash.
- Submissions always start with status `NEW` and never auto-confirm appointments.

## 3. Storage Security

- `portfolio-private` (`public = false`): master and thumbnail uploads accessible only to active admins.
- `portfolio-public` (`public = true`): stores only published looks. Unpublishing an item in the Android app immediately deletes its files from `portfolio-public`.
- Strict MIME (`image/jpeg`, `image/png`, `image/webp`) and size (5 MB) constraints enforced at bucket level and client validation.

## 4. Secrets & Integrations Security

- `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `WHATSAPP_API_TOKEN`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `GOOGLE_SERVICE_ACCOUNT_JSON`, and `APPS_SCRIPT_WEBHOOK_SECRET` are stored solely in Supabase Edge Function secrets.
- Google Apps Script webhook (`sheets-webhook`) verifies `X-Apps-Script-Secret` using constant-time comparison, restricts edits to approved operational columns only (`status`, `internal_notes`, `confirmed_*`), and uses optimistic `version` checks to prevent overwriting customer records or causing sync loops.
- `ALLOWED_ORIGINS` restricts browser CORS origins in production.
- All administrative mutations write to `admin_audit_logs` and `enquiry_status_history`.
