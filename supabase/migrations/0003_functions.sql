-- WILD Hub — server-side functions used by the app. Run after 0002.

-- Save an event and its budget lines in one go (all or nothing). Admin only (RLS still applies).
create or replace function public.save_budget(ev jsonb, lines jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare eid uuid := nullif(ev->>'id','')::uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if eid is null then
    insert into public.events(name, client, client_phone, event_date, venue, status, lead, discount, advance, paid, notes, confirmed_on, enquiry_id)
    values (ev->>'name', coalesce(ev->>'client',''), coalesce(ev->>'client_phone',''), nullif(ev->>'event_date','')::date, coalesce(ev->>'venue',''),
            coalesce(ev->>'status','Enquiry'), coalesce(ev->>'lead',''), coalesce((ev->>'discount')::numeric,0), coalesce((ev->>'advance')::numeric,0),
            coalesce((ev->>'paid')::numeric,0), coalesce(ev->>'notes',''), nullif(ev->>'confirmed_on','')::date, nullif(ev->>'enquiry_id','')::uuid)
    returning id into eid;
  else
    update public.events set name = ev->>'name', client = coalesce(ev->>'client',''), client_phone = coalesce(ev->>'client_phone',''),
      event_date = nullif(ev->>'event_date','')::date, venue = coalesce(ev->>'venue',''), status = coalesce(ev->>'status','Enquiry'),
      lead = coalesce(ev->>'lead',''), discount = coalesce((ev->>'discount')::numeric,0), advance = coalesce((ev->>'advance')::numeric,0),
      paid = coalesce((ev->>'paid')::numeric,0), notes = coalesce(ev->>'notes',''), confirmed_on = nullif(ev->>'confirmed_on','')::date
    where id = eid;
    delete from public.budget_lines where event_id = eid;
  end if;
  insert into public.budget_lines(event_id, position, service, qty, rate, cost, vendor)
  select eid, (l.ord - 1)::int, coalesce(l.v->>'service',''), nullif(l.v->>'qty','')::numeric, coalesce(nullif(l.v->>'rate','')::numeric, 0),
         nullif(l.v->>'cost','')::numeric, coalesce(l.v->>'vendor','')
  from jsonb_array_elements(coalesce(lines,'[]'::jsonb)) with ordinality as l(v, ord);
  return eid;
end $$;
revoke all on function public.save_budget(jsonb,jsonb) from public, anon;
grant execute on function public.save_budget(jsonb,jsonb) to authenticated;

-- Website enquiry intake: called only by the server (service role) after spam checks.
create or replace function public.rate_limited(k text, max_hits int, per interval) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.rate_limits where at < now() - interval '1 day';
  if (select count(*) from public.rate_limits where key = k and at > now() - per) >= max_hits then return true; end if;
  insert into public.rate_limits(key) values (k);
  return false;
end $$;
revoke all on function public.rate_limited(text,int,interval) from public, anon, authenticated;
