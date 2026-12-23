-- Enforce premium page settings server-side.
create or replace function public.protect_sensitive_page_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_account public.accounts%rowtype;
begin
  if public.is_admin() then return new; end if;

  select * into v_account from public.accounts where id = auth.uid();
  if new.hide_watermark and coalesce(v_account.plan, 'free') <> 'pro' then
    raise exception 'PRO_ENTITLEMENT_REQUIRED';
  end if;

  if new.theme_id in (
    'sand-ink','khan-gold','studio-coral','tech-matrix',
    'luxor-sunset','giza-obsidian','rose-quartz'
  ) and coalesce(v_account.plan, 'free') <> 'pro' then
    raise exception 'PRO_ENTITLEMENT_REQUIRED';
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
