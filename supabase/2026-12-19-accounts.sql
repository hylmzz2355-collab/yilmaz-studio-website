-- Yılmaz Studio: ziyaretçi hesapları (19 Aralık 2026)
-- Beta testçisi olma, kendi bildirimlerini takip, bülten tercihi, hesabı silme. Yönetim verileri yalnızca admin.

alter table public.profiles
  add column if not exists beta_tester boolean not null default false,
  add column if not exists beta_joined_at timestamptz;
grant update (beta_tester) on public.profiles to authenticated;
alter table public.profiles add constraint profiles_display_name_len check (display_name is null or char_length(display_name) <= 60);

create or replace function public.profiles_beta_stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.beta_tester and not coalesce(old.beta_tester, false) then new.beta_joined_at := now(); end if;
  if not new.beta_tester then new.beta_joined_at := null; end if;
  return new;
end $$;
drop trigger if exists profiles_beta_stamp on public.profiles;
create trigger profiles_beta_stamp before update on public.profiles for each row execute function public.profiles_beta_stamp();

-- Google ile gelenlerin adı da profile yazılsın
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 60), 'member')
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Geri bildirimler hesaba bağlansın; kişi yalnızca kendininkileri görsün
alter table public.feedback add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete set null;
create index if not exists feedback_user_idx on public.feedback (user_id);
drop policy if exists "Members read own feedback" on public.feedback;
create policy "Members read own feedback" on public.feedback for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Anyone may send feedback" on public.feedback;
create policy "Anyone may send feedback" on public.feedback for insert to anon, authenticated
  with check (char_length(message) between 5 and 5000 and (user_id is null or user_id = (select auth.uid())));

-- Bülten tercihi hesaptan (yalnızca doğrulanmış kendi e-postası için)
create or replace function public.my_newsletter_status() returns text language plpgsql stable security definer set search_path = '' as $$
declare e text := lower((select email from auth.users where id = (select auth.uid())));
begin
  if e is null then return 'none'; end if;
  return coalesce((select status from public.newsletter_subscribers where email = e), 'none');
end $$;
revoke all on function public.my_newsletter_status() from public, anon;
grant execute on function public.my_newsletter_status() to authenticated;

create or replace function public.set_my_newsletter(p_on boolean, p_lang text) returns text language plpgsql security definer set search_path = '' as $$
declare u record;
begin
  select email, email_confirmed_at into u from auth.users where id = (select auth.uid());
  if u.email is null then return 'no_email'; end if;
  if u.email_confirmed_at is null then return 'unconfirmed'; end if;
  if p_on then
    return public.subscribe_newsletter(u.email, p_lang, true, 'v1-account-2026-12-19');
  end if;
  update public.newsletter_subscribers set status = 'unsubscribed', unsubscribed_at = now() where email = lower(u.email) and status = 'active';
  return 'ok';
end $$;
revoke all on function public.set_my_newsletter(boolean, text) from public, anon;
grant execute on function public.set_my_newsletter(boolean, text) to authenticated;

-- Hesabı ve verileri silme (KVKK). Yönetici/editör hesapları buradan silinemez.
create or replace function public.delete_my_account() returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); e text;
begin
  if uid is null then return 'not_signed_in'; end if;
  if (select role from public.profiles where id = uid) in ('admin','editor') then return 'staff'; end if;
  select lower(email) into e from auth.users where id = uid;
  if e is not null then delete from public.newsletter_subscribers where email = e; end if;
  update public.feedback set user_id = null, contact_email = null where user_id = uid;
  delete from auth.users where id = uid;
  return 'ok';
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Yönetici için hesap listesi (e-postalar yalnızca admin'e)
create or replace function public.admin_list_users()
returns table (id uuid, email text, display_name text, role text, beta_tester boolean, beta_joined_at timestamptz, provider text, created_at timestamptz, last_sign_in_at timestamptz, confirmed boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query select u.id, u.email::text, p.display_name, p.role, p.beta_tester, p.beta_joined_at,
    coalesce(u.raw_app_meta_data ->> 'provider', 'email'), u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null
    from auth.users u join public.profiles p on p.id = u.id order by u.created_at desc;
end $$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- Yönetici notları ayrı tabloda (bildirimi gönderen kişi göremesin) ve oyun sayfası anahtarı (mendery)
-- Uygulanan: feedback_private_notes_and_mendery_page (feedback_notes tablosu, feedback.admin_note kaldırıldı, track_hit listesi güncellendi)
