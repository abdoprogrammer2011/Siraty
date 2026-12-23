-- Ensure Siraty page owners are the only users who can update their own pages.
-- Admins remain supported through public.is_admin().

drop policy if exists "Users update own pages" on public.siraty_pages;
create policy "Users update own pages"
  on public.siraty_pages
  for update
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());
