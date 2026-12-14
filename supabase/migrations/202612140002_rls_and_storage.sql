-- =============================================================================
-- THE BEAUTY CANVAS — by Nisha Sharma
-- Migration 0002: Row Level Security (RLS) & Storage Buckets
-- =============================================================================

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.auth_user_id = auth.uid()
      and au.is_active = true
  );
$$;

-- Enable RLS on every table
alter table public.admin_users enable row level security;
alter table public.services enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_status_history enable row level security;
alter table public.appointments enable row level security;
alter table public.availability enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_settings enable row level security;
alter table public.sync_logs enable row level security;
alter table public.faqs enable row level security;
alter table public.testimonials enable row level security;
alter table public.booking_rate_limits enable row level security;
alter table public.admin_audit_logs enable row level security;

-- admin_users: admins can read their own row / active admins
create policy "admin_users_admin_select"
  on public.admin_users for select
  to authenticated
  using (public.is_admin());

-- services: public reads active only; admins manage all
create policy "services_public_read_active"
  on public.services for select
  to anon, authenticated
  using (is_active = true or public.is_admin());

create policy "services_admin_all"
  on public.services for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- enquiries: NO direct public read/insert (submitted via rate-limited Edge Function)
create policy "enquiries_admin_all"
  on public.enquiries for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- enquiry_status_history: admins only
create policy "status_history_admin_all"
  on public.enquiry_status_history for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- appointments: admins only (public sees free/blocked windows via non-PII RPC)
create policy "appointments_admin_all"
  on public.appointments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- availability: public can read non-PII schedule windows; admins manage all
create policy "availability_public_read"
  on public.availability for select
  to anon, authenticated
  using (true);

create policy "availability_admin_all"
  on public.availability for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- portfolio_items: public sees ONLY published items; admins manage all
create policy "portfolio_public_read_published"
  on public.portfolio_items for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

create policy "portfolio_admin_all"
  on public.portfolio_items for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- notifications: admins only
create policy "notifications_admin_select"
  on public.notifications for select
  to authenticated
  using (public.is_admin());

-- push_subscriptions: admins manage their own device tokens
create policy "push_subscriptions_admin_all"
  on public.push_subscriptions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- app_settings: public reads only is_public = true; admins manage all
create policy "app_settings_public_read"
  on public.app_settings for select
  to anon, authenticated
  using (is_public = true or public.is_admin());

create policy "app_settings_admin_all"
  on public.app_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- sync_logs: admins only
create policy "sync_logs_admin_select"
  on public.sync_logs for select
  to authenticated
  using (public.is_admin());

-- faqs: public reads published only; admins manage all
create policy "faqs_public_read"
  on public.faqs for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

create policy "faqs_admin_all"
  on public.faqs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- testimonials: public reads published only; admins manage all
create policy "testimonials_public_read"
  on public.testimonials for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

create policy "testimonials_admin_all"
  on public.testimonials for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- admin_audit_logs: admins read only
create policy "audit_logs_admin_select"
  on public.admin_audit_logs for select
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- Storage Buckets & Policies
-- Private master bucket + Public published-only bucket + Service images bucket
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('portfolio-private', 'portfolio-private', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('portfolio-public', 'portfolio-public', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('service-images', 'service-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- portfolio-private: admin read/write/delete only (never public)
create policy "portfolio_private_admin_all"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'portfolio-private' and public.is_admin())
  with check (bucket_id = 'portfolio-private' and public.is_admin());

-- portfolio-public: public read, admin write/delete
create policy "portfolio_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio-public');

create policy "portfolio_public_admin_write"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'portfolio-public' and public.is_admin());

create policy "portfolio_public_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'portfolio-public' and public.is_admin())
  with check (bucket_id = 'portfolio-public' and public.is_admin());

create policy "portfolio_public_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'portfolio-public' and public.is_admin());

-- service-images: public read, admin write/delete
create policy "service_images_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'service-images');

create policy "service_images_admin_write"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'service-images' and public.is_admin());

create policy "service_images_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'service-images' and public.is_admin())
  with check (bucket_id = 'service-images' and public.is_admin());

create policy "service_images_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'service-images' and public.is_admin());

-- Enable Realtime on operational tables for instant Android updates
alter publication supabase_realtime add table public.enquiries;
alter publication supabase_realtime add table public.appointments;
alter publication supabase_realtime add table public.availability;
alter publication supabase_realtime add table public.services;
alter publication supabase_realtime add table public.portfolio_items;
alter publication supabase_realtime add table public.sync_logs;
