-- Update studio contact details with Nisha's confirmed email & Instagram link (keeping phone/whatsapp editable in Settings)
update public.app_settings
set value = jsonb_set(
  jsonb_set(
    jsonb_set(
      value,
      '{email}',
      '"ns1447688@gmail.com"'::jsonb,
      true
    ),
    '{instagram_handle}',
    '"@_glambynisha"'::jsonb,
    true
  ),
  '{instagram_url}',
  '"https://www.instagram.com/_glambynisha?bqrl=MXA4YWNmOGtmaHlsNg=="'::jsonb,
  true
)
where key = 'contact_info';
