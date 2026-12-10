-- ============================================================================
-- PENNYWISE — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================================
-- Run this script in your Supabase SQL Editor.
-- Note: Never expose Supabase service_role keys in frontend code.
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  monthly_income numeric(12, 2) not null default 0 check (monthly_income >= 0),
  monthly_budget numeric(12, 2) not null default 0 check (monthly_budget >= 0),
  savings_goal numeric(12, 2) not null default 0 check (savings_goal >= 0),
  financial_goal text not null default 'Control unnecessary spending',
  currency text not null default 'INR',
  onboarding_completed boolean not null default false,
  alert_budget_warning_pct integer not null default 80 check (alert_budget_warning_pct between 10 and 100),
  alert_large_tx_threshold numeric(12, 2) not null default 5000 check (alert_large_tx_threshold >= 0),
  alert_category_spike_pct integer not null default 30 check (alert_category_spike_pct between 5 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text not null default 'tag',
  color text not null default '#14b8a6',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ----------------------------------------------------------------------------
-- 3. TRANSACTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant text not null,
  description text not null default '',
  amount numeric(12, 2) not null check (amount > 0),
  transaction_type text not null check (transaction_type in ('debit', 'credit')),
  category_id uuid references public.categories(id) on delete set null,
  payment_method text not null default 'UPI',
  transaction_date date not null default current_date,
  reference_id text,
  account_ref text,
  source_type text not null default 'manual' check (source_type in ('sms', 'csv', 'pdf', 'manual', 'demo')),
  confidence_score numeric(4, 3) not null default 1.0 check (confidence_score between 0 and 1),
  categorization_method text not null default 'manual' check (
    categorization_method in ('merchant', 'keyword', 'description', 'user_rule', 'manual', 'ai_fallback')
  ),
  is_reviewed boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. BUDGETS
-- ----------------------------------------------------------------------------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  amount numeric(12, 2) not null check (amount >= 0),
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  created_at timestamptz not null default now(),
  unique (user_id, category_id, month)
);

-- ----------------------------------------------------------------------------
-- 5. ALERTS
-- ----------------------------------------------------------------------------
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  alert_type text not null check (
    alert_type in (
      'budget_warning',
      'budget_exceeded',
      'category_spike',
      'large_transaction',
      'repeated_merchant',
      'recurring_detected',
      'pace_warning'
    )
  ),
  severity text not null default 'warning' check (severity in ('info', 'warning', 'critical')),
  is_read boolean not null default false,
  dedup_key text,
  created_at timestamptz not null default now(),
  unique (user_id, dedup_key)
);

-- ----------------------------------------------------------------------------
-- 6. MERCHANT RULES (User corrections & custom mappings)
-- ----------------------------------------------------------------------------
create table if not exists public.merchant_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant_pattern text not null,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, merchant_pattern)
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_categories_user_id on public.categories(user_id);
create index if not exists idx_transactions_user_date on public.transactions(user_id, transaction_date desc);
create index if not exists idx_transactions_user_category on public.transactions(user_id, category_id);
create index if not exists idx_transactions_user_ref on public.transactions(user_id, reference_id) where reference_id is not null;
create index if not exists idx_budgets_user_month on public.budgets(user_id, month);
create index if not exists idx_alerts_user_read on public.alerts(user_id, is_read, created_at desc);
create index if not exists idx_merchant_rules_user on public.merchant_rules(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.alerts enable row level security;
alter table public.merchant_rules enable row level security;

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Categories policies
create policy "Users can view own categories"
  on public.categories for select
  using (auth.uid() = user_id);

create policy "Users can insert own categories"
  on public.categories for insert
  with check (auth.uid() = user_id);

create policy "Users can update own categories"
  on public.categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own categories"
  on public.categories for delete
  using (auth.uid() = user_id);

-- Transactions policies
create policy "Users can view own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

create policy "Users can insert own transactions"
  on public.transactions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own transactions"
  on public.transactions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own transactions"
  on public.transactions for delete
  using (auth.uid() = user_id);

-- Budgets policies
create policy "Users can view own budgets"
  on public.budgets for select
  using (auth.uid() = user_id);

create policy "Users can insert own budgets"
  on public.budgets for insert
  with check (auth.uid() = user_id);

create policy "Users can update own budgets"
  on public.budgets for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own budgets"
  on public.budgets for delete
  using (auth.uid() = user_id);

-- Alerts policies
create policy "Users can view own alerts"
  on public.alerts for select
  using (auth.uid() = user_id);

create policy "Users can insert own alerts"
  on public.alerts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own alerts"
  on public.alerts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own alerts"
  on public.alerts for delete
  using (auth.uid() = user_id);

-- Merchant rules policies
create policy "Users can view own merchant rules"
  on public.merchant_rules for select
  using (auth.uid() = user_id);

create policy "Users can insert own merchant rules"
  on public.merchant_rules for insert
  with check (auth.uid() = user_id);

create policy "Users can update own merchant rules"
  on public.merchant_rules for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own merchant rules"
  on public.merchant_rules for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- TRIGGERS: Auto-update updated_at & seed default categories on user signup
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, icon, color, is_default)
  values
    (new.id, 'Food & Dining', 'utensils', '#f97316', true),
    (new.id, 'Groceries', 'shopping-basket', '#22c55e', true),
    (new.id, 'Transportation', 'car', '#3b82f6', true),
    (new.id, 'Shopping', 'shopping-bag', '#ec4899', true),
    (new.id, 'Entertainment', 'film', '#a855f7', true),
    (new.id, 'Bills & Utilities', 'zap', '#eab308', true),
    (new.id, 'Education', 'graduation-cap', '#06b6d4', true),
    (new.id, 'Healthcare', 'heart-pulse', '#ef4444', true),
    (new.id, 'Rent & Housing', 'home', '#6366f1', true),
    (new.id, 'Travel', 'plane', '#0ea5e9', true),
    (new.id, 'Subscriptions', 'repeat', '#8b5cf6', true),
    (new.id, 'Personal Care', 'sparkles', '#f43f5e', true),
    (new.id, 'Investments', 'trending-up', '#10b981', true),
    (new.id, 'Transfers', 'arrow-left-right', '#64748b', true),
    (new.id, 'Income', 'wallet', '#14b8a6', true),
    (new.id, 'Other', 'circle-ellipsis', '#94a3b8', true)
  on conflict (user_id, name) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

