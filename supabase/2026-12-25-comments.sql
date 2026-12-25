-- Yılmaz Studio: herkese açık yorumlar (25 Aralık 2026)
-- DURUM: 25 Aralık 2026'da canlı veritabanına uygulandı (public_comments). Yeniden çalıştırma.
-- Yalnız yeni tablo ve işlev ekler; var olan hiçbir tabloyu, satırı ya da işlevi silmez.
-- Tek değişen işlev track_hit: izin verilen sayaç adlarına yeni sayfalar eklenir, eskiler aynen kalır.
--
-- Tablo: public.comments
--   category   (kategori)  bug = Hata, suggestion = Öneri, question = Soru
--   rating     (puan)      1-5 ya da boş
--   status     (durum)     new = Yeni, read = Okundu, planned = Planlandı, resolved = Çözüldü
--   like_count (beğeni)    comment_likes tablosundan kendiliğinden hesaplanır
--   visibility (görünürlük) published = yayında, pending = onay bekliyor, hidden = gizli, rejected = reddedildi
--   moderated_by           filter = sözcük süzgeci, admin = yönetici, ai = ileride eklenebilecek yapay zekâ denetimi

begin;

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null default '' check (char_length(author_name) <= 60),
  category text not null check (category in ('bug','suggestion','question')),
  rating smallint check (rating between 1 and 5),
  body text not null check (char_length(body) between 5 and 2000),
  lang text not null default 'tr' check (lang in ('tr','en')),
  status text not null default 'new' check (status in ('new','read','planned','resolved')),
  visibility text not null default 'pending' check (visibility in ('published','pending','hidden','rejected')),
  flag_reason text check (char_length(flag_reason) <= 40),
  moderated_by text not null default 'filter' check (moderated_by in ('filter','admin','ai')),
  like_count integer not null default 0 check (like_count >= 0),
  reply text check (char_length(reply) between 1 and 2000),
  replied_at timestamptz,
  notify_email boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_public_idx on public.comments (created_at desc) where visibility = 'published';
create index comments_user_idx on public.comments (user_id, created_at desc);

create table public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index comment_likes_user_idx on public.comment_likes (user_id);

create table public.comment_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  kind text not null check (kind in ('reply','status','approved')),
  status text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  email_due boolean not null default false,   -- e-posta isteyen kişiye giden yanıtlar; gönderen servis bağlanınca buradan okur
  emailed_at timestamptz
);
create index comment_notifications_user_idx on public.comment_notifications (user_id, created_at desc);
create index comment_notifications_comment_idx on public.comment_notifications (comment_id);

create table public.comment_blocked_words (
  word text primary key check (char_length(word) between 2 and 40 and word = lower(word)),
  whole boolean not null default true          -- true: yalnız tam sözcük, false: sözcük başı
);

alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.comment_notifications enable row level security;
alter table public.comment_blocked_words enable row level security;

revoke all on public.comments, public.comment_likes, public.comment_notifications, public.comment_blocked_words from anon, authenticated;

-- Ziyaretçi yalnız yayındaki yorumları görür; kullanıcı kimliği, süzgeç nedeni ve e-posta tercihi sütunları kapalıdır.
grant select (id, author_name, category, rating, body, lang, status, visibility, like_count, reply, replied_at, created_at) on public.comments to anon, authenticated;
grant insert (category, rating, body, lang, notify_email) on public.comments to authenticated;
grant delete on public.comments to authenticated;
create policy "Anyone reads published comments" on public.comments for select to anon, authenticated using (visibility = 'published');
create policy "Members read own comments" on public.comments for select to authenticated using (user_id = (select auth.uid()));
create policy "Members write comments" on public.comments for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Members delete own comments" on public.comments for delete to authenticated using (user_id = (select auth.uid()));

grant select (id, comment_id, kind, status, created_at, read_at) on public.comment_notifications to authenticated;
grant update (read_at) on public.comment_notifications to authenticated;
create policy "Members read own notifications" on public.comment_notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Members mark own notifications" on public.comment_notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Süzgeç: temizse null, değilse kısa neden
create function public.comment_flag(p_text text) returns text language plpgsql stable security definer set search_path = '' as $$
declare t text;
begin
  -- Türkçe küçük harf; harf yerine yazılan işaretler de çözülür
  t := lower(translate(p_text, 'Iİ', 'ıi'));
  if t ~ '(https?://|www\.|[a-z0-9-]{2,}\.(com|net|org|io|ru|xyz|link|shop|top|info|site|online|club|gg|me|tv|co)([^a-z0-9]|$))' then return 'link'; end if;
  if t ~ '[^\s@]+@[^\s@]+\.[a-z]{2,}' then return 'email'; end if;
  if t ~ '(\+?\d[\s().-]?){10,}' then return 'phone'; end if;
  if t ~ '(.)\1{7,}' then return 'spam'; end if;
  if char_length(p_text) >= 30 and p_text = upper(p_text) and p_text ~ '[A-ZÇĞİÖŞÜ]{4,}' then return 'caps'; end if;
  t := translate(t, '013457@$!', 'oieastasi');
  if exists (select 1 from public.comment_blocked_words w
             where t ~ ('(^|[^a-zçğıöşü])' || w.word || case when w.whole then '([^a-zçğıöşü]|$)' else '' end)) then return 'word'; end if;
  return null;
end $$;
revoke all on function public.comment_flag(text) from public, anon, authenticated;

create function public.comments_before_insert() returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); n text;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.comments where user_id = uid and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.comments where user_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limit';
  end if;
  new.body := btrim(new.body);
  if exists (select 1 from public.comments where user_id = uid and body = new.body) then raise exception 'duplicate'; end if;
  select nullif(btrim(display_name), '') into n from public.profiles where id = uid;
  new.id := gen_random_uuid(); new.user_id := uid;
  new.author_name := coalesce(n, case when new.lang = 'en' then 'Player' else 'Oyuncu' end);
  new.status := 'new'; new.like_count := 0; new.reply := null; new.replied_at := null;
  new.created_at := now(); new.updated_at := now(); new.moderated_by := 'filter';
  new.flag_reason := coalesce(public.comment_flag(new.body), case when public.comment_flag(new.author_name) is not null then 'name' end);
  new.visibility := case when new.flag_reason is null then 'published' else 'pending' end;
  return new;
end $$;
revoke all on function public.comments_before_insert() from public, anon, authenticated;
create trigger comments_before_insert before insert on public.comments for each row execute function public.comments_before_insert();

create function public.comment_likes_count() returns trigger language plpgsql security definer set search_path = '' as $$
declare c uuid := coalesce(new.comment_id, old.comment_id);
begin
  update public.comments set like_count = (select count(*) from public.comment_likes where comment_id = c) where id = c;
  return null;
end $$;
revoke all on function public.comment_likes_count() from public, anon, authenticated;
create trigger comment_likes_count after insert or delete on public.comment_likes for each row execute function public.comment_likes_count();

-- Beğen ya da beğeniyi geri al; yeni sayıyı döndürür
create function public.toggle_comment_like(p_id uuid) returns integer language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.comments where id = p_id and visibility = 'published') then raise exception 'not_found'; end if;
  delete from public.comment_likes where comment_id = p_id and user_id = uid;
  if not found then insert into public.comment_likes (comment_id, user_id) values (p_id, uid) on conflict do nothing; end if;
  return (select like_count from public.comments where id = p_id);
end $$;
revoke all on function public.toggle_comment_like(uuid) from public, anon;
grant execute on function public.toggle_comment_like(uuid) to authenticated;

create function public.my_comment_likes() returns setof uuid language sql stable security definer set search_path = '' as $$
  select comment_id from public.comment_likes where user_id = (select auth.uid())
$$;
revoke all on function public.my_comment_likes() from public, anon;
grant execute on function public.my_comment_likes() to authenticated;

create function public.my_comments() returns table (id uuid, category text, rating smallint, body text, status text, visibility text, like_count integer, reply text, replied_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.category, c.rating, c.body, c.status, c.visibility, c.like_count, c.reply, c.replied_at, c.created_at
  from public.comments c where c.user_id = (select auth.uid()) order by c.created_at desc limit 100
$$;
revoke all on function public.my_comments() from public, anon;
grant execute on function public.my_comments() to authenticated;

create function public.comment_stats() returns table (total bigint, rated bigint, average numeric) language sql stable security definer set search_path = '' as $$
  select count(*), count(rating), round(avg(rating), 1) from public.comments where visibility = 'published'
$$;
revoke all on function public.comment_stats() from public;
grant execute on function public.comment_stats() to anon, authenticated;

-- Yönetim: yalnız admin
create function public.admin_list_comments() returns table (id uuid, author_name text, email text, category text, rating smallint, body text, lang text, status text, visibility text, flag_reason text, like_count integer, reply text, replied_at timestamptz, notify_email boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query select c.id, c.author_name, u.email::text, c.category, c.rating, c.body, c.lang, c.status, c.visibility, c.flag_reason, c.like_count, c.reply, c.replied_at, c.notify_email, c.created_at
    from public.comments c join auth.users u on u.id = c.user_id order by (c.visibility = 'pending') desc, c.created_at desc limit 1000;
end $$;
revoke all on function public.admin_list_comments() from public, anon;
grant execute on function public.admin_list_comments() to authenticated;

create function public.admin_comment_counts() returns table (pending bigint, fresh bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query select count(*) filter (where c.visibility = 'pending'), count(*) filter (where c.visibility = 'published' and c.status = 'new') from public.comments c;
end $$;
revoke all on function public.admin_comment_counts() from public, anon;
grant execute on function public.admin_comment_counts() to authenticated;

-- Boş bırakılan (null) alan değişmez; p_reply = '' yanıtı kaldırır
create function public.admin_update_comment(p_id uuid, p_status text default null, p_visibility text default null, p_reply text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.comments; n public.comments;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select * into o from public.comments where id = p_id for update;
  if not found then return 'not_found'; end if;
  update public.comments set
    status = coalesce(p_status, status),
    visibility = coalesce(p_visibility, visibility),
    moderated_by = case when p_visibility is not null then 'admin' else moderated_by end,
    reply = case when p_reply is null then reply else nullif(btrim(p_reply), '') end,
    replied_at = case when p_reply is null then replied_at when btrim(p_reply) = '' then null else now() end,
    updated_at = now()
  where id = p_id returning * into n;
  if n.reply is not null and n.reply is distinct from o.reply then
    insert into public.comment_notifications (user_id, comment_id, kind, email_due) values (n.user_id, n.id, 'reply', n.notify_email);
  end if;
  if o.visibility = 'pending' and n.visibility = 'published' then
    insert into public.comment_notifications (user_id, comment_id, kind) values (n.user_id, n.id, 'approved');
  end if;
  if n.status <> o.status and n.status in ('planned','resolved') then
    insert into public.comment_notifications (user_id, comment_id, kind, status) values (n.user_id, n.id, 'status', n.status);
  end if;
  return 'ok';
end $$;
revoke all on function public.admin_update_comment(uuid, text, text, text) from public, anon;
grant execute on function public.admin_update_comment(uuid, text, text, text) to authenticated;

create function public.admin_delete_comment(p_id uuid) returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.comments where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end $$;
revoke all on function public.admin_delete_comment(uuid) from public, anon;
grant execute on function public.admin_delete_comment(uuid) to authenticated;

-- Süzgeç sözcükleri panelden düzenlenir: her satır bir sözcük, sonda * varsa sözcük başı eşleşmesi
create function public.admin_get_blocked_words() returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select string_agg(word || case when whole then '' else '*' end, E'\n' order by word) from public.comment_blocked_words);
end $$;
revoke all on function public.admin_get_blocked_words() from public, anon;
grant execute on function public.admin_get_blocked_words() to authenticated;

create function public.admin_set_blocked_words(p_words text) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.comment_blocked_words where true;
  insert into public.comment_blocked_words (word, whole)
    select w, bool_and(tam) from (
      select regexp_replace(lower(translate(btrim(x), 'Iİ', 'ıi')), '[^a-zçğıöşü ]', '', 'g') as w, right(btrim(x), 1) <> '*' as tam
      from regexp_split_to_table(p_words, E'\n') x) q
    where char_length(w) between 2 and 40 and w = lower(w) group by w;
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.admin_set_blocked_words(text) from public, anon;
grant execute on function public.admin_set_blocked_words(text) to authenticated;

insert into public.comment_blocked_words (word, whole) values
  ('amk', true), ('aq', true), ('amına', false), ('amina', false), ('amcık', false), ('orospu', false), ('piç', true), ('pic', true),
  ('siktir', false), ('sikey', false), ('sikim', false), ('sikerim', false), ('sikik', false), ('yarrak', false), ('yarak', true), ('göt', true),
  ('götveren', false), ('ibne', false), ('kahpe', false), ('pezevenk', false), ('şerefsiz', false), ('serefsiz', false), ('gavat', false),
  ('fuck', false), ('shit', true), ('bullshit', false), ('bitch', false), ('cunt', false), ('asshole', false), ('dickhead', false), ('whore', false), ('slut', false),
  ('nigger', false), ('nigga', false), ('faggot', false), ('retard', false),
  ('casino', false), ('bahis', false), ('kumar', true), ('viagra', false), ('porno', false), ('escort', false), ('kripto', true), ('crypto', true);

-- Çerezsiz sayaca yeni sayfa ve indirme adları
create or replace function public.track_hit(p_kind text, p_key text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind = 'visit' and p_key in ('direct','search','social','other') then null;
  elsif p_kind = 'view' and p_key in ('home','games','mendery','demo','roadmap','news','devlogs','press','support','feedback','about','privacy','unsubscribe','comments','terms') then null;
  elsif p_kind = 'click' and p_key in ('youtube','instagram','discord','steam','itch','email') then null;
  elsif p_kind = 'download' and p_key in ('demo','logo-main','logo-icon','logo-wordmark','press-zip','art-key','art-gif') then null;
  elsif p_kind = 'event' and p_key in ('newsletter_signup','feedback_sent','trailer_play','signup','beta_join','comment_sent') then null;
  else return;
  end if;
  insert into public.site_stats_daily (day, kind, key, hits)
  values ((now() at time zone 'Europe/Istanbul')::date, p_kind, p_key, 1)
  on conflict (day, kind, key) do update set hits = public.site_stats_daily.hits + 1;
end $$;

commit;
