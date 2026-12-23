-- Siraty email verification sync (canonical migration).
-- Source of truth: auth.users.email_confirmed_at.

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
    (new.email_confirmed_at is not null),
    new.email_confirmed_at
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.accounts.full_name, excluded.full_name),
    is_verified = excluded.is_verified,
    email_verified_at = excluded.email_verified_at,
    updated_at = now();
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
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
begin
  if public.is_admin() then return new; end if;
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
