alter table public.siraty_pages
  add column if not exists language_mode text not null default 'ar',
  add column if not exists default_locale text not null default 'ar';

alter table public.siraty_pages drop constraint if exists siraty_pages_language_mode_check;
alter table public.siraty_pages add constraint siraty_pages_language_mode_check
  check (language_mode in ('ar','en','bilingual'));

alter table public.siraty_pages drop constraint if exists siraty_pages_default_locale_check;
alter table public.siraty_pages add constraint siraty_pages_default_locale_check
  check (default_locale in ('ar','en'));
