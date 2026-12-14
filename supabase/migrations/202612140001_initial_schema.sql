-- =============================================================================
-- THE BEAUTY CANVAS — by Nisha Sharma
-- Migration 0001: Core Relational Schema & Initial Seed Data
-- =============================================================================

create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. admin_users
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'OWNER' check (role in ('OWNER', 'ADMIN')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- 2. services
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null check (
    category in (
      'BRIDAL',
      'PARTY',
      'ENGAGEMENT',
      'HALDI',
      'GLOBAL_TREND',
      'GLASS_SKIN',
      'EYELASH_EXTENSIONS',
      'SKIN_PREPARATION',
      'HAIR_STYLING'
    )
  ),
  name_en text not null,
  name_hi text not null,
  description_en text not null,
  description_hi text not null,
  -- NULL until Nisha enters real prices; never fabricate prices
  starting_price integer check (starting_price is null or starting_price >= 0),
  price_note_en text,
  price_note_hi text,
  duration_minutes integer check (duration_minutes is null or duration_minutes >= 15),
  image_path text,
  image_url text,
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- 3. enquiries
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_code text not null unique,
  customer_name text not null,
  phone text not null,
  email text,
  service_id uuid references public.services(id) on delete set null,
  service_name_snapshot text not null,
  preferred_date date not null,
  preferred_time text not null,
  event_date date,
  event_location text not null,
  additional_requirements text,
  preferred_communication text not null default 'WHATSAPP' check (
    preferred_communication in ('WHATSAPP', 'PHONE', 'EMAIL')
  ),
  consent_to_contact boolean not null default false check (consent_to_contact = true),
  language text not null default 'en' check (language in ('en', 'hi')),
  status text not null default 'NEW' check (
    status in (
      'NEW',
      'CONTACTED',
      'QUOTATION_SENT',
      'AWAITING_CONFIRMATION',
      'CONFIRMED',
      'COMPLETED',
      'CANCELLED'
    )
  ),
  internal_notes text,
  source text not null default 'WEBSITE' check (source in ('WEBSITE', 'ADMIN')),
  version integer not null default 1,
  sheets_last_synced_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_enquiries_status on public.enquiries(status);
create index if not exists idx_enquiries_preferred_date on public.enquiries(preferred_date);
create index if not exists idx_enquiries_created_at on public.enquiries(created_at desc);

create trigger trg_enquiries_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

-- 4. enquiry_status_history
create table if not exists public.enquiry_status_history (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  previous_status text,
  new_status text not null check (
    new_status in (
      'NEW',
      'CONTACTED',
      'QUOTATION_SENT',
      'AWAITING_CONFIRMATION',
      'CONFIRMED',
      'COMPLETED',
      'CANCELLED'
    )
  ),
  changed_by_user_id uuid references auth.users(id) on delete set null,
  changed_by_source text not null default 'SYSTEM' check (
    changed_by_source in ('ANDROID_APP', 'GOOGLE_SHEETS', 'SYSTEM', 'WEBSITE')
  ),
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_status_history_enquiry_id
  on public.enquiry_status_history(enquiry_id, created_at desc);

-- 5. appointments
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  enquiry_code text not null,
  customer_name text not null,
  phone text not null,
  email text,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,
  appointment_date date not null,
  start_time text not null,
  end_time text not null,
  event_location text not null,
  status text not null default 'CONFIRMED' check (
    status in ('CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED')
  ),
  notes text,
  conflict_overridden boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Prevent duplicate active appointments for the same enquiry
create unique index if not exists idx_appointments_unique_active_enquiry
  on public.appointments(enquiry_id)
  where status <> 'CANCELLED';

create index if not exists idx_appointments_date_status
  on public.appointments(appointment_date, status);

create trigger trg_appointments_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- 6. availability
create table if not exists public.availability (
  id uuid primary key default gen_random_uuid(),
  slot_date date not null,
  start_time text not null,
  end_time text not null,
  slot_type text not null check (slot_type in ('AVAILABLE', 'BLOCKED')),
  reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_availability_date on public.availability(slot_date);

create trigger trg_availability_updated_at
  before update on public.availability
  for each row execute function public.set_updated_at();

-- 7. portfolio_items
create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (
    category in (
      'BRIDAL',
      'PARTY',
      'ENGAGEMENT',
      'HALDI',
      'GLOBAL_TREND',
      'GLASS_SKIN',
      'EYELASH_EXTENSIONS',
      'SKIN_PREPARATION',
      'HAIR_STYLING'
    )
  ),
  title_en text not null,
  title_hi text not null,
  caption_en text not null default '',
  caption_hi text not null default '',
  storage_path text not null,
  thumbnail_path text,
  public_url text,
  thumbnail_url text,
  aspect_ratio text default '4:5',
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_portfolio_published_order
  on public.portfolio_items(is_published, display_order asc, created_at desc);

create trigger trg_portfolio_items_updated_at
  before update on public.portfolio_items
  for each row execute function public.set_updated_at();

-- 8. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid references public.enquiries(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  channel text not null check (channel in ('PUSH', 'EMAIL', 'WHATSAPP')),
  recipient_type text not null check (recipient_type in ('OWNER', 'CUSTOMER')),
  recipient_target text not null,
  event_type text not null,
  status text not null check (
    status in (
      'PENDING',
      'SENT',
      'FAILED',
      'AWAITING_CONFIGURATION',
      'SKIPPED_NO_CONSENT'
    )
  ),
  provider_message_id text,
  error_message text,
  payload_summary jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_created_at on public.notifications(created_at desc);

-- 9. push_subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references public.admin_users(id) on delete cascade,
  device_token text not null unique,
  platform text not null default 'android' check (platform in ('android', 'ios')),
  device_name text,
  app_version text,
  is_active boolean not null default true,
  last_seen_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

-- 10. app_settings
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

-- 11. sync_logs
create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid references public.enquiries(id) on delete set null,
  enquiry_code text,
  direction text not null check (direction in ('SUPABASE_TO_SHEETS', 'SHEETS_TO_SUPABASE')),
  status text not null check (status in ('SUCCESS', 'FAILED', 'CONFLICT', 'AWAITING_CONFIGURATION')),
  details text,
  conflict_payload jsonb,
  attempts integer not null default 1,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_sync_logs_created_at on public.sync_logs(created_at desc);

-- 12. faqs (editable from Android app)
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  question_en text not null,
  question_hi text not null,
  answer_en text not null,
  answer_hi text not null,
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_faqs_updated_at
  before update on public.faqs
  for each row execute function public.set_updated_at();

-- 13. testimonials (empty/unpublished by default until genuine feedback exists)
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  occasion_en text not null default '',
  occasion_hi text not null default '',
  quote_en text not null,
  quote_hi text not null default '',
  is_published boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_testimonials_updated_at
  before update on public.testimonials
  for each row execute function public.set_updated_at();

-- 14. booking_rate_limits (backend anti-spam throttling)
create table if not exists public.booking_rate_limits (
  id uuid primary key default gen_random_uuid(),
  identifier_hash text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_rate_limits_identifier_time
  on public.booking_rate_limits(identifier_hash, created_at desc);

-- 15. admin_audit_logs
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- =============================================================================
-- Seed Initial Services (NO fabricated prices — starting_price is NULL)
-- =============================================================================
insert into public.services (
  slug, category, name_en, name_hi, description_en, description_hi,
  starting_price, duration_minutes, is_active, display_order
) values
  (
    'bridal-makeup',
    'BRIDAL',
    'Bridal Makeup',
    'ब्राइडल मेकअप',
    'Personalised bridal artistry tailored to your attire, lighting and skin needs, including attentive skin preparation.',
    'आपकी पोशाक, रोशनी और त्वचा के अनुसार व्यक्तिगत ब्राइडल मेकअप, जिसमें त्वचा की संपूर्ण तैयारी शामिल है।',
    null,
    180,
    true,
    1
  ),
  (
    'party-makeup',
    'PARTY',
    'Party Makeup',
    'पार्टी मेकअप',
    'Refined, camera-ready makeup designed for receptions, family celebrations and evening gatherings.',
    'रिसेप्शन, पारिवारिक समारोह और शाम के कार्यक्रमों के लिए सुंदर व आकर्षक पार्टी मेकअप।',
    null,
    90,
    true,
    2
  ),
  (
    'engagement-makeup',
    'ENGAGEMENT',
    'Engagement Makeup',
    'सगाई मेकअप',
    'Balanced, luminous artistry crafted to complement engagement outfits and close-up photography.',
    'सगाई के परिधान और फोटोग्राफी के अनुरूप संतुलित व चमकदार सगाई मेकअप।',
    null,
    120,
    true,
    3
  ),
  (
    'haldi-makeup',
    'HALDI',
    'Haldi Makeup',
    'हल्दी मेकअप',
    'Fresh, lightweight and breathable makeup created for daytime Haldi and Mehendi ceremonies.',
    'दिन के हल्दी और मेहंदी समारोहों के लिए ताज़गी भरा, हल्का और टिकाऊ मेकअप।',
    null,
    90,
    true,
    4
  ),
  (
    'global-trend-makeup',
    'GLOBAL_TREND',
    'Global Trend Makeup',
    'ग्लोबल ट्रेंड मेकअप',
    'Modern international beauty techniques adapted harmoniously to Indian skin tones and facial features.',
    'भारतीय त्वचा और चेहरे की बनावट के अनुरूप आधुनिक अंतरराष्ट्रीय मेकअप तकनीकें।',
    null,
    120,
    true,
    5
  ),
  (
    'glass-skin-makeup',
    'GLASS_SKIN',
    'Glass Skin Makeup',
    'ग्लास स्किन मेकअप',
    'Hydration-focused complexion artistry delivering a smooth, dewy, light-reflecting finish.',
    'हाइड्रेशन-आधारित मेकअप तकनीक जो त्वचा को चिकना, प्राकृतिक और दमकता हुआ रूप देती है।',
    null,
    120,
    true,
    6
  ),
  (
    'eyelash-extensions',
    'EYELASH_EXTENSIONS',
    'Eyelash Extensions',
    'आईलैश एक्सटेंशन',
    'Carefully placed eyelash extensions customised for natural lift, comfort and balanced eye framing.',
    'आँखों को प्राकृतिक उभार और संतुलित सुंदरता देने के लिए कस्टमाइज़्ड आईलैश एक्सटेंशन।',
    null,
    90,
    true,
    7
  ),
  (
    'skin-preparation',
    'SKIN_PREPARATION',
    'Skin Preparation',
    'स्किन प्रिपरेशन',
    'Targeted pre-makeup cleansing, hydration and barrier prep so makeup sits smoothly and comfortably.',
    'मेकअप से पहले त्वचा की सफाई, हाइड्रेशन और सही तैयारी ताकि मेकअप सहज और लंबे समय तक टिका रहे।',
    null,
    45,
    true,
    8
  ),
  (
    'basic-hair-styling',
    'HAIR_STYLING',
    'Basic Hair Styling',
    'बेसिक हेयर स्टाइलिंग',
    'Clean, occasion-ready hair styling including soft waves, sleek buns and neat pinning to complete your look.',
    'आपके लुक को पूर्ण करने के लिए सॉफ्ट वेव्स, बन और सलीकेदार पिनिंग सहित बेसिक हेयर स्टाइलिंग।',
    null,
    60,
    true,
    9
  )
on conflict (slug) do nothing;

-- =============================================================================
-- Seed Initial Settings (No fabricated contact details)
-- =============================================================================
insert into public.app_settings (key, value, is_public) values
  (
    'contact_info',
    '{
      "business_name": "THE BEAUTY CANVAS",
      "artist_name": "Nisha Sharma",
      "phone": "",
      "whatsapp_number": "",
      "email": "",
      "instagram_handle": "",
      "instagram_url": "",
      "location_en": "Patna, Bihar, India",
      "location_hi": "पटना, बिहार, भारत",
      "studio_note_en": "Appointments across Patna & venue bookings on request",
      "studio_note_hi": "पटना में अपॉइंटमेंट और अनुरोध पर वेन्यू विजिट उपलब्ध"
    }'::jsonb,
    true
  ),
  (
    'notification_preferences',
    '{
      "push_new_enquiry": true,
      "push_booking_updates": true,
      "push_upcoming_reminders": true,
      "email_owner_alerts": true,
      "email_customer_updates": true,
      "whatsapp_owner_alerts": true,
      "whatsapp_customer_updates": true
    }'::jsonb,
    false
  )
on conflict (key) do nothing;

-- =============================================================================
-- Seed Editable Default FAQs (General workflow facts only, no invented policies)
-- =============================================================================
insert into public.faqs (question_en, question_hi, answer_en, answer_hi, display_order, is_published)
select * from (
  values
    (
      'How does the booking request process work?',
      'बुकिंग अनुरोध प्रक्रिया कैसे काम करती है?',
      'Submit your preferred service, date, time and venue details using the booking form. Submitting a request does not immediately confirm the slot—Nisha reviews availability personally and contacts you to confirm.',
      'बुकिंग फ़ॉर्म में अपनी वांछित सेवा, तिथि, समय और स्थान का विवरण भेजें। अनुरोध भेजने से तुरंत पुष्टि नहीं होती—निशा व्यक्तिगत रूप से उपलब्धता देखकर आपसे संपर्क करेंगी।',
      1,
      true
    ),
    (
      'When is an appointment considered confirmed?',
      'अपॉइंटमेंट कन्फर्म कब माना जाता है?',
      'An appointment is confirmed only after Nisha Sharma reviews your request, discusses details with you and sends a confirmation update.',
      'अपॉइंटमेंट तभी कन्फर्म माना जाता है जब निशा शर्मा आपके अनुरोध की समीक्षा कर आपसे चर्चा के बाद पुष्टि संदेश भेजती हैं।',
      2,
      true
    ),
    (
      'How can I know exact pricing for my occasion?',
      'मेरे अवसर के लिए सटीक शुल्क की जानकारी कैसे मिलेगी?',
      'Where starting prices are not listed, please submit an enquiry with your occasion details and venue so Nisha can share a tailored quotation.',
      'जहाँ शुरुआती शुल्क प्रदर्शित नहीं है, कृपया अपने कार्यक्रम और स्थान के विवरण के साथ अनुरोध भेजें ताकि निशा आपको उपयुक्त कोटेशन साझा कर सकें।',
      3,
      true
    ),
    (
      'Does Nisha travel to event venues in Patna?',
      'क्या निशा पटना में कार्यक्रम स्थल (वेन्यू) पर सेवा प्रदान करती हैं?',
      'Yes, venue requirements can be mentioned in your booking request. Travel details and feasibility are confirmed directly during your consultation.',
      'जी हाँ, आप अपने बुकिंग अनुरोध में वेन्यू का विवरण लिख सकती हैं। ट्रैवल और समय से जुड़ी जानकारी परामर्श के दौरान तय की जाती है।',
      4,
      true
    ),
    (
      'What if I need to reschedule or cancel my request?',
      'यदि मुझे अपॉइंटमेंट पुनर्निर्धारित या रद्द करना हो तो क्या करें?',
      'Please reach out directly via WhatsApp or phone using your Enquiry Reference ID as early as possible. Specific rescheduling or cancellation terms will be shared with your quotation.',
      'कृपया अपनी पूछताछ संदर्भ आईडी के साथ यथाशीघ्र व्हाट्सएप या फ़ोन पर संपर्क करें। पुनर्निर्धारण और रद्दीकरण की शर्तें कोटेशन के समय साझा की जाती हैं।',
      5,
      true
    )
) as seed_faqs(question_en, question_hi, answer_en, answer_hi, display_order, is_published)
where not exists (select 1 from public.faqs);
