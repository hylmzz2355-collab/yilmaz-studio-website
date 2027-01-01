-- Yılmaz Studio: yorum e-postaları (25 Aralık 2026)
-- DURUM: canlı veri tabanına 27 Aralık 2026'da uygulandı.
-- Yalnız sütun ve işlev ekler; hiçbir satırı silmez. Gönderen: supabase/functions/yorum-eposta
begin;

alter table public.comments add column mail_token uuid not null default gen_random_uuid();   -- e-postadaki "kapat" bağlantısı; ziyaretçiye kapalı
create unique index comments_mail_token_idx on public.comments (mail_token);
alter table public.comment_notifications add column email_attempts smallint not null default 0;
create index comment_notifications_due_idx on public.comment_notifications (created_at) where email_due and emailed_at is null;

-- Tek fark: onay ve durum bildirimleri de isteyen kişiye e-posta olur (önce yalnız yanıt oluyordu).
create or replace function public.admin_update_comment(p_id uuid, p_status text default null, p_visibility text default null, p_reply text default null)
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
    insert into public.comment_notifications (user_id, comment_id, kind, email_due) values (n.user_id, n.id, 'approved', n.notify_email);
  end if;
  if n.status <> o.status and n.status in ('planned','resolved') then
    insert into public.comment_notifications (user_id, comment_id, kind, status, email_due) values (n.user_id, n.id, 'status', n.status, n.notify_email);
  end if;
  return 'ok';
end $$;

-- Gönderilecekleri ayırır: aynı bildirim iki kez gitmez, en çok 5 deneme, 7 günden eskisi gitmez.
create function public.claim_comment_emails(p_limit integer default 20)
returns table (id uuid, email text, kind text, status text, lang text, author_name text, body text, reply text, mail_token uuid)
language sql security definer set search_path = '' as $$
  with due as (
    select n.id from public.comment_notifications n join public.comments c on c.id = n.comment_id join auth.users u on u.id = n.user_id
    where n.email_due and n.emailed_at is null and n.email_attempts < 5 and n.created_at > now() - interval '7 days'
      and c.notify_email and c.visibility = 'published' and (n.kind <> 'reply' or c.reply is not null) and (n.kind <> 'status' or n.status = c.status) and u.email_confirmed_at is not null
    order by n.created_at limit least(greatest(p_limit, 1), 50) for update of n skip locked
  ), taken as (
    update public.comment_notifications n set emailed_at = now(), email_attempts = n.email_attempts + 1 from due where n.id = due.id
    returning n.id, n.user_id, n.comment_id, n.kind, n.status
  )
  select t.id, u.email::text, t.kind, t.status, c.lang, c.author_name, c.body, c.reply, c.mail_token
  from taken t join public.comments c on c.id = t.comment_id join auth.users u on u.id = t.user_id
$$;
create function public.release_comment_email(p_id uuid) returns void language sql security definer set search_path = '' as $$
  update public.comment_notifications set emailed_at = null where id = p_id
$$;
revoke all on function public.claim_comment_emails(integer), public.release_comment_email(uuid) from public, anon, authenticated;
grant execute on function public.claim_comment_emails(integer), public.release_comment_email(uuid) to service_role;

-- E-postadaki bağlantı: giriş yapmadan, o kişinin bütün yorum e-postalarını kapatır
create function public.stop_comment_emails(p_token uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  select user_id into uid from public.comments where mail_token = p_token;
  if uid is null then return false; end if;
  update public.comments set notify_email = false where user_id = uid and notify_email;
  return true;
end $$;
revoke all on function public.stop_comment_emails(uuid) from public;
grant execute on function public.stop_comment_emails(uuid) to anon, authenticated;

commit;