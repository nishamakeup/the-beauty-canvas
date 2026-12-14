# THE BEAUTY CANVAS — by Nisha Sharma

Complete digital platform for **THE BEAUTY CANVAS by Nisha Sharma** (Makeup Artist, Cosmetologist & Lash Artist in Patna, Bihar, India).

## Platform Components

1. **Public Customer Website (`apps/website`)**
   - React + TypeScript + Tailwind CSS + React Router
   - Bilingual **English & Hindi** with form-state preservation
   - Dynamic Services, Portfolio (with category filters & lightbox), Availability-aware 3-step Booking Request Form, Editable FAQs, Testimonials placeholder, Contact & Privacy Policy
2. **Private Owner Android Application (`apps/android`)**
   - Expo React Native + TypeScript (private APK distribution only — `com.thebeautycanvas.nishasharma.admin`)
   - Supabase Auth login with encrypted `SecureStore` session persistence
   - Live Dashboard, Searchable/Filterable Enquiries, Transactional Appointment Confirmation with Conflict Guard, Monthly/Weekly/Daily Calendar, Manual Availability Manager, Portfolio Upload/Compression/Publish Manager, Services & Pricing Manager, Settings & Sync Logs
3. **Shared Supabase Backend (`supabase/`)**
   - PostgreSQL migrations (15 tables with strict RLS, storage buckets, transactional confirmation RPC, non-PII public availability RPC)
   - 7 Edge Functions (`submit-booking`, `confirm-enquiry`, `update-enquiry-status`, `send-notification`, `sheets-sync`, `sheets-webhook`, `admin-onboarding`)
4. **Automations & Integrations (`integrations/`)**
   - Two-way Google Sheets synchronisation (`Supabase <-> Google Sheets` via Google Sheets API v4 + Google Apps Script)
   - Firebase Cloud Messaging (FCM) Android push notifications
   - Transactional Email (Resend) & Meta WhatsApp Business Cloud API

## Quick Commands

```bash
# Install dependencies
npm install

# Run shared package typechecks, validation tests & website tests
npm run test

# Start public website locally
npm run dev:website

# Build public website for production
npm run build:website
```

## Documentation

- [Setup Guide](docs/setup-guide.md)
- [Deployment Guide](docs/deployment-guide.md)
- [Android APK Build & Signing Guide](docs/android-build-guide.md)
- [Integrations Guide (Sheets, FCM, Email, WhatsApp)](docs/integrations-guide.md)
- [Security Architecture](docs/security-guide.md)
- [Owner Handover Checklist](docs/owner-handover.md)
