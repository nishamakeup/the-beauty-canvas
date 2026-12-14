# THE BEAUTY CANVAS — Local & Cloud Setup Guide

## 1. Ownership Principle

All production accounts and infrastructure **must be created and owned by Nisha Sharma**:
- Supabase Project, PostgreSQL Database & Storage Buckets
- Google Account (Google Drive, Google Sheets, Google Apps Script)
- Firebase Project (FCM Push Notifications)
- Meta WhatsApp Business Cloud API Account
- Transactional Email Provider (Resend)
- Website Hosting (Vercel) & Domain
- Business Email & GitHub Repository

## 2. Prerequisites

- Node.js 20+ (tested on Node 24)
- npm 10+
- Supabase CLI (`npm install -g supabase` or `npx supabase`)
- Java JDK 17 or 21 + Android SDK (for local signed APK builds)

## 3. Repository Structure

```text
the-beauty-canvas/
├── apps/
│   ├── website/          # Public React + TypeScript + Tailwind website
│   └── android/          # Private Expo React Native Android app
├── packages/
│   ├── shared-types/     # TypeScript database & API contracts
│   ├── shared-constants/ # Brand palette, statuses, EN/HI translations
│   └── validation/       # Pure TypeScript validators & Vitest tests
├── supabase/
│   ├── migrations/       # PostgreSQL schema, RLS, Storage, RPCs
│   ├── functions/        # Edge Functions (booking, confirmation, sync, notifications)
│   └── config.toml
├── integrations/
│   ├── google-sheets/    # Spreadsheet tab schemas & CSV header templates
│   └── apps-script/      # Google Apps Script two-way sync source
└── docs/                 # Setup, deployment, Android, integrations, security, handover
```

## 4. Environment Configuration

1. Copy `.env.example` values into:
   - `apps/website/.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, optional `VITE_TURNSTILE_SITE_KEY`)
   - `apps/android/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`)
2. Never commit `.env` files, keystores (`*.jks`), `google-services.json`, or `SUPABASE_SERVICE_ROLE_KEY` to Git.

## 5. Initialising Nisha's Supabase Project

1. Sign in to [supabase.com](https://supabase.com) using **Nisha's account**.
2. Create a new project (recommended region: **Mumbai `ap-south-1`** for lowest latency in Patna, India).
3. Link and push migrations:
   ```bash
   npx supabase login
   npx supabase link --project-ref <NISHA_PROJECT_REF>
   npx supabase db push
   ```
4. Set Edge Function secrets:
   ```bash
   npx supabase secrets set \
     ALLOWED_ORIGINS="https://<nisha-domain>,http://localhost:5173" \
     ADMIN_ONBOARDING_SECRET="<strong-random-secret>" \
     APPS_SCRIPT_WEBHOOK_SECRET="<strong-random-secret>"
   ```
5. Deploy Edge Functions:
   ```bash
   npx supabase functions deploy submit-booking --no-verify-jwt
   npx supabase functions deploy sheets-webhook --no-verify-jwt
   npx supabase functions deploy admin-onboarding --no-verify-jwt
   npx supabase functions deploy confirm-enquiry
   npx supabase functions deploy update-enquiry-status
   npx supabase functions deploy send-notification
   npx supabase functions deploy sheets-sync
   ```

## 6. Initial Admin Onboarding (Nisha's Private Account)

Public signup is disabled. Provision Nisha's initial owner account once via the protected `admin-onboarding` Edge Function:

```bash
curl -X POST "https://<NISHA_PROJECT_REF>.supabase.co/functions/v1/admin-onboarding" \
  -H "Content-Type: application/json" \
  -H "X-Onboarding-Secret: <ADMIN_ONBOARDING_SECRET>" \
  -d '{"email":"nisha@example.com","password":"<CHOSEN_STRONG_PASSWORD>","full_name":"Nisha Sharma"}'
```

Once created, remove or rotate `ADMIN_ONBOARDING_SECRET` if desired (the endpoint automatically blocks creating a second `OWNER` once one active `OWNER` exists).
