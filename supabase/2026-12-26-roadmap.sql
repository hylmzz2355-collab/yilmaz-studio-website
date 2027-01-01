-- Yol haritası: Ocak, Şubat, Mart 2027 (27 Aralık 2026'da uygulandı; satır silmez, eskisi yayından kalkar)
begin;
update public.roadmap_items set when_tr='4 Ocak 2027', when_en='4 January 2027', body_tr='İlk 7 seviye, 16 iş. Bu sitede ve itch.io''da ücretsiz.', body_en='The first 7 levels, 16 jobs. Free on this site and on itch.io.' where id='e7307dc8-48d0-4efc-b498-b3eed00dca91';
update public.roadmap_items set when_tr='Ocak 2027', when_en='January 2027' where id='1d61d32e-d9c0-4937-a15d-fa44b193d19f';
update public.roadmap_items set when_tr='Şubat 2027', when_en='February 2027', title_tr='Steam sayfası ve beta', title_en='Steam page and beta', body_tr='Steam''de istek listesi açılır. 30 seviyenin tamamı beta testçileriyle denenir.', body_en='Wishlisting opens on Steam. All 30 levels are tried with beta testers.' where id='c581256b-68ff-4629-8983-2024e02cc31b';
update public.roadmap_items set published=false where id='f7a90778-5479-410b-9b73-1be36e3e2d36';
update public.roadmap_items set when_tr='Mart 2027 ortası', when_en='Mid-March 2027' where id='59cd696e-46c6-42e0-aa04-831dd686a805';
commit;