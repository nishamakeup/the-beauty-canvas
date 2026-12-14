# Deployment Guide — THE BEAUTY CANVAS

## 1. Public Website Deployment (100% Free Commercial Option: Cloudflare Pages — Nisha's Account)

> **Why Cloudflare Pages?** Cloudflare Pages Free explicitly permits **commercial business websites**, includes unlimited static bandwidth, requires **$0/month**, and provides a free `*.pages.dev` URL (so even buying a custom domain is optional).

1. Push the repository to a GitHub repository owned by Nisha.
2. Log in to [dash.cloudflare.com](https://dash.cloudflare.com) under **Nisha's Google / Cloudflare account** and go to **Workers & Pages -> Create -> Pages -> Connect to Git**.
3. Select Nisha's repository and configure:
   - **Build command**: `npm run build:website`
   - **Build output directory**: `apps/website/dist`
4. Add Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL` (e.g. `https://the-beauty-canvas.pages.dev`)
5. `apps/website/public/_redirects` (`/* /index.html 200`) is already included so `/privacy-policy` and SPA routes work automatically.
6. Update `ALLOWED_ORIGINS` in Supabase Edge Function secrets to include the live `https://...pages.dev` URL.

*(Alternative: Vercel Hobby can also deploy `apps/website` using `apps/website/vercel.json`, though Vercel Hobby terms are intended for non-commercial sites.)*

## 2. Supabase Production Verification

After running `npx supabase db push` and deploying Edge Functions:
- Verify `services` contains the 9 initial services with `starting_price = null` (displaying `"Contact for pricing"` until Nisha sets prices in the Android app).
- Verify storage buckets `portfolio-private` (`public = false`), `portfolio-public` (`public = true`), and `service-images` (`public = true`) exist.
- Verify RLS is enabled on all 15 tables in `public`.

## 3. Running Locally

```bash
# Install dependencies
npm install

# Run shared validation & website unit tests
npm run test

# Start website development server
npm run dev:website

# Build production website bundle
npm run build:website
```
