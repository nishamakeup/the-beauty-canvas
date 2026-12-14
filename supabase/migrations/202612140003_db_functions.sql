-- =============================================================================
-- THE BEAUTY CANVAS — by Nisha Sharma
-- Migration 0003: Transactional Database Functions & Non-PII Availability RPC
-- =============================================================================

-- Non-PII availability summary for public booking calendar
create or replace function public.get_public_availability(p_date date)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_available jsonb;
  v_blocked jsonb;
  v_booked jsonb;
  v_full_day_blocked boolean;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', id, 'start_time', start_time, 'end_time', end_time)
      order by start_time
    ),
    '[]'::jsonb
  )
  into v_available
  from public.availability
  where slot_date = p_date and slot_type = 'AVAILABLE';

  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', id, 'start_time', start_time, 'end_time', end_time)
      order by start_time
    ),
    '[]'::jsonb
  )
  into v_blocked
  from public.availability
  where slot_date = p_date and slot_type = 'BLOCKED';

  -- Also treat active confirmed/rescheduled appointments as busy time windows without exposing customer PII
  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', id, 'start_time', start_time, 'end_time', end_time)
      order by start_time
    ),
    '[]'::jsonb
  )
  into v_booked
  from public.appointments
  where appointment_date = p_date
    and status in ('CONFIRMED', 'RESCHEDULED');

  select exists (
    select 1
    from public.availability
    where slot_date = p_date
      and slot_type = 'BLOCKED'
      and start_time <= '00:00'
      and end_time >= '23:59'
  )
  into v_full_day_blocked;

  return jsonb_build_object(
    'slot_date', p_date,
    'available_slots', v_available,
    'blocked_slots', v_blocked || v_booked,
    'is_full_day_blocked', v_full_day_blocked
  );
end;
$$;

grant execute on function public.get_public_availability(date) to anon, authenticated;

-- Transactional enquiry confirmation with duplicate & conflict guard
create or replace function public.confirm_enquiry_appointment(
  p_enquiry_id uuid,
  p_appointment_date date,
  p_start_time text,
  p_end_time text,
  p_notes text default null,
  p_override_conflict boolean default false,
  p_actor_user_id uuid default null,
  p_source text default 'ANDROID_APP'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enquiry public.enquiries%rowtype;
  v_previous_status text;
  v_existing_appointment public.appointments%rowtype;
  v_conflict_appointment record;
  v_blocked_slot record;
  v_created_appointment public.appointments%rowtype;
begin
  -- Verify caller is active admin or service_role
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'UNAUTHORIZED';
  end if;

  -- Lock enquiry row
  select * into v_enquiry
  from public.enquiries
  where id = p_enquiry_id
  for update;

  if not found then
    raise exception 'ENQUIRY_NOT_FOUND';
  end if;

  -- Guard against duplicate active appointments for the same enquiry
  select * into v_existing_appointment
  from public.appointments
  where enquiry_id = p_enquiry_id
    and status <> 'CANCELLED'
  limit 1;

  if found then
    return jsonb_build_object(
      'result', 'ALREADY_CONFIRMED',
      'appointment', to_jsonb(v_existing_appointment),
      'enquiry', to_jsonb(v_enquiry)
    );
  end if;

  -- Check manual blocked availability
  select id, start_time, end_time, reason
  into v_blocked_slot
  from public.availability
  where slot_date = p_appointment_date
    and slot_type = 'BLOCKED'
    and p_start_time < end_time
    and start_time < p_end_time
  limit 1;

  if found and not p_override_conflict then
    return jsonb_build_object(
      'result', 'CONFLICT',
      'conflict_type', 'BLOCKED_AVAILABILITY',
      'conflict_detail', jsonb_build_object(
        'start_time', v_blocked_slot.start_time,
        'end_time', v_blocked_slot.end_time,
        'reason', v_blocked_slot.reason
      )
    );
  end if;

  -- Check overlapping confirmed/rescheduled appointments
  select id, enquiry_code, customer_name, start_time, end_time
  into v_conflict_appointment
  from public.appointments
  where appointment_date = p_appointment_date
    and status in ('CONFIRMED', 'RESCHEDULED')
    and p_start_time < end_time
    and start_time < p_end_time
  limit 1;

  if found and not p_override_conflict then
    return jsonb_build_object(
      'result', 'CONFLICT',
      'conflict_type', 'OVERLAPPING_APPOINTMENT',
      'conflict_detail', jsonb_build_object(
        'appointment_id', v_conflict_appointment.id,
        'enquiry_code', v_conflict_appointment.enquiry_code,
        'customer_name', v_conflict_appointment.customer_name,
        'start_time', v_conflict_appointment.start_time,
        'end_time', v_conflict_appointment.end_time
      )
    );
  end if;

  -- Create confirmed appointment
  insert into public.appointments (
    enquiry_id,
    enquiry_code,
    customer_name,
    phone,
    email,
    service_id,
    service_name,
    appointment_date,
    start_time,
    end_time,
    event_location,
    status,
    notes,
    conflict_overridden
  ) values (
    v_enquiry.id,
    v_enquiry.enquiry_code,
    v_enquiry.customer_name,
    v_enquiry.phone,
    v_enquiry.email,
    v_enquiry.service_id,
    v_enquiry.service_name_snapshot,
    p_appointment_date,
    p_start_time,
    p_end_time,
    v_enquiry.event_location,
    'CONFIRMED',
    coalesce(p_notes, v_enquiry.internal_notes),
    p_override_conflict
  )
  returning * into v_created_appointment;

  v_previous_status := v_enquiry.status;

  -- Update enquiry status & version
  update public.enquiries
  set status = 'CONFIRMED',
      version = version + 1
  where id = v_enquiry.id
  returning * into v_enquiry;

  -- Record status history
  insert into public.enquiry_status_history (
    enquiry_id,
    previous_status,
    new_status,
    changed_by_user_id,
    changed_by_source,
    note
  ) values (
    v_enquiry.id,
    v_previous_status,
    'CONFIRMED',
    coalesce(p_actor_user_id, auth.uid()),
    p_source,
    coalesce(p_notes, 'Appointment confirmed')
  );

  -- Record admin audit log
  insert into public.admin_audit_logs (
    actor_user_id,
    action,
    entity_type,
    entity_id,
    metadata
  ) values (
    coalesce(p_actor_user_id, auth.uid()),
    'CONFIRM_APPOINTMENT',
    'appointments',
    v_created_appointment.id::text,
    jsonb_build_object(
      'enquiry_id', v_enquiry.id,
      'enquiry_code', v_enquiry.enquiry_code,
      'conflict_overridden', p_override_conflict
    )
  );

  return jsonb_build_object(
    'result', 'CONFIRMED',
    'appointment', to_jsonb(v_created_appointment),
    'enquiry', to_jsonb(v_enquiry)
  );
end;
$$;

grant execute on function public.confirm_enquiry_appointment(uuid, date, text, text, text, boolean, uuid, text) to authenticated;
