create or replace function public.protect_sensitive_page_fields()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_account public.accounts%rowtype;
  v_record_page_event_owner name;
begin
  if public.is_admin() then
    return new;
  end if;

  select pg_catalog.pg_get_userbyid(proowner)
  into v_record_page_event_owner
  from pg_catalog.pg_proc
  where oid = 'public.record_page_event(uuid, text, text, text)'::pg_catalog.regprocedure;

  select * into v_account
  from public.accounts
  where id = auth.uid();

  if new.hide_watermark is distinct from old.hide_watermark
     and new.hide_watermark
     and coalesce(v_account.plan, 'free') <> 'pro' then
    raise exception 'PRO_ENTITLEMENT_REQUIRED';
  end if;

  if new.theme_id is distinct from old.theme_id
     and new.theme_id in (
       'sand-ink','khan-gold','studio-coral','tech-matrix',
       'luxor-sunset','giza-obsidian','rose-quartz'
     )
     and coalesce(v_account.plan, 'free') <> 'pro' then
    raise exception 'PRO_ENTITLEMENT_REQUIRED';
  end if;

  if new.is_published
     and not coalesce(old.is_published, false)
     and not public.is_current_user_email_verified() then
    raise exception 'EMAIL_VERIFICATION_REQUIRED';
  end if;

  new.user_id := old.user_id;
  if current_user is distinct from v_record_page_event_owner then
    new.views_count := old.views_count;
    new.clicks_count := old.clicks_count;
  end if;
  new.is_banned := old.is_banned;
  new.ban_reason := old.ban_reason;
  new.banned_at := old.banned_at;
  return new;
end;
$$;

revoke all on function public.protect_sensitive_page_fields()
  from public, anon, authenticated;

create or replace function public.record_page_event(
  p_page_id uuid,
  p_event_type text,
  p_target_id text default null,
  p_referrer text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_recent integer;
begin
  if p_page_id is null
     or p_event_type is null
     or p_event_type not in ('view', 'click', 'whatsapp', 'vcard', 'qr_download', 'card_download') then
    return;
  end if;

  if not exists (
    select 1
    from public.siraty_pages
    where id = p_page_id
      and is_banned = false
      and is_published = true
  ) then
    return;
  end if;

  select count(*) into v_recent
  from public.page_events
  where page_id = p_page_id
    and event_type = p_event_type
    and created_at > pg_catalog.now() - interval '10 seconds';
  if v_recent >= 10 then
    return;
  end if;

  insert into public.page_events (page_id, event_type, target_id, referrer)
  values (p_page_id, p_event_type, pg_catalog.left(p_target_id, 120), pg_catalog.left(p_referrer, 240));

  if p_event_type = 'view' then
    update public.siraty_pages
    set views_count = views_count + 1
    where id = p_page_id;
  elsif p_event_type in ('click', 'whatsapp') then
    update public.siraty_pages
    set clicks_count = clicks_count + 1
    where id = p_page_id;
  end if;
end;
$$;

revoke all on function public.record_page_event(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_page_event(uuid, text, text, text)
  to anon, authenticated;
