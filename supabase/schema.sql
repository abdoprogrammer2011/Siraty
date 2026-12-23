-- ============================================================
-- Siraty (سيرتي) — Complete Supabase Database Schema (v2)
-- Includes:
--   - Roles: user | admin
--   - Lifetime Pro & Single-Use Account-Bound Referral Links
--   - Link / Page Banning (is_banned, ban_reason, banned_at)
--   - Full Design Customization (design_config JSONB)
--   - Analytics RPCs & RLS Security Policies
-- Run inside: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1. Account Profiles (extends auth.users)
-- ------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_lifetime boolean not null default false,
  pro_expires_at timestamptz,
  referred_by_code text,
  preferred_locale text not null default 'ar' check (preferred_locale in ('ar', 'en')),
  ai_parses_used integer not null default 0,
  is_verified boolean not null default false,
  email_verified_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migrations for existing v1 databases
alter table public.accounts add column if not exists role text not null default 'user';
alter table public.accounts add column if not exists pro_lifetime boolean not null default false;
alter table public.accounts add column if not exists referred_by_code text;
alter table public.accounts add column if not exists is_verified boolean not null default false;
alter table public.accounts add column if not exists email_verified_at timestamptz;
alter table public.accounts add column if not exists deleted_at timestamptz;

-- Helper: check if current authenticated user is an admin
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.accounts
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Automatically create an account row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.accounts (id, email, full_name, is_verified, email_verified_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email_confirmed_at is not null, false),
    new.email_confirmed_at
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_account_email_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.accounts
  set is_verified = (new.email_confirmed_at is not null),
      email_verified_at = new.email_confirmed_at,
      updated_at = now()
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_verified on auth.users;
create trigger on_auth_user_email_verified
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is distinct from new.email_confirmed_at)
  execute function public.sync_account_email_verification();

update public.accounts a
set is_verified = (u.email_confirmed_at is not null),
    email_verified_at = u.email_confirmed_at,
    updated_at = now()
from auth.users u
where u.id = a.id
  and (
    a.is_verified is distinct from (u.email_confirmed_at is not null)
    or a.email_verified_at is distinct from u.email_confirmed_at
  );

-- ------------------------------------------------------------
-- 2. Siraty Pages (Bio Link / CV / Portfolio / Hybrid)
-- ------------------------------------------------------------
create table if not exists public.siraty_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null unique,
  mode text not null default 'both' check (mode in ('bio', 'cv', 'both')),
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  is_published boolean not null default true,
  hide_watermark boolean not null default false,
  noindex boolean not null default false,

  -- Admin moderation / Ban
  is_banned boolean not null default false,
  ban_reason text,
  banned_at timestamptz,

  -- Identity
  display_name text not null,
  headline text not null default '',
  bio text not null default '',
  location text not null default '',
  avatar_url text not null default '',
  cover_url text not null default '',
  availability text not null default '',
  maintenance boolean not null default false,
  maintenance_message text not null default '',
  nfc_destination text not null default 'bio' check (nfc_destination in ('bio','cv','whatsapp','office')),
  nfc_destination_url text not null default '',
  translations jsonb not null default '{}'::jsonb,

  -- Direct Contact & Egyptian Payment Shortcuts
  email text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  website text not null default '',
  instapay text not null default '',
  vodafone_cash text not null default '',

  -- Structured Content (JSONB)
  links jsonb not null default '[]'::jsonb,
  experiences jsonb not null default '[]'::jsonb,
  education jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  languages jsonb not null default '[]'::jsonb,
  projects jsonb not null default '[]'::jsonb,
  certifications jsonb not null default '[]'::jsonb,

  -- Theme & Advanced Design Customization
  theme_id text not null default 'nile-emerald',
  accent_color text,
  font_family text not null default 'cairo',
  button_style text not null default 'rounded' check (button_style in ('rounded', 'pill', 'sharp', 'brutal')),
  card_style text not null default 'solid' check (card_style in ('solid', 'outline', 'soft', 'glass')),
  design_config jsonb not null default '{}'::jsonb,

  -- Cached Counters
  views_count bigint not null default 0,
  clicks_count bigint not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint username_format check (username ~ '^[a-z0-9][a-z0-9_-]{2,31}$')
);

-- Safe migrations for existing v1 databases
alter table public.siraty_pages add column if not exists is_banned boolean not null default false;
alter table public.siraty_pages add column if not exists ban_reason text;
alter table public.siraty_pages add column if not exists banned_at timestamptz;
alter table public.siraty_pages add column if not exists design_config jsonb not null default '{}'::jsonb;
alter table public.siraty_pages add column if not exists noindex boolean not null default false;
alter table public.siraty_pages add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.siraty_pages add column if not exists maintenance boolean not null default false;
alter table public.siraty_pages add column if not exists maintenance_message text not null default '';
alter table public.siraty_pages add column if not exists nfc_destination text not null default 'bio';
alter table public.siraty_pages add column if not exists nfc_destination_url text not null default '';

create index if not exists idx_siraty_pages_user_id on public.siraty_pages (user_id);
create index if not exists idx_siraty_pages_username on public.siraty_pages (username);
create index if not exists idx_siraty_pages_published on public.siraty_pages (is_published);
create index if not exists idx_siraty_pages_banned on public.siraty_pages (is_banned);

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_accounts_updated_at on public.accounts;
create trigger trg_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

drop trigger if exists trg_siraty_pages_updated_at on public.siraty_pages;
create trigger trg_siraty_pages_updated_at
  before update on public.siraty_pages
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 3. Admin Referral Codes (Single-Use, Account-Bound, Lifetime Pro)
-- ------------------------------------------------------------
create table if not exists public.referral_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_by_admin_id uuid references auth.users (id) on delete set null,
  -- Bind strictly to a single account ID (or email resolved on redemption)
  bound_user_id uuid references auth.users (id) on delete cascade,
  bound_email text,
  grant_plan text not null default 'pro' check (grant_plan in ('pro')),
  is_lifetime boolean not null default true,
  is_used boolean not null default false,
  used_by_user_id uuid references auth.users (id) on delete set null,
  used_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_referral_codes_code on public.referral_codes (code);
create index if not exists idx_referral_codes_bound_user on public.referral_codes (bound_user_id);

-- Atomic single-use, account-bound referral redemption RPC
create or replace function public.redeem_referral_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_ref public.referral_codes%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select email into v_email from public.accounts where id = v_uid;

  -- Lock row to prevent double-redemption race conditions
  select * into v_ref
  from public.referral_codes
  where upper(code) = upper(trim(p_code))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'CODE_NOT_FOUND');
  end if;

  if v_ref.is_used then
    return jsonb_build_object('ok', false, 'error', 'CODE_ALREADY_USED');
  end if;

  -- Enforce strict account ID binding if specified
  if v_ref.bound_user_id is not null and v_ref.bound_user_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', 'CODE_BOUND_TO_OTHER_ACCOUNT');
  end if;

  -- Enforce strict email binding if specified
  if v_ref.bound_email is not null and trim(v_ref.bound_email) <> '' and lower(trim(v_ref.bound_email)) <> lower(coalesce(v_email, '')) then
    return jsonb_build_object('ok', false, 'error', 'CODE_BOUND_TO_OTHER_ACCOUNT');
  end if;

  -- Mark code permanently used and lock it to this exact user ID
  update public.referral_codes
  set
    is_used = true,
    used_by_user_id = v_uid,
    bound_user_id = coalesce(bound_user_id, v_uid),
    used_at = now()
  where id = v_ref.id;

  -- Grant Lifetime Pro on the user's account
  update public.accounts
  set
    plan = 'pro',
    pro_lifetime = true,
    pro_expires_at = null,
    referred_by_code = v_ref.code,
    updated_at = now()
  where id = v_uid;

  return jsonb_build_object('ok', true, 'plan', 'pro', 'lifetime', true, 'code', v_ref.code);
end;
$$;

grant execute on function public.redeem_referral_code(text) to authenticated;

-- ------------------------------------------------------------
-- 4. Analytics Events
-- ------------------------------------------------------------
create table if not exists public.page_events (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.siraty_pages (id) on delete cascade,
  event_type text not null check (event_type in ('view', 'click', 'whatsapp', 'vcard', 'qr_download', 'card_download')),
  target_id text,
  referrer text,
  created_at timestamptz not null default now()
);

create index if not exists idx_page_events_page_id_created on public.page_events (page_id, created_at desc);

-- ------------------------------------------------------------
-- 5. Upgrade Requests (InstaPay / Vodafone Cash)
-- ------------------------------------------------------------
create table if not exists public.upgrade_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_cycle text not null check (plan_cycle in ('monthly', 'annual')),
  payment_method text not null check (payment_method in ('instapay', 'vodafone_cash', 'card')),
  reference_number text not null,
  amount_egp integer not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  notes text,
  receipt_path text,
  idempotency_key text,
  created_at timestamptz not null default now()
);

create index if not exists idx_upgrade_requests_user_id on public.upgrade_requests (user_id);
alter table public.upgrade_requests add column if not exists receipt_path text;
alter table public.upgrade_requests add column if not exists idempotency_key text;
create unique index if not exists uq_upgrade_requests_user_idempotency
  on public.upgrade_requests (user_id, idempotency_key)
  where idempotency_key is not null;

create or replace function public.cleanup_orphan_receipts()
returns integer
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_removed integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  delete from storage.objects o
  where o.bucket_id = 'receipts'
    and not exists (
      select 1
      from public.upgrade_requests r
      where r.receipt_path = o.name
    );
  get diagnostics v_removed = row_count;
  return v_removed;
end;
$$;
revoke all on function public.cleanup_orphan_receipts() from public, anon, authenticated;
grant execute on function public.cleanup_orphan_receipts() to service_role;

create or replace function public.delete_rejected_receipt()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
begin
  if new.status = 'rejected' and coalesce(old.status, '') <> 'rejected' and new.receipt_path is not null then
    delete from storage.objects
    where bucket_id = 'receipts' and name = new.receipt_path;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_delete_rejected_receipt on public.upgrade_requests;
create trigger trg_delete_rejected_receipt
  after update of status on public.upgrade_requests
  for each row execute function public.delete_rejected_receipt();

-- ------------------------------------------------------------
-- 6. Public RPCs
-- ------------------------------------------------------------
create or replace function public.record_page_event(
  p_page_id uuid,
  p_event_type text,
  p_target_id text default null,
  p_referrer text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_event_type not in ('view', 'click', 'whatsapp', 'vcard', 'qr_download', 'card_download') then
    return;
  end if;

  if not exists (
    select 1 from public.siraty_pages
    where id = p_page_id and is_banned = false and (is_published = true or user_id = auth.uid())
  ) then
    return;
  end if;

  insert into public.page_events (page_id, event_type, target_id, referrer)
  values (p_page_id, p_event_type, left(p_target_id, 120), left(p_referrer, 240));

  if p_event_type = 'view' then
    update public.siraty_pages set views_count = views_count + 1 where id = p_page_id;
  elsif p_event_type in ('click', 'whatsapp') then
    update public.siraty_pages set clicks_count = clicks_count + 1 where id = p_page_id;
  end if;
end;
$$;

grant execute on function public.record_page_event(uuid, text, text, text) to anon, authenticated;

create or replace function public.is_username_available(p_username text, p_exclude_page_id uuid default null)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.siraty_pages
    where username = lower(trim(p_username))
      and (p_exclude_page_id is null or id <> p_exclude_page_id)
  );
$$;

grant execute on function public.is_username_available(text, uuid) to anon, authenticated;

-- ------------------------------------------------------------
-- 7. Protect Sensitive Columns on accounts (non-admins cannot change role/plan)
-- ------------------------------------------------------------
create or replace function public.protect_account_plan()
returns trigger
language plpgsql
as $$
begin
  if current_user <> 'postgres' and current_user <> 'service_role' and not public.is_admin() then
    new.plan = old.plan;
    new.role = old.role;
    new.pro_lifetime = old.pro_lifetime;
    new.pro_expires_at = old.pro_expires_at;
    new.referred_by_code = old.referred_by_code;
    new.email = old.email;
    new.ai_parses_used = old.ai_parses_used;
    new.is_verified = old.is_verified;
    new.email_verified_at = old.email_verified_at;
    new.deleted_at = old.deleted_at;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_account_plan on public.accounts;
create trigger trg_protect_account_plan
  before update on public.accounts
  for each row execute function public.protect_account_plan();

-- Protect ban columns on siraty_pages (owners cannot unban themselves)
create or replace function public.protect_page_ban()
returns trigger
language plpgsql
as $$
begin
  if current_user <> 'postgres' and current_user <> 'service_role' and not public.is_admin() then
    new.is_banned = old.is_banned;
    new.ban_reason = old.ban_reason;
    new.banned_at = old.banned_at;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_page_ban on public.siraty_pages;
create trigger trg_protect_page_ban
  before update on public.siraty_pages
  for each row execute function public.protect_page_ban();

-- ------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- ------------------------------------------------------------
alter table public.accounts enable row level security;
alter table public.siraty_pages enable row level security;
alter table public.referral_codes enable row level security;
alter table public.page_events enable row level security;
alter table public.upgrade_requests enable row level security;

-- accounts
drop policy if exists "Users read own account" on public.accounts;
create policy "Users read own account"
  on public.accounts for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own account" on public.accounts;
create policy "Users update own account"
  on public.accounts for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- siraty_pages
drop policy if exists "Public can read published pages" on public.siraty_pages;
create policy "Public can read published pages"
  on public.siraty_pages for select
  using ((is_published = true and is_banned = false) or auth.uid() = user_id or public.is_admin());

drop policy if exists "Users insert own pages" on public.siraty_pages;
create policy "Users insert own pages"
  on public.siraty_pages for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own pages" on public.siraty_pages;
create policy "Users update own pages"
  on public.siraty_pages for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users delete own pages" on public.siraty_pages;
create policy "Users delete own pages"
  on public.siraty_pages for delete
  using (auth.uid() = user_id or public.is_admin());

-- referral_codes (Admin full control; users redeem strictly via RPC)
drop policy if exists "Admins manage referral codes" on public.referral_codes;
create policy "Admins manage referral codes"
  on public.referral_codes for all
  using (public.is_admin())
  with check (public.is_admin());

-- page_events
drop policy if exists "Owners read own page events" on public.page_events;
create policy "Owners read own page events"
  on public.page_events for select
  using (
    public.is_admin() or exists (
      select 1 from public.siraty_pages p
      where p.id = page_events.page_id and p.user_id = auth.uid()
    )
  );

-- upgrade_requests
drop policy if exists "Users read own upgrade requests" on public.upgrade_requests;
create policy "Users read own upgrade requests"
  on public.upgrade_requests for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users create own upgrade requests" on public.upgrade_requests;
create policy "Users create own upgrade requests"
  on public.upgrade_requests for insert
  with check (auth.uid() = user_id);

create or replace function public.prepare_upgrade_request()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.status = 'pending';
  new.notes = null;
  new.amount_egp = case new.plan_cycle when 'monthly' then 79 when 'annual' then 699 end;
  return new;
end;
$$;

drop trigger if exists trg_prepare_upgrade_request on public.upgrade_requests;
create trigger trg_prepare_upgrade_request
  before insert on public.upgrade_requests
  for each row execute function public.prepare_upgrade_request();

drop policy if exists "Admins update upgrade requests" on public.upgrade_requests;
create policy "Admins update upgrade requests"
  on public.upgrade_requests for update
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------
-- 9. Storage Bucket
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('siraty-assets', 'siraty-assets', true, 5242880, array['image/jpeg'])
on conflict (id) do update
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg'];

drop policy if exists "Public read siraty assets" on storage.objects;
create policy "Public read siraty assets"
  on storage.objects for select
  using (bucket_id = 'siraty-assets');

drop policy if exists "Authenticated upload own folder" on storage.objects;
create policy "Authenticated upload own folder"
  on storage.objects for insert
  with check (
    bucket_id = 'siraty-assets'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own assets" on storage.objects;
create policy "Users update own assets"
  on storage.objects for update
  using (
    bucket_id = 'siraty-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own assets" on storage.objects;
create policy "Users delete own assets"
  on storage.objects for delete
  using (
    bucket_id = 'siraty-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own receipts" on storage.objects;
create policy "Users upload own receipts"
  on storage.objects for insert
  with check (
    bucket_id = 'receipts'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owner or admin read receipts" on storage.objects;
create policy "Owner or admin read receipts"
  on storage.objects for select
  using (
    bucket_id = 'receipts'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
    )
  );

-- ------------------------------------------------------------
-- 10. AI parsing quota and abuse protection
-- ------------------------------------------------------------
create table if not exists public.ai_parse_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.accounts (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_parse_events_user_created
  on public.ai_parse_events (user_id, created_at desc);

alter table public.ai_parse_events enable row level security;

create or replace function public.consume_ai_parse(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_is_pro boolean;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  select * into v_account
  from public.accounts
  where id = p_user_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'ACCOUNT_NOT_FOUND');
  end if;

  delete from public.ai_parse_events
  where user_id = p_user_id and created_at < now() - interval '1 hour';

  if (select count(*) from public.ai_parse_events
      where user_id = p_user_id and created_at > now() - interval '1 minute') >= 5
    or (select count(*) from public.ai_parse_events
        where user_id = p_user_id and created_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok', false, 'code', 'RATE_LIMITED');
  end if;

  v_is_pro := v_account.plan = 'pro'
    and (v_account.pro_lifetime or v_account.pro_expires_at is null or v_account.pro_expires_at > now());

  if not v_is_pro and v_account.ai_parses_used >= 1 then
    return jsonb_build_object('ok', false, 'code', 'FREE_QUOTA_EXCEEDED');
  end if;

  update public.accounts
  set ai_parses_used = ai_parses_used + 1
  where id = p_user_id;

  insert into public.ai_parse_events (user_id) values (p_user_id);

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.consume_ai_parse(uuid) from public, anon, authenticated;
grant execute on function public.consume_ai_parse(uuid) to service_role;

create table if not exists public.ai_parse_requests (
  user_id uuid not null references public.accounts (id) on delete cascade,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, idempotency_key)
);
alter table public.ai_parse_requests enable row level security;

create table if not exists public.wallet_pass_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.accounts(id) on delete cascade,
  page_id uuid not null references public.siraty_pages(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists idx_wallet_pass_requests_cooldown on public.wallet_pass_requests(user_id, created_at desc);
alter table public.wallet_pass_requests enable row level security;

drop function if exists public.consume_ai_parse(uuid);
drop function if exists public.consume_ai_parse(uuid, text);
create function public.consume_ai_parse(p_user_id uuid, p_idempotency_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_is_pro boolean;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{16,100}$' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_IDEMPOTENCY_KEY');
  end if;

  select * into v_account from public.accounts where id = p_user_id for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'ACCOUNT_NOT_FOUND'); end if;

  delete from public.ai_parse_events where user_id = p_user_id and created_at < now() - interval '1 hour';
  delete from public.ai_parse_requests where user_id = p_user_id and created_at < now() - interval '1 day';

  if exists (
    select 1 from public.ai_parse_requests
    where user_id = p_user_id and idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_REQUEST');
  end if;

  if exists (
    select 1 from public.ai_parse_events
    where user_id = p_user_id and created_at > now() - interval '10 seconds'
  ) then
    return jsonb_build_object('ok', false, 'code', 'COOLDOWN');
  end if;

  if (select count(*) from public.ai_parse_events where user_id = p_user_id and created_at > now() - interval '1 minute') >= 5
    or (select count(*) from public.ai_parse_events where user_id = p_user_id and created_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok', false, 'code', 'RATE_LIMITED');
  end if;

  v_is_pro := v_account.plan = 'pro'
    and (v_account.pro_lifetime or v_account.pro_expires_at is null or v_account.pro_expires_at > now());
  if not v_is_pro and v_account.ai_parses_used >= 1 then
    return jsonb_build_object('ok', false, 'code', 'FREE_QUOTA_EXCEEDED');
  end if;

  update public.accounts set ai_parses_used = ai_parses_used + 1 where id = p_user_id;
  insert into public.ai_parse_events (user_id) values (p_user_id);
  insert into public.ai_parse_requests (user_id, idempotency_key) values (p_user_id, p_idempotency_key);
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.consume_ai_parse(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_ai_parse(uuid, text) to service_role;

-- ------------------------------------------------------------
-- Security hardening: entitlements, audit log, leads, reports
-- ------------------------------------------------------------
alter table public.accounts
  add column if not exists is_verified boolean not null default false,
  add column if not exists email_verified_at timestamptz,
  add column if not exists deleted_at timestamptz;

alter table public.siraty_pages
  add column if not exists og_image_url text;

create table if not exists public.security_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.siraty_pages (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  message text not null,
  honeypot text,
  consent boolean not null default false,
  idempotency_key text,
  status text not null default 'new' check (status in ('new', 'contacted', 'archived')),
  created_at timestamptz not null default now(),
  constraint lead_identity_not_empty check (length(trim(coalesce(name, ''))) between 1 and 120),
  constraint lead_message_bounded check (length(message) between 1 and 5000),
  unique (page_id, idempotency_key)
);
alter table public.leads add column if not exists status text not null default 'new';
alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check check (status in ('new', 'contacted', 'archived'));

create table if not exists public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.siraty_pages (id) on delete cascade,
  reporter_email text,
  reason text not null,
  details text,
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.profile_backups (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.siraty_pages (id) on delete cascade,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_leads_page_created on public.leads (page_id, created_at desc);
create index if not exists idx_reports_status_created on public.abuse_reports (status, created_at desc);
create index if not exists idx_audit_created on public.security_audit_log (created_at desc);

alter table public.security_audit_log enable row level security;
alter table public.leads enable row level security;
alter table public.abuse_reports enable row level security;
alter table public.profile_backups enable row level security;

drop policy if exists "Admins read security audit" on public.security_audit_log;
create policy "Admins read security audit"
  on public.security_audit_log for select
  using (public.is_admin());

drop policy if exists "Owner reads page leads" on public.leads;
create policy "Owner reads page leads"
  on public.leads for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.siraty_pages p
      where p.id = leads.page_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Public inserts consented leads" on public.leads;
create policy "Public inserts consented leads"
  on public.leads for insert
  with check (consent = true and honeypot = '' and status = 'new' and length(trim(message)) between 1 and 5000);

drop policy if exists "Owner deletes page leads" on public.leads;
create policy "Owner deletes page leads"
  on public.leads for delete
  using (
    public.is_admin()
    or exists (
      select 1 from public.siraty_pages p
      where p.id = leads.page_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Owner updates page lead status" on public.leads;
create policy "Owner updates page lead status"
  on public.leads for update
  using (
    exists (
      select 1 from public.siraty_pages p
      where p.id = leads.page_id and p.user_id = auth.uid()
    )
  )
  with check (
    status in ('new', 'contacted', 'archived')
    and exists (
      select 1 from public.siraty_pages p
      where p.id = leads.page_id and p.user_id = auth.uid()
    )
  );

create or replace function public.protect_lead_content()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.is_admin() then return new; end if;
  if new.page_id is distinct from old.page_id
     or new.name is distinct from old.name
     or new.email is distinct from old.email
     or new.phone is distinct from old.phone
     or new.message is distinct from old.message
     or new.honeypot is distinct from old.honeypot
     or new.consent is distinct from old.consent
     or new.idempotency_key is distinct from old.idempotency_key
     or new.created_at is distinct from old.created_at then
    raise exception 'LEAD_CONTENT_IMMUTABLE';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_lead_content on public.leads;
create trigger trg_protect_lead_content
  before update on public.leads
  for each row execute function public.protect_lead_content();

drop policy if exists "Admins manage abuse reports" on public.abuse_reports;
create policy "Admins manage abuse reports"
  on public.abuse_reports for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Public inserts abuse reports" on public.abuse_reports;
create policy "Public inserts abuse reports"
  on public.abuse_reports for insert
  with check (length(trim(reason)) between 1 and 160);

drop policy if exists "Owner reads own backups" on public.profile_backups;
create policy "Owner reads own backups"
  on public.profile_backups for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.siraty_pages p
      where p.id = profile_backups.page_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Owner inserts own backups" on public.profile_backups;
create policy "Owner inserts own backups"
  on public.profile_backups for insert
  with check (
    exists (
      select 1 from public.siraty_pages p
      where p.id = profile_backups.page_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "Owner deletes own backups" on public.profile_backups;
create policy "Owner deletes own backups"
  on public.profile_backups for delete
  using (
    public.is_admin()
    or exists (
      select 1 from public.siraty_pages p
      where p.id = profile_backups.page_id and p.user_id = auth.uid()
    )
  );

create or replace function public.is_current_user_email_verified()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(
    (select u.email_confirmed_at is not null
     from auth.users u
     where u.id = auth.uid()),
    false
  );
$$;

create or replace function public.is_current_user_email_verified()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(
    (select u.email_confirmed_at is not null
     from auth.users u
     where u.id = auth.uid()),
    false
  );
$$;

create or replace function public.protect_sensitive_page_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth, auth
as $$
declare
  v_account public.accounts%rowtype;
begin
  if public.is_admin() then
    return new;
  end if;
  select * into v_account from public.accounts where id = auth.uid();
  if new.hide_watermark and coalesce(v_account.plan, 'free') <> 'pro' then
    raise exception 'WATERMARK_ENTITLEMENT_REQUIRED';
  end if;
  if new.is_published
     and not coalesce(old.is_published, false)
     and not public.is_current_user_email_verified() then
    raise exception 'EMAIL_VERIFICATION_REQUIRED';
  end if;
  new.views_count = old.views_count;
  new.clicks_count = old.clicks_count;
  new.is_banned = old.is_banned;
  new.ban_reason = old.ban_reason;
  new.banned_at = old.banned_at;
  return new;
end;
$$;

drop trigger if exists trg_protect_sensitive_page_fields on public.siraty_pages;
create trigger trg_protect_sensitive_page_fields
  before update on public.siraty_pages
  for each row execute function public.protect_sensitive_page_fields();

create or replace function public.audit_page_sensitive_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_banned is distinct from old.is_banned
     or new.is_published is distinct from old.is_published then
    insert into public.security_audit_log (actor_id, action, target_type, target_id, metadata)
    values (
      auth.uid(),
      case when new.is_banned then 'page.banned' else 'page.published_state_changed' end,
      'siraty_page',
      new.id::text,
      jsonb_build_object('is_banned', new.is_banned, 'is_published', new.is_published)
    );
  end if;
  return new;
end;
$$;

create or replace function public.audit_account_sensitive_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     or new.plan is distinct from old.plan
     or new.email is distinct from old.email then
    insert into public.security_audit_log (actor_id, action, target_type, target_id, metadata)
    values (
      auth.uid(),
      'account.sensitive_changed',
      'account',
      new.id::text,
      jsonb_build_object('role', new.role, 'plan', new.plan)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_page_changes on public.siraty_pages;
create trigger trg_audit_page_changes
  after update on public.siraty_pages
  for each row execute function public.audit_page_sensitive_changes();

drop trigger if exists trg_audit_account_changes on public.accounts;
create trigger trg_audit_account_changes
  after update on public.accounts
  for each row execute function public.audit_account_sensitive_changes();

create or replace function public.approve_upgrade_request(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.upgrade_requests%rowtype;
  v_expires timestamptz;
begin
  if not public.is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  select * into v_request
  from public.upgrade_requests
  where id = p_request_id
  for update;

  if not found or v_request.status <> 'pending' then
    return jsonb_build_object('ok', false, 'code', 'REQUEST_NOT_PENDING');
  end if;

  v_expires := case
    when v_request.plan_cycle = 'annual' then now() + interval '365 days'
    else now() + interval '30 days'
  end;

  update public.upgrade_requests
  set status = 'approved',
      notes = coalesce(notes, 'Approved by admin')
  where id = p_request_id;

  update public.accounts
  set plan = 'pro',
      pro_lifetime = false,
      pro_expires_at = v_expires,
      updated_at = now()
  where id = v_request.user_id;

  insert into public.security_audit_log (actor_id, action, target_type, target_id, metadata)
  values (auth.uid(), 'upgrade.approved', 'upgrade_request', p_request_id::text,
          jsonb_build_object('plan_cycle', v_request.plan_cycle, 'amount_egp', v_request.amount_egp));

  return jsonb_build_object('ok', true, 'expires_at', v_expires);
end;
$$;

revoke all on function public.approve_upgrade_request(uuid) from public, anon, authenticated;
grant execute on function public.approve_upgrade_request(uuid) to authenticated;

create or replace function public.reject_upgrade_request(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.upgrade_requests%rowtype;
begin
  if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
  select * into v_request from public.upgrade_requests where id = p_request_id for update;
  if not found or v_request.status <> 'pending' then
    return jsonb_build_object('ok', false, 'code', 'REQUEST_NOT_PENDING');
  end if;
  update public.upgrade_requests set status = 'rejected' where id = p_request_id;
  insert into public.security_audit_log (actor_id, action, target_type, target_id)
  values (auth.uid(), 'upgrade.rejected', 'upgrade_request', p_request_id::text);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.reject_upgrade_request(uuid) from public, anon, authenticated;
grant execute on function public.reject_upgrade_request(uuid) to authenticated;

create or replace function public.record_page_event(
  p_page_id uuid,
  p_event_type text,
  p_target_id text default null,
  p_referrer text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent integer;
begin
  if p_event_type not in ('view', 'click', 'whatsapp', 'vcard', 'qr_download', 'card_download') then
    return;
  end if;
  if not exists (
    select 1 from public.siraty_pages
    where id = p_page_id and is_banned = false and is_published = true
  ) then
    return;
  end if;

  select count(*) into v_recent
  from public.page_events
  where page_id = p_page_id
    and event_type = p_event_type
    and created_at > now() - interval '10 seconds';
  if v_recent >= 10 then return; end if;

  insert into public.page_events (page_id, event_type, target_id, referrer)
  values (p_page_id, p_event_type, left(p_target_id, 120), left(p_referrer, 240));

  if p_event_type = 'view' then
    update public.siraty_pages set views_count = views_count + 1 where id = p_page_id;
  elsif p_event_type in ('click', 'whatsapp') then
    update public.siraty_pages set clicks_count = clicks_count + 1 where id = p_page_id;
  end if;
end;
$$;

grant execute on function public.record_page_event(uuid, text, text, text) to anon, authenticated;

create or replace function public.request_account_erasure()
returns jsonb
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  delete from storage.objects
  where bucket_id = 'receipts'
    and (storage.foldername(name))[1] = v_uid::text;
  update public.accounts set deleted_at = now(), updated_at = now() where id = v_uid;
  update public.siraty_pages set is_published = false, is_banned = true, ban_reason = 'ACCOUNT_ERASURE_REQUESTED' where user_id = v_uid;
  insert into public.security_audit_log (actor_id, action, target_type, target_id)
  values (v_uid, 'account.erasure_requested', 'account', v_uid::text);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.request_account_erasure() from public, anon;
grant execute on function public.request_account_erasure() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','application/pdf'];

-- ------------------------------------------------------------
-- 11. Make YOURSELF Admin (run once with your registered email):
--   update public.accounts set role = 'admin', plan = 'pro', pro_lifetime = true
--   where email = 'YOUR_EMAIL@EXAMPLE.COM';
-- ------------------------------------------------------------

