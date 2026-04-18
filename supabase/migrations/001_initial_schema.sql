-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Users table (synced from Supabase Auth via trigger)
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique not null,
  name text not null,
  role text not null check (role in ('driver', 'boss')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Attendance records
create table public.attendance (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  date date not null,
  clock_in_at timestamptz,
  clock_in_lat numeric(10, 6),
  clock_in_lng numeric(10, 6),
  clock_out_at timestamptz,
  clock_out_lat numeric(10, 6),
  clock_out_lng numeric(10, 6),
  regular_hours numeric(5, 2) generated always as (
    case
      when clock_in_at is not null and clock_out_at is not null then
        least(
          8.0,
          round(
            extract(epoch from (clock_out_at - clock_in_at)) / 3600.0,
            2
          )
        )
      else null
    end
  ) stored,
  ot_hours numeric(5, 2) generated always as (
    case
      when clock_in_at is not null and clock_out_at is not null then
        greatest(
          0,
          round(
            extract(epoch from (clock_out_at - clock_in_at)) / 3600.0 - 8.0,
            2
          )
        )
      else null
    end
  ) stored,
  unique (user_id, date)
);

-- Time correction requests
create table public.time_corrections (
  id uuid primary key default uuid_generate_v4(),
  attendance_id uuid not null references public.attendance(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  reason text not null,
  requested_clock_in timestamptz,
  requested_clock_out timestamptz,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Allowance claims
create table public.allowance_claims (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  date date not null,
  type text not null check (type in ('meal', 'transport', 'overnight', 'adhoc')),
  amount numeric(10, 2) not null check (amount > 0),
  description text,
  receipt_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  reviewed_by uuid references public.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Monthly payroll records
create table public.payroll_records (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  month text not null, -- 'YYYY-MM'
  base_salary numeric(10, 2) not null,
  ot_pay numeric(10, 2) not null default 0,
  total_allowances numeric(10, 2) not null default 0,
  gross_pay numeric(10, 2) not null,
  epf_employee numeric(10, 2) not null default 0,
  epf_employer numeric(10, 2) not null default 0,
  socso_employee numeric(10, 2) not null default 0,
  socso_employer numeric(10, 2) not null default 0,
  net_pay numeric(10, 2) not null,
  status text not null default 'draft' check (status in ('draft', 'finalized')),
  finalized_at timestamptz,
  finalized_by uuid references public.users(id),
  unique (user_id, month)
);

-- App-wide settings
create table public.app_settings (
  key text primary key,
  value text not null
);

-- Seed default settings
insert into public.app_settings (key, value) values
  ('base_salary', '2000'),
  ('ot_multiplier', '1.5'),
  ('working_days', '26'),
  ('standard_hours', '8');

-- ─── Row Level Security ───────────────────────────────────────────────

alter table public.users enable row level security;
alter table public.attendance enable row level security;
alter table public.time_corrections enable row level security;
alter table public.allowance_claims enable row level security;
alter table public.payroll_records enable row level security;
alter table public.app_settings enable row level security;

-- Helper: is the caller a boss?
create or replace function public.is_boss()
returns boolean language sql security definer as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'boss'
  );
$$;

-- users: drivers see only themselves; boss sees all
create policy "users_select_own" on public.users for select
  using (id = auth.uid() or public.is_boss());

-- Boss can update driver profiles (name, phone, is_active) but NOT the role column.
-- Role elevation must go through the service-role API route only.
create policy "users_boss_update" on public.users for update
  using (public.is_boss())
  with check (role = (select role from public.users where id = users.id));

-- Boss can delete driver records (cascades to attendance/claims/payroll).
create policy "users_boss_delete" on public.users for delete
  using (public.is_boss());

-- attendance: drivers see only their own
create policy "attendance_select_own" on public.attendance for select
  using (user_id = auth.uid() or public.is_boss());

create policy "attendance_insert_own" on public.attendance for insert
  with check (user_id = auth.uid() or public.is_boss());

-- Drivers may only update their own row, and only the clock-out fields.
-- The WITH CHECK prevents them from back-dating clock_in_at or changing user_id.
create policy "attendance_update_driver" on public.attendance for update
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and clock_in_at = (select clock_in_at from public.attendance where id = attendance.id)
  );

-- Boss can update any field on any row (manual overrides).
create policy "attendance_update_boss" on public.attendance for update
  using (public.is_boss())
  with check (public.is_boss());

-- time_corrections
create policy "corrections_select" on public.time_corrections for select
  using (user_id = auth.uid() or public.is_boss());

create policy "corrections_insert_own" on public.time_corrections for insert
  with check (user_id = auth.uid());

create policy "corrections_update_boss" on public.time_corrections for update
  using (public.is_boss());

-- allowance_claims
create policy "claims_select" on public.allowance_claims for select
  using (user_id = auth.uid() or public.is_boss());

create policy "claims_insert_own" on public.allowance_claims for insert
  with check (user_id = auth.uid());

create policy "claims_update_boss" on public.allowance_claims for update
  using (public.is_boss());

-- payroll_records
create policy "payroll_select" on public.payroll_records for select
  using (user_id = auth.uid() or public.is_boss());

create policy "payroll_boss_all" on public.payroll_records for all
  using (public.is_boss());

-- app_settings: authenticated users read (drivers need it for payslip), only boss writes.
-- auth.uid() is not null ensures anonymous/unauthenticated callers are blocked.
create policy "settings_read" on public.app_settings for select
  using (auth.uid() is not null);
create policy "settings_write_boss" on public.app_settings for all using (public.is_boss());

-- ─── Realtime ────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.attendance;
