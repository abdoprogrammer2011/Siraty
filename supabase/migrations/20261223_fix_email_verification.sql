-- Siraty: keep draft saves independent from email verification.
-- Publishing remains gated, based on auth.users.email_confirmed_at rather than
-- a potentially stale accounts.is_verified copy.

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

-- Backfill stale account state from the source of truth.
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
set search_path = public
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
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_was_published boolean := coalesce(old.is_published, false);
  v_will_publish boolean := coalesce(new.is_published, false);
begin
  if public.is_admin() then
    return new;
  end if;

  select * into v_account from public.accounts where id = auth.uid();
  if new.hide_watermark and coalesce(v_account.plan, 'free') <> 'pro' then
    raise exception 'WATERMARK_ENTITLEMENT_REQUIRED';
  end if;

  -- Draft saves are allowed. Only transitions to published require confirmation.
  -- Also allow an already-published page to be edited if the publish state stays true.
  if v_will_publish
     and not v_was_published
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

-- Diagnostic:
-- select u.id, u.email, u.email_confirmed_at,
--        a.is_verified, a.email_verified_at,
--        (u.email_confirmed_at is not null) as auth_confirmed
-- from auth.users u
-- left join public.accounts a on a.id = u.id
-- where u.id = auth.uid();
