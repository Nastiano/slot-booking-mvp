-- Slot schema: services and bookings, owned per user, protected by Row Level Security.
-- Clinic hours are Monday to Friday, 09:00-13:00 and 14:00-18:00, America/Santiago.
-- Overlapping bookings are rejected by an exclusion constraint; times are stored as timestamptz.

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

create table public.slot_services (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  minutes integer not null check (minutes in (15, 30, 45, 60, 90)),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table public.slot_bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  service_id uuid not null references public.slot_services (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  client_name text not null check (char_length(btrim(client_name)) between 1 and 80),
  client_email text not null check (client_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  note text not null default '' check (char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- One person, one chair: live bookings of a workspace never overlap.
  constraint slot_bookings_no_overlap exclude using gist (
    owner_id with =, tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelled')
);

create index slot_bookings_day_idx on public.slot_bookings (owner_id, starts_at);

-- Booking rules: future start, aligned to 15 minutes, inside clinic hours, end derived from the service.
create or replace function public.slot_check_booking() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  service_minutes integer;
  local_start timestamp;
  local_end timestamp;
  start_minute integer;
  end_minute integer;
begin
  if tg_op = 'UPDATE' then
    if old.status = 'cancelled' then
      raise exception 'A cancelled booking cannot change' using errcode = '23514';
    end if;
    if new.status = 'pending' and old.status = 'confirmed' then
      raise exception 'A confirmed booking cannot go back to pending' using errcode = '23514';
    end if;
    return new;
  end if;

  select s.minutes into service_minutes from public.slot_services s where s.id = new.service_id and s.owner_id = new.owner_id;
  if service_minutes is null then
    raise exception 'Service not found' using errcode = '42501';
  end if;
  new.ends_at := new.starts_at + make_interval(mins => service_minutes);
  new.status := 'pending';
  if new.starts_at <= now() then
    raise exception 'Choose a time in the future' using errcode = '23514';
  end if;
  local_start := new.starts_at at time zone 'America/Santiago';
  local_end := new.ends_at at time zone 'America/Santiago';
  start_minute := extract(hour from local_start)::int * 60 + extract(minute from local_start)::int;
  end_minute := extract(hour from local_end)::int * 60 + extract(minute from local_end)::int;
  if extract(isodow from local_start) > 5
     or local_end::date <> local_start::date
     or extract(second from local_start) <> 0
     or start_minute % 15 <> 0
     or not ((start_minute >= 540 and end_minute <= 780) or (start_minute >= 840 and end_minute <= 1080)) then
    raise exception 'Outside clinic hours' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger slot_bookings_check before insert or update on public.slot_bookings
for each row execute function public.slot_check_booking();

alter table public.slot_services enable row level security;
alter table public.slot_bookings enable row level security;

create policy "own services" on public.slot_services for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own bookings" on public.slot_bookings for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

revoke all on public.slot_services, public.slot_bookings from anon, authenticated;
grant select, delete on public.slot_services to authenticated;
grant insert (name, minutes) on public.slot_services to authenticated;
grant select on public.slot_bookings to authenticated;
grant insert (service_id, starts_at, client_name, client_email, note) on public.slot_bookings to authenticated;
-- After booking, only the status moves (pending -> confirmed -> cancelled); times are never edited.
grant update (status) on public.slot_bookings to authenticated;

create or replace function public.slot_seed_demo() returns void
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  first_visit uuid; follow_up uuid; long_session uuid;
  local_today date := (now() at time zone 'America/Santiago')::date;
  d date;
  n integer := 0;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from public.slot_services where owner_id = me;
  insert into public.slot_services (name, minutes) values ('First visit', 45) returning id into first_visit;
  insert into public.slot_services (name, minutes) values ('Follow-up', 30) returning id into follow_up;
  insert into public.slot_services (name, minutes) values ('Extended session', 60) returning id into long_session;

  -- A few bookings on the next three working days. Names and emails are invented.
  d := local_today;
  while n < 3 loop
    d := d + 1;
    continue when extract(isodow from d) > 5;
    n := n + 1;
    insert into public.slot_bookings (service_id, starts_at, client_name, client_email)
    values (first_visit, (d + time '09:00') at time zone 'America/Santiago', 'Camila Rojas', 'camila@example.com'),
           (follow_up, (d + time '10:30') at time zone 'America/Santiago', 'Jorge Muñoz', 'jorge@example.com'),
           (long_session, (d + time '14:00') at time zone 'America/Santiago', 'Valentina Soto', 'valentina@example.com');
    if n = 1 then
      insert into public.slot_bookings (service_id, starts_at, client_name, client_email, note)
      values (follow_up, (d + time '16:15') at time zone 'America/Santiago', 'Pablo Díaz', 'pablo@example.com', 'Prefers afternoon visits.');
    end if;
  end loop;
  update public.slot_bookings set status = 'confirmed' where owner_id = me and client_name in ('Camila Rojas', 'Valentina Soto');
  update public.slot_bookings set status = 'cancelled' where owner_id = me and client_name = 'Jorge Muñoz' and starts_at = (
    select max(starts_at) from public.slot_bookings where owner_id = me and client_name = 'Jorge Muñoz'
  );
end $$;

revoke all on function public.slot_seed_demo() from public, anon;
revoke all on function public.slot_check_booking() from public, anon, authenticated;
grant execute on function public.slot_seed_demo() to authenticated;
