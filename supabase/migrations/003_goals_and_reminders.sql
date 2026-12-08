-- =====================================================================
-- Savings goals & bill reminders (run in Supabase -> SQL Editor)
-- =====================================================================

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text not null default '🎯',
  target_amount numeric(14,2) not null check (target_amount > 0),
  saved_amount numeric(14,2) not null default 0 check (saved_amount >= 0),
  target_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.bill_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(14,2) not null check (amount > 0),
  due_date date not null,
  repeat_monthly boolean not null default false,
  paid boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.savings_goals  enable row level security;
alter table public.bill_reminders enable row level security;

drop policy if exists "own rows" on public.savings_goals;
create policy "own rows" on public.savings_goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own rows" on public.bill_reminders;
create policy "own rows" on public.bill_reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

