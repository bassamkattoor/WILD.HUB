-- WILD Hub — database schema, security rules and helper functions.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

-- ============ people ============
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text not null default '',
  phone       text default '',
  role        text not null default 'crew' check (role in ('admin','crew')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- People who don't sign in (or haven't yet). profile_id links them once they do.
create table public.team (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  role        text default '',
  phone       text default '',
  profile_id  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ============ sales ============
create table public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  received_at timestamptz not null default now(),
  name        text not null default '',
  phone       text default '',
  email       text default '',
  org         text default '',
  event_type  text default '',
  event_date  date,
  city        text default '',
  guests      text default '',
  budget      text default '',
  needs       text default '',
  notes       text default '',
  status      text not null default 'New' check (status in ('New','Contacted','Quoted','Booked','Lost')),
  event_id    uuid,
  source_hash text            -- hashed IP, used only for spam rate-limiting
);

create table public.events (
  id            uuid primary key default gen_random_uuid(),
  legacy_id     text unique,
  name          text not null,
  client        text default '',
  client_phone  text default '',
  event_date    date,
  venue         text default '',
  status        text not null default 'Enquiry' check (status in ('Enquiry','Confirmed','Done','Cancelled')),
  lead          text default '',
  discount      numeric(12,2) not null default 0,
  advance       numeric(12,2) not null default 0,
  paid          numeric(12,2) not null default 0,
  amount        numeric(12,2) not null default 0,   -- for events without a budget
  notes         text default '',
  confirmed_on  date,
  enquiry_id    uuid references public.enquiries(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.enquiries add constraint enquiries_event_fk foreign key (event_id) references public.events(id) on delete set null;

-- qty empty => rate is the line total; qty set => rate and cost are per piece
create table public.budget_lines (
  id        uuid primary key default gen_random_uuid(),
  event_id  uuid not null references public.events(id) on delete cascade,
  position  int not null default 0,
  service   text not null default '',
  qty       numeric(12,2),
  rate      numeric(12,2) not null default 0,
  cost      numeric(12,2),
  vendor    text default ''
);
create index on public.budget_lines(event_id);

create table public.rates (
  id       uuid primary key default gen_random_uuid(),
  service  text not null,
  rate     numeric(12,2),
  cost     numeric(12,2),
  position int not null default 0
);

-- ============ stock ============
create table public.items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  unit        text default 'pcs',
  warn_at     numeric(12,2) not null default 0,
  perishable  boolean not null default false,
  match_words text default '',     -- comma list; budget lines whose service contains one reserve this item
  notes       text default ''
);

create table public.stock_moves (
  id        uuid primary key default gen_random_uuid(),
  move_date date not null default current_date,
  item_id   uuid not null references public.items(id) on delete cascade,
  qty       numeric(12,2) not null,           -- + restock, - used/wasted
  cost      numeric(12,2),
  vendor    text default '',
  note      text default '',
  created_at timestamptz not null default now()
);

create table public.event_needs (
  id       uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  item_id  uuid not null references public.items(id) on delete cascade,
  qty      numeric(12,2) not null
);

-- ============ money & vendors ============
create table public.vendors (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  category  text default '',
  contact   text default '',
  phone     text default '',
  location  text default '',
  rates     text default '',
  rating    int check (rating between 1 and 5),
  notes     text default ''
);

create table public.money (
  id         uuid primary key default gen_random_uuid(),
  entry_date date not null default current_date,
  type       text not null check (type in ('Income','Expense')),
  amount     numeric(12,2) not null check (amount >= 0),
  category   text default '',
  event_id   uuid references public.events(id) on delete set null,
  party      text default '',
  mode       text default '',
  note       text default '',
  created_at timestamptz not null default now()
);

-- ============ work ============
create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  event_id    uuid references public.events(id) on delete cascade,
  assignee_id uuid references public.profiles(id) on delete set null,
  assignee    text default '',       -- display name (also for people without a login)
  due         date,
  status      text not null default 'To do' check (status in ('To do','Doing','Done')),
  note        text default '',
  created_at  timestamptz not null default now()
);

create table public.run_sheet (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events(id) on delete cascade,
  kind       text not null check (kind in ('Program','Duty')),
  at_time    time,
  item       text default '',
  person     text default '',
  profile_id uuid references public.profiles(id) on delete set null,
  area       text default '',
  notes      text default ''
);

create table public.checklist_steps (
  id          uuid primary key default gen_random_uuid(),
  template    text not null default 'Herbalife standard',
  task        text not null,
  days_before int not null default 0,
  assignee    text default '',
  position    int not null default 0
);

-- Openings (kind = 'opening') and people on jobs (kind = 'assignment')
create table public.crew_jobs (
  id          uuid primary key default gen_random_uuid(),
  legacy_id   text unique,
  kind        text not null check (kind in ('opening','assignment')),
  event_id    uuid not null references public.events(id) on delete cascade,
  duty        text default '',
  pay         numeric(12,2) not null default 0,
  slots       int not null default 1,
  opening_id  uuid references public.crew_jobs(id) on delete set null,
  profile_id  uuid references public.profiles(id) on delete set null,
  person      text default '',
  status      text not null check (status in ('Open','Closed','Applied','Assigned','Done','Declined')),
  paid        numeric(12,2) not null default 0,
  paid_on     date,
  note        text default '',
  created_at  timestamptz not null default now()
);

-- ============ audit log ============
create table public.audit_log (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  actor      uuid,
  table_name text not null,
  row_id     text,
  action     text not null,
  old_row    jsonb,
  new_row    jsonb
);

create table public.rate_limits (
  key        text not null,
  at         timestamptz not null default now()
);
create index on public.rate_limits(key, at);

-- ============ helpers ============
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

-- events a crew member is involved in (or can apply to)
create or replace function public.my_event_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select event_id from public.crew_jobs where profile_id = auth.uid()
  union select event_id from public.crew_jobs where kind = 'opening' and status = 'Open'
  union select event_id from public.tasks where assignee_id = auth.uid() and event_id is not null
  union select event_id from public.run_sheet where profile_id = auth.uid();
$$;

-- new auth user -> profile. Role is never taken from user-editable metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          case when new.raw_app_meta_data->>'role' = 'admin' then 'admin' else 'crew' end)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger events_touch before update on public.events for each row execute function public.touch_updated_at();

create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log(actor, table_name, row_id, action, old_row, new_row)
  values (auth.uid(), tg_table_name,
          coalesce((case when tg_op = 'DELETE' then old.id else new.id end)::text, ''),
          tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['events','budget_lines','enquiries','money','stock_moves','items','vendors','tasks','crew_jobs','profiles','rates','run_sheet','team','event_needs','checklist_steps'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit()', t, t);
  end loop;
end $$;

-- ============ row-level security ============
do $$ declare t text; begin
  foreach t in array array['profiles','team','enquiries','events','budget_lines','rates','items','stock_moves','event_needs','vendors','money','tasks','run_sheet','checklist_steps','crew_jobs','audit_log','rate_limits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Admin-only tables: admins do everything, nobody else sees a row.
do $$ declare t text; begin
  foreach t in array array['team','enquiries','budget_lines','rates','items','stock_moves','event_needs','vendors','money','checklist_steps'] loop
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- profiles: everyone signed in reads their own; admins read/change all
create policy own_read   on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy admin_write on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- events: admins full; crew get NO direct access (they use crew_events() which hides money)
create policy admin_all on public.events for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- tasks: admins full; crew read their own (status changes go through set_my_task_status)
create policy admin_all on public.tasks for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crew_read on public.tasks for select to authenticated using (public.is_active() and assignee_id = auth.uid());

-- run sheet: admins full; crew read rows for events they work on
create policy admin_all on public.run_sheet for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crew_read on public.run_sheet for select to authenticated using (public.is_active() and event_id in (select public.my_event_ids()));

-- crew jobs: admins full; crew read own rows + open jobs (apply/withdraw via functions)
create policy admin_all on public.crew_jobs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crew_read on public.crew_jobs for select to authenticated using (public.is_active() and (profile_id = auth.uid() or (kind = 'opening' and status = 'Open')));

-- audit log: admins read only
create policy admin_read on public.audit_log for select to authenticated using (public.is_admin());
-- rate_limits: no policies (server only)

-- ============ functions crew can call ============
create or replace function public.crew_events()
returns table (id uuid, name text, event_date date, venue text, status text, lead text)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, e.event_date, e.venue, e.status, e.lead
  from public.events e
  where public.is_active() and e.status <> 'Cancelled' and e.id in (select public.my_event_ids());
$$;

create or replace function public.opening_fill()
returns table (opening_id uuid, filled bigint)
language sql stable security definer set search_path = public as $$
  select opening_id, count(*) from public.crew_jobs
  where public.is_active() and opening_id is not null and status in ('Assigned','Done') group by opening_id;
$$;

create or replace function public.set_my_task_status(task_id uuid, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active() then raise exception 'not allowed'; end if;
  if new_status not in ('To do','Doing','Done') then raise exception 'bad status'; end if;
  update public.tasks set status = new_status where id = task_id and (assignee_id = auth.uid() or public.is_admin());
  if not found then raise exception 'not allowed'; end if;
end $$;

create or replace function public.apply_for_job(job_id uuid, apply_note text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare o public.crew_jobs; me public.profiles; new_id uuid;
begin
  select * into me from public.profiles where id = auth.uid() and active;
  if me.id is null then raise exception 'not allowed'; end if;
  select * into o from public.crew_jobs where id = job_id and kind = 'opening' and status = 'Open' for update;
  if o.id is null then raise exception 'job_closed'; end if;
  if exists (select 1 from public.crew_jobs where opening_id = o.id and profile_id = me.id) then raise exception 'already_applied'; end if;
  insert into public.crew_jobs(kind, event_id, duty, pay, opening_id, profile_id, person, status, note)
  values ('assignment', o.event_id, o.duty, o.pay, o.id, me.id, me.full_name, 'Applied', left(coalesce(apply_note,''), 300))
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.withdraw_application(job_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.crew_jobs where id = job_id and profile_id = auth.uid() and status = 'Applied';
  if not found then raise exception 'not allowed'; end if;
end $$;

-- lock the functions down
revoke all on function public.crew_events(), public.opening_fill(), public.set_my_task_status(uuid,text),
  public.apply_for_job(uuid,text), public.withdraw_application(uuid), public.my_event_ids() from public, anon;
grant execute on function public.crew_events(), public.opening_fill(), public.set_my_task_status(uuid,text),
  public.apply_for_job(uuid,text), public.withdraw_application(uuid), public.my_event_ids() to authenticated;
revoke all on function public.handle_new_user(), public.audit() from public, anon, authenticated;

-- realtime for live updates
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.events, public.budget_lines, public.enquiries, public.tasks, public.crew_jobs, public.money, public.stock_moves;
  end if;
end $$;
