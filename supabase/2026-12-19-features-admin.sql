-- Yılmaz Studio: yeni özellikler ve admin paneli (19 Aralık 2026)
-- Ekler: çerezsiz toplu sayaçlar, bülten aboneleri, site ayarları, yol haritası,
-- galeri alanları, geri bildirim yönetimi. Tüm yönetici verileri RLS ile yalnızca admin rolüne açık.

-- Yardımcı: oturumdaki kullanıcı admin mi?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select p.role = 'admin' from public.profiles p where p.id = (select auth.uid())), false) $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select p.role in ('editor','admin') from public.profiles p where p.id = (select auth.uid())), false) $$;
revoke all on function public.is_editor() from public, anon;
grant execute on function public.is_editor() to authenticated;

-- 1) Çerezsiz, kişisel veri tutmayan günlük sayaçlar (IP, tarayıcı, kimlik yok)
create table if not exists public.site_stats_daily (
  day date not null,
  kind text not null check (kind in ('visit','view','click','download','event')),
  key text not null check (char_length(key) between 1 and 40),
  hits integer not null default 0,
  primary key (day, kind, key)
);
alter table public.site_stats_daily enable row level security;
revoke all on public.site_stats_daily from anon, authenticated;
grant select on public.site_stats_daily to authenticated;
create policy "Admins read stats" on public.site_stats_daily
  for select to authenticated using ((select public.is_admin()));

create or replace function public.track_hit(p_kind text, p_key text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_kind = 'visit' and p_key in ('direct','search','social','other') then null;
  elsif p_kind = 'view' and p_key in ('home','games','game','news','devlogs','roadmap','demo','play','press','support','feedback','about','privacy','unsubscribe') then null;
  elsif p_kind = 'click' and p_key in ('youtube','instagram','discord','steam','itch','email') then null;
  elsif p_kind = 'download' and p_key in ('demo','logo-main','logo-icon','logo-wordmark') then null;
  elsif p_kind = 'event' and p_key in ('newsletter_signup','feedback_sent','minigame_start','minigame_done','trailer_play') then null;
  else return;
  end if;
  insert into public.site_stats_daily (day, kind, key, hits)
  values ((now() at time zone 'Europe/Istanbul')::date, p_kind, p_key, 1)
  on conflict (day, kind, key) do update set hits = public.site_stats_daily.hits + 1;
end $$;
revoke all on function public.track_hit(text, text) from public;
grant execute on function public.track_hit(text, text) to anon, authenticated;

-- 2) Bülten aboneleri (açık onay + abonelikten çıkma anahtarı)
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email)),
  lang text not null default 'tr' check (lang in ('tr','en')),
  status text not null default 'active' check (status in ('active','unsubscribed')),
  consent_version text not null,
  consented_at timestamptz not null default now(),
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from anon, authenticated;
grant select, delete on public.newsletter_subscribers to authenticated;
grant update (status, unsubscribed_at) on public.newsletter_subscribers to authenticated;
create policy "Admins read subscribers" on public.newsletter_subscribers for select to authenticated using ((select public.is_admin()));
create policy "Admins update subscribers" on public.newsletter_subscribers for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete subscribers" on public.newsletter_subscribers for delete to authenticated using ((select public.is_admin()));

create or replace function public.subscribe_newsletter(p_email text, p_lang text, p_consent boolean, p_consent_version text)
returns text language plpgsql security definer set search_path = ''
as $$
declare e text := lower(btrim(coalesce(p_email, '')));
begin
  if p_consent is not true then return 'no_consent'; end if;
  if char_length(e) not between 5 and 254 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return 'invalid'; end if;
  if coalesce(p_consent_version, '') !~ '^[a-z0-9.-]{1,30}$' then return 'invalid'; end if;
  insert into public.newsletter_subscribers (email, lang, consent_version)
  values (e, case when p_lang = 'en' then 'en' else 'tr' end, p_consent_version)
  on conflict (email) do update
    set status = 'active', unsubscribed_at = null, consented_at = now(),
        consent_version = excluded.consent_version, lang = excluded.lang;
  return 'ok';
end $$;
revoke all on function public.subscribe_newsletter(text, text, boolean, text) from public;
grant execute on function public.subscribe_newsletter(text, text, boolean, text) to anon, authenticated;

create or replace function public.unsubscribe_newsletter(p_token uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.newsletter_subscribers
     set status = 'unsubscribed', unsubscribed_at = now()
   where unsubscribe_token = p_token and status = 'active';
  return found;
end $$;
revoke all on function public.unsubscribe_newsletter(uuid) from public;
grant execute on function public.unsubscribe_newsletter(uuid) to anon, authenticated;

-- 3) Site ayarları (mağaza bağlantıları, demo, fragman, önce/sonra görselleri)
create table if not exists public.site_settings (
  key text primary key check (key in ('game_name','steam_url','itch_url','discord_url','demo_url','demo_version','demo_size','trailer_youtube','before_image','after_image')),
  value text check (char_length(value) <= 500),
  updated_at timestamptz not null default now(),
  check (value is null or key not like '%\_url' or value ~ '^https://[^\s"<>]+$'),
  check (value is null or key <> 'game_name' or (char_length(value) between 1 and 80 and value !~ '[<>]')),
  check (value is null or key <> 'trailer_youtube' or value ~ '^[A-Za-z0-9_-]{11}$'),
  check (value is null or key not in ('before_image','after_image') or value ~ '^[A-Za-z0-9._/-]{1,200}$')
);
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
create policy "Anyone reads settings" on public.site_settings for select to anon, authenticated using (true);
create policy "Editors write settings" on public.site_settings for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));

-- 4) Yol haritası
create table if not exists public.roadmap_items (
  id uuid primary key default gen_random_uuid(),
  title_tr text not null check (char_length(title_tr) between 1 and 160),
  title_en text check (char_length(title_en) <= 160),
  body_tr text check (char_length(body_tr) <= 2000),
  body_en text check (char_length(body_en) <= 2000),
  when_tr text check (char_length(when_tr) <= 80),
  when_en text check (char_length(when_en) <= 80),
  status text not null default 'planned' check (status in ('planned','in_progress','done')),
  sort integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.roadmap_items enable row level security;
revoke all on public.roadmap_items from anon, authenticated;
grant select on public.roadmap_items to anon, authenticated;
grant insert, update, delete on public.roadmap_items to authenticated;
create policy "Anyone reads published roadmap" on public.roadmap_items for select to anon using (published = true);
create policy "Members read published roadmap" on public.roadmap_items for select to authenticated using (published = true or (select public.is_editor()));
create policy "Editors manage roadmap" on public.roadmap_items for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));

-- 5) Galeri alanları
alter table public.media_assets
  add column if not exists caption_tr text check (char_length(caption_tr) <= 200),
  add column if not exists caption_en text check (char_length(caption_en) <= 200),
  add column if not exists in_gallery boolean not null default false,
  add column if not exists sort integer not null default 0;
grant insert (caption_tr, caption_en, in_gallery, sort), update (caption_tr, caption_en, in_gallery, sort) on public.media_assets to authenticated;

update storage.buckets
   set file_size_limit = 20971520,
       allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif','application/zip','application/pdf']
 where id = 'studio-media';

-- 6) Geri bildirim yönetimi
alter table public.feedback
  add column if not exists admin_note text check (char_length(admin_note) <= 2000),
  add column if not exists updated_at timestamptz;
grant update (admin_note, updated_at) on public.feedback to authenticated;
grant delete on public.feedback to authenticated;
create policy "Admins may delete feedback" on public.feedback for delete to authenticated using ((select public.is_admin()));

-- 7) Yazılar: yönetici tüm alanları okuyabilsin (kapak, özet zaten var)
create index if not exists posts_kind_published_idx on public.posts (kind, published, published_at desc);
