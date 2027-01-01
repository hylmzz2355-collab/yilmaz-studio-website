-- İndirme sayacı: tek fark 'creator-zip' (İş birliği sayfasındaki içerik paketi)
create or replace function public.track_hit(p_kind text, p_key text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind = 'visit' and p_key in ('direct','search','social','other') then null;
  elsif p_kind = 'view' and p_key in ('home','games','mendery','demo','roadmap','news','devlogs','press','business','support','feedback','about','privacy','unsubscribe','comments','terms') then null;
  elsif p_kind = 'click' and p_key in ('youtube','instagram','discord','steam','itch','email') then null;
  elsif p_kind = 'download' and p_key in ('demo','logo-main','logo-icon','logo-wordmark','press-zip','creator-zip','art-key','art-gif') then null;
  elsif p_kind = 'event' and p_key in ('newsletter_signup','feedback_sent','trailer_play','signup','beta_join','comment_sent','business_sent') then null;
  else return;
  end if;
  insert into public.site_stats_daily (day, kind, key, hits)
  values ((now() at time zone 'Europe/Istanbul')::date, p_kind, p_key, 1)
  on conflict (day, kind, key) do update set hits = public.site_stats_daily.hits + 1;
end $$;
