-- Exercises the Slot schema as two users and as a signed-out client.
\set ON_ERROR_STOP on
\set alice '11111111-1111-1111-1111-111111111111'
\set bob   '22222222-2222-2222-2222-222222222222'

set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
select public.slot_seed_demo();
do $$ begin
  assert (select count(*) from public.slot_services) = 3, 'alice has 3 services';
  assert (select count(*) from public.slot_bookings) = 10, 'alice has 10 bookings';
  assert (select count(*) from public.slot_bookings where status = 'confirmed') = 6, '6 confirmed';
  assert (select count(*) from public.slot_bookings where status = 'cancelled') = 1, '1 cancelled';
  assert (select bool_and(ends_at - starts_at = make_interval(mins => s.minutes)) from public.slot_bookings b join public.slot_services s on s.id = b.service_id), 'end derived from service';
end $$;

-- A day well in the future, on a Wednesday, in Santiago time.
create temp table probe as
  select (d + time '11:00') at time zone 'America/Santiago' as eleven, d
  from (select (date '2031-01-01' + ((3 - extract(isodow from date '2031-01-01')::int + 7) % 7)) as d) x;
grant select on probe to authenticated;

do $$
declare
  svc uuid := (select id from public.slot_services where name = 'Extended session');
  short uuid := (select id from public.slot_services where name = 'Follow-up');
  t timestamptz := (select eleven from probe);
begin
  insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (svc, t, 'A', 'a@example.com');
  -- Overlap rejected (11:30 falls inside 11:00-12:00).
  begin insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, t + interval '30 minutes', 'B', 'b@example.com');
    raise exception 'overlap accepted';
  exception when exclusion_violation then null; end;
  -- Back-to-back is fine.
  insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, t + interval '60 minutes', 'C', 'c@example.com');
  -- Crossing the lunch break (12:30 + 60 min) is rejected.
  begin insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (svc, t + interval '90 minutes', 'D', 'd@example.com');
    raise exception 'lunch overlap accepted';
  exception when check_violation then null; end;
  -- Saturday rejected; unaligned minute rejected; past rejected; bad email rejected.
  begin insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, t + interval '3 days', 'E', 'e@example.com'); raise exception 'saturday accepted';
  exception when check_violation then null; end;
  begin insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, t + interval '7 minutes', 'F', 'f@example.com'); raise exception 'unaligned accepted';
  exception when check_violation then null; end;
  begin insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, now() - interval '1 day', 'G', 'g@example.com'); raise exception 'past accepted';
  exception when check_violation then null; end;
  begin insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, t + interval '4 hours', 'H', 'nope'); raise exception 'bad email accepted';
  exception when check_violation then null; end;
  -- Cancelling frees the slot.
  update public.slot_bookings set status = 'cancelled' where client_name = 'A';
  insert into public.slot_bookings (service_id, starts_at, client_name, client_email) values (short, t + interval '30 minutes', 'B', 'b@example.com');
  -- Status rules: cancelled is final; confirmed cannot go back; times cannot be edited.
  begin update public.slot_bookings set status = 'pending' where client_name = 'A'; raise exception 'reopened cancelled';
  exception when check_violation then null; end;
  update public.slot_bookings set status = 'confirmed' where client_name = 'B';
  begin update public.slot_bookings set status = 'pending' where client_name = 'B'; raise exception 'confirmed back to pending';
  exception when check_violation then null; end;
  begin update public.slot_bookings set starts_at = starts_at + interval '1 hour' where client_name = 'B'; raise exception 'time edited';
  exception when insufficient_privilege then null; end;
end $$;

-- Bob sees nothing of Alice's, and Alice's 11:30 booking does not block Bob's 11:30.
select set_config('request.jwt.claim.sub', :'bob', false);
select public.slot_seed_demo();
do $$ begin
  assert (select count(*) from public.slot_bookings) = 10, 'bob sees only his own 10';
  insert into public.slot_bookings (service_id, starts_at, client_name, client_email)
  select id, (select eleven from probe) + interval '30 minutes', 'Bob client', 'x@example.com' from public.slot_services where name = 'Follow-up';
  update public.slot_bookings set status = 'cancelled' where client_name = 'B';
end $$;

reset role;
set role anon;
do $$ begin
  begin perform 1 from public.slot_bookings; raise exception 'anon read bookings';
  exception when insufficient_privilege then null; end;
  begin perform public.slot_seed_demo(); raise exception 'anon ran seed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert (select status from public.slot_bookings where client_name = 'B') = 'confirmed', 'bob could not cancel alice''s booking';
  assert (select count(*) from public.slot_bookings) = 10 + 3 + 10 + 1, 'all rows accounted for';
end $$;
select 'slot RLS tests passed';
