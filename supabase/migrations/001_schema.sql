-- =====================================================================
-- Expense Tracker schema  (run in Supabase -> SQL Editor -> New query)
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  currency text not null default 'INR',
  created_at timestamptz not null default now()
);

-- ---------- Accounts / wallets ----------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null default 'cash' check (kind in ('cash','bank','upi','card','other')),
  opening_balance numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Categories ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text not null default '📦',
  color text not null default '#64748b',
  type text not null default 'expense' check (type in ('expense','income')),
  created_at timestamptz not null default now()
);

-- ---------- Transactions ----------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('expense','income')),
  amount numeric(14,2) not null check (amount > 0),
  txn_date date not null default current_date,
  note text,
  payment_mode text,
  tags text[] not null default '{}',
  recurring_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transactions_user_date_idx on public.transactions(user_id, txn_date desc);

-- ---------- Budgets (monthly per category) ----------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  limit_amount numeric(14,2) not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, category_id)
);

-- ---------- Recurring transactions ----------
create table if not exists public.recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  type text not null default 'expense' check (type in ('expense','income')),
  amount numeric(14,2) not null check (amount > 0),
  note text,
  frequency text not null check (frequency in ('daily','weekly','monthly','yearly')),
  next_run date not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Google Sheet settings (visible to the user) ----------
create table if not exists public.sheet_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  spreadsheet_id text,
  spreadsheet_url text,
  sync_mode text not null default 'off' check (sync_mode in ('off','daily','monthly')),
  last_synced_at timestamptz,
  last_error text
);

-- ---------- Google refresh tokens (server-only, NO RLS policies) ----------
create table if not exists public.google_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- Row Level Security: every user only sees their own rows
-- =====================================================================
alter table public.profiles       enable row level security;
alter table public.accounts       enable row level security;
alter table public.categories     enable row level security;
alter table public.transactions   enable row level security;
alter table public.budgets        enable row level security;
alter table public.recurring      enable row level security;
alter table public.sheet_settings enable row level security;
alter table public.google_tokens  enable row level security; -- no policies => only service role

do $$
declare t text;
begin
  foreach t in array array['accounts','categories','transactions','budgets','recurring','sheet_settings'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

-- =====================================================================
-- New-user bootstrap: profile + default categories + wallets
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email)
  on conflict do nothing;

  insert into public.categories (user_id, name, icon, color, type) values
    (new.id, 'Food & Dining', '🍔', '#f97316', 'expense'),
    (new.id, 'Groceries',     '🛒', '#84cc16', 'expense'),
    (new.id, 'Transport',     '🚕', '#0ea5e9', 'expense'),
    (new.id, 'Shopping',      '🛍️', '#ec4899', 'expense'),
    (new.id, 'Bills & Utilities', '💡', '#eab308', 'expense'),
    (new.id, 'Rent',          '🏠', '#8b5cf6', 'expense'),
    (new.id, 'Health',        '💊', '#ef4444', 'expense'),
    (new.id, 'Entertainment', '🎬', '#14b8a6', 'expense'),
    (new.id, 'Education',     '📚', '#6366f1', 'expense'),
    (new.id, 'Travel',        '✈️', '#06b6d4', 'expense'),
    (new.id, 'Other',         '📦', '#64748b', 'expense'),
    (new.id, 'Salary',        '💼', '#10b981', 'income'),
    (new.id, 'Business',      '📈', '#22c55e', 'income'),
    (new.id, 'Other Income',  '💰', '#16a34a', 'income');

  insert into public.accounts (user_id, name, kind) values
    (new.id, 'Cash', 'cash'),
    (new.id, 'Bank', 'bank'),
    (new.id, 'UPI',  'upi');

  insert into public.sheet_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

