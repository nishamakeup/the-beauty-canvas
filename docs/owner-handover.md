# Owner Handover Guide — Nisha Sharma

## 1. Account Ownership Checklist

Confirm every account below is created under **Nisha Sharma's credentials**:

| Resource | Owner | Status |
|---|---|---|
| Supabase Project & PostgreSQL DB | Nisha Sharma | Action required: create project & push migrations |
| Supabase Storage Buckets | Nisha Sharma | Created automatically by migration `0002` |
| Google Drive / Google Sheets | Nisha Sharma | Action required: create sheet & run `setupSheetHeaders()` |
| Google Apps Script | Nisha Sharma | Action required: paste `Code.gs` & add OnEdit trigger |
| Firebase Project (FCM Push) | Nisha Sharma | Action required: add Android app & service account JSON |
| Meta WhatsApp Business Cloud API | Nisha Sharma | Action required: verify business & approve templates |
| Email Provider (Resend) | Nisha Sharma | Action required: verify domain & API key |
| Website Hosting (Vercel) & Domain | Nisha Sharma | Action required: connect GitHub repo & domain |
| GitHub Repository | Nisha Sharma | Transfer / push repo without `.env` or keystores |

## 2. First-Time Studio Setup Sequence

1. Push the repository to Nisha's GitHub account.
2. Create Nisha's Supabase project, run `npx supabase db push`, deploy Edge Functions, and set secrets.
3. Call `admin-onboarding` once with `X-Onboarding-Secret` to create Nisha's private admin login.
4. Deploy `apps/website` to Nisha's Vercel account and attach her domain.
5. Sign in to **THE BEAUTY CANVAS** Android app on Nisha's phone and update:
   - **Settings -> Business Profile & Contact** (phone, WhatsApp number, email, Instagram handle).
   - **Services** (enter real starting prices in ₹ where desired, or leave blank for `"Contact for pricing"`).
   - **Portfolio** (upload and publish Nisha's genuine photographs).
   - **Availability** (add open time windows or mark personal off-days).
6. Complete Google Sheets, Firebase, Email, and WhatsApp credentials in Supabase secrets as needed.

## 3. Keeping Signing Keys Safe

- Never lose `beauty-canvas-release.jks` or its passwords.
- Future Android APK updates require the exact same `com.thebeautycanvas.nishasharma.admin` package ID and release keystore.
