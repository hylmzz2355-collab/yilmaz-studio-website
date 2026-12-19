-- Ziyaretçiler (anon) yayımlanmış duyuruları ve herkese açık medyayı okuyabilsin.
-- Eski kurallar current_user_role() çağırıyordu; anon bu fonksiyonu çalıştıramadığı için sorgu hata veriyordu.
drop policy if exists "Public can read published posts" on public.posts;
create policy "Anyone can read published posts" on public.posts for select to anon, authenticated using (published = true);
create policy "Editors and admins read all posts" on public.posts for select to authenticated using (public.current_user_role() = any (array['editor','admin']));

drop policy if exists "Public can read public media" on public.media_assets;
create policy "Anyone can read public media" on public.media_assets for select to anon, authenticated using (is_public = true);
create policy "Editors and admins read all media" on public.media_assets for select to authenticated using (public.current_user_role() = any (array['editor','admin']));

-- handle_new_user yalnızca tetikleyici; API'den çağrılmasına gerek yok.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
