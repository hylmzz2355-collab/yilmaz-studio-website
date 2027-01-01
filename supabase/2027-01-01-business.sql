-- Yılmaz Studio: iş birliği başvuruları (1 Ocak 2027)
-- Yalnız tablo ve işlev ekler; hiçbir satırı silmez. Yazan: supabase/functions/is-birligi
begin;

create table public.business_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) between 5 and 254),
  link text not null check (link ~* '^https?://' and char_length(link) <= 300),
  platform text not null check (platform in ('youtube','twitch','tiktok','instagram','other')),
  followers text check (char_length(followers) <= 30),
  kind text not null check (kind in ('key','promo','sponsor','other')),
  message text not null check (char_length(message) between 10 and 3000),
  lang text not null default 'tr' check (lang in ('tr','en')),
  status text not null default 'new' check (status in ('new','reviewing','resolved','closed')),
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  mailed_at timestamptz
);
create index business_inquiries_created_idx on public.business_inquiries (created_at desc);

-- Ziyaretçi tabloya doğrudan erişemez; yalnız yönetici okur, durumunu değiştirir ve siler.
alter table public.business_inquiries enable row level security;
revoke all on public.business_inquiries from public, anon, authenticated;
grant select, delete on public.business_inquiries to authenticated;
grant update (status) on public.business_inquiries to authenticated;
grant select, insert, update on public.business_inquiries to service_role;
create policy "Admins read business inquiries" on public.business_inquiries for select to authenticated using ((select public.is_admin()));
create policy "Admins update business inquiries" on public.business_inquiries for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete business inquiries" on public.business_inquiries for delete to authenticated using ((select public.is_admin()));

-- İstenmeyen ileti sınırı: aynı e-posta günde 3, site toplamı saatte 20 ve günde 60. Sınır dolunca boş döner.
create function public.submit_business_inquiry(p_name text, p_email text, p_link text, p_platform text, p_followers text, p_kind text, p_message text, p_lang text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('business_inquiries'));
  if (select count(*) from public.business_inquiries where email = p_email and created_at > now() - interval '1 day') >= 3
    or (select count(*) from public.business_inquiries where created_at > now() - interval '1 hour') >= 20
    or (select count(*) from public.business_inquiries where created_at > now() - interval '1 day') >= 60 then return null; end if;
  insert into public.business_inquiries (name, email, link, platform, followers, kind, message, lang)
  values (p_name, p_email, p_link, p_platform, nullif(p_followers, ''), p_kind, p_message, p_lang) returning id into new_id;
  return new_id;
end $$;
revoke all on function public.submit_business_inquiry(text,text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_business_inquiry(text,text,text,text,text,text,text,text) to service_role;

-- Ziyaret sayacı: tek fark 'business' sayfası ve 'business_sent' olayı
create or replace function public.track_hit(p_kind text, p_key text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind = 'visit' and p_key in ('direct','search','social','other') then null;
  elsif p_kind = 'view' and p_key in ('home','games','mendery','demo','roadmap','news','devlogs','press','business','support','feedback','about','privacy','unsubscribe','comments','terms') then null;
  elsif p_kind = 'click' and p_key in ('youtube','instagram','discord','steam','itch','email') then null;
  elsif p_kind = 'download' and p_key in ('demo','logo-main','logo-icon','logo-wordmark','press-zip','art-key','art-gif') then null;
  elsif p_kind = 'event' and p_key in ('newsletter_signup','feedback_sent','trailer_play','signup','beta_join','comment_sent','business_sent') then null;
  else return;
  end if;
  insert into public.site_stats_daily (day, kind, key, hits)
  values ((now() at time zone 'Europe/Istanbul')::date, p_kind, p_key, 1)
  on conflict (day, kind, key) do update set hits = public.site_stats_daily.hits + 1;
end $$;

commit;