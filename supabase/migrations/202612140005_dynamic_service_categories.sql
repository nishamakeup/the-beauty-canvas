-- Allow owner-defined service and portfolio categories managed in app_settings ('service_categories')

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.services'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.services drop constraint %I', c.conname);
  end loop;

  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.portfolio_items'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.portfolio_items drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.services
  add constraint services_category_format_check
  check (char_length(trim(category)) between 2 and 40 and category ~ '^[A-Z0-9_]+$');

alter table public.portfolio_items
  add constraint portfolio_items_category_format_check
  check (char_length(trim(category)) between 2 and 40 and category ~ '^[A-Z0-9_]+$');

insert into public.app_settings (key, value, is_public)
values (
  'service_categories',
  '[
    {"code": "BRIDAL", "label_en": "Bridal Makeup", "label_hi": "ब्राइडल मेकअप"},
    {"code": "PARTY", "label_en": "Party Makeup", "label_hi": "पार्टी मेकअप"},
    {"code": "ENGAGEMENT", "label_en": "Engagement Makeup", "label_hi": "सगाई मेकअप"},
    {"code": "HALDI", "label_en": "Haldi Makeup", "label_hi": "हल्दी मेकअप"},
    {"code": "GLOBAL_TREND", "label_en": "Global Trend Makeup", "label_hi": "ग्लोबल ट्रेंड मेकअप"},
    {"code": "GLASS_SKIN", "label_en": "Glass Skin Makeup", "label_hi": "ग्लास स्किन मेकअप"},
    {"code": "EYELASH_EXTENSIONS", "label_en": "Eyelash Extensions", "label_hi": "आईलैश एक्सटेंशन"},
    {"code": "SKIN_PREPARATION", "label_en": "Skin Preparation", "label_hi": "स्किन प्रिपरेशन"},
    {"code": "HAIR_STYLING", "label_en": "Basic Hair Styling", "label_hi": "बेसिक हेयर स्टाइलिंग"}
  ]'::jsonb,
  true
)
on conflict (key) do nothing;
