-- Builder authorization: only the page owner can update/delete regular page data.
-- Admin moderation remains available through separate admin policies.

drop policy if exists "Users update own pages" on public.siraty_pages;
create policy "Users update own pages"
  on public.siraty_pages
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own pages" on public.siraty_pages;
create policy "Users delete own pages"
  on public.siraty_pages
  for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Admins update pages" on public.siraty_pages;
create policy "Admins update pages"
  on public.siraty_pages
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete pages" on public.siraty_pages;
create policy "Admins delete pages"
  on public.siraty_pages
  for delete
  to authenticated
  using (public.is_admin());
