# Yılmaz Studio sitesi (önizleme v0.1)

**Proje kökü: bu `yilmaz-studio` klasörü.** `index.html` doğrudan kökte olmalı.

## Klasör yapısı
- `index.html`: tüm site (TR/EN, menü, sayfalar). Hash ile sayfa değiştirir (`#games`, `#press` ...).
- `assets/`: logolar (`logo-main.png`, `logo-icon.png`, `logo-wordmark.png`). Orijinal dosyalardır, değiştirilmedi.
- `.gitignore`: gizli dosyaların (`.env`) GitHub'a gitmesini engeller.

## Durum

Çalışıyor:
- TR | EN dil seçici (seçim tarayıcıda saklanır), menü, sayfa gezinmesi
- Oyun sayfası (yalnızca bildirilen bilgiler), gerçek YouTube/Instagram bağlantıları
- Logoların gösterimi, mobil uyum, koyu/açık tema

19 Aralık 2026 güncellemesi: iç notlar ziyaretçi metniyle değiştirildi, gizlilik sayfası (#privacy), iletişim e-postası, basın kiti indirmeleri, paylaşım önizlemesi (og-image), robots.txt eklendi. Veritabanı düzeltmesi: `supabase/2026-12-19-fix-public-read.sql`.

19 Aralık 2026 (2) güncellemesi: bülten kaydı (açık onaylı), demo sayfası, tarayıcıda mini temizlik oyunu (#play), yol haritası (#roadmap), galeri, önce/sonra kaydırıcısı, fragman, Steam/itch.io/Discord yerleri (adres girilince görünür) ve yönetim paneli (#admin). Kod: `assets/site.js` (dil, menü, mini oyun), `assets/app.js` (Supabase), `assets/admin.js` (panel). Veritabanı: `supabase/2026-12-19-features-admin.sql`. Ziyaret sayımı çerezsizdir, yalnızca günlük toplam tutar.

25 Aralık 2026 güncellemesi: yeni tasarım (Atölye renkleri), yükleme ekranı, tek dil gösterimi (`?lang=tr` / `?lang=en`), yorumlar sayfası (#comments, `assets/yorum.js`), taslak yol haritası (`assets/app.js` içinde `RM_DEFAULT`), basın kiti (`assets/basin/`), demo koşulları (#terms), çerez notu. Yorumların veritabanı: `supabase/2026-12-25-comments.sql` (elle uygulanır; uygulanana kadar sayfa "çok yakında" yazar). Önizlemede `?ornek=1` örnek yorumları gösterir, asıl sitede çalışmaz.

25 Aralık 2026 (2) güncellemesi: yorum e-postaları. Gönderen `supabase/functions/yorum-eposta` (Google Workspace SMTP, destek@yilmazstudio.com), veritabanı `supabase/2026-12-25-comment-emails.sql`. Şifre yalnız Supabase > Edge Functions > Secrets içinde `SMTP_PASS` adıyla durur. İşlev kendi yönetici denetimini yapar (`verify_jwt` kapalı).

28 Aralık 2026 (Kalfa, taslak): ilk sayfa veritabanı/font beklemeden açılır; önce/sonra görselleri doğrudan HTML'de yüklenir; temel TR/EN SEO başlıkları ve demo bağlantısının doğrulanamadığı durumda uyarı eklendi. Güncel ve geri çekilen indirme ayarı ile dil değişimi için `node tests/site-settings-smoke.cjs` (canlı servise bağlanmaz).

Eski notlar (bir kısmı artık tamam):
- Giriş, hesap, admin/editör rolleri, 2 aşamalı doğrulama
- Admin paneli, duyuru/günlük, sürüm geçmişi, medya yükleme
- Geri bildirim formu (gönderim kapalı, kaydedecek veri tabanı yok)
- Analitik, basın kiti indirmeleri, gizlilik politikası, topluluk kuralları
- Veri tabanı ve dosya deposu (planlanan: Supabase)

## Yerelde açma
`index.html` dosyasına çift tıklayın. Kurulum gerekmez.

## Cloudflare Pages ayarları (GitHub deposuna bağlarken)
- Framework preset: None
- Build command: boş bırakın
- Build output directory: `/`

## Önemli
Gizli anahtarları (örn. Supabase service_role) asla bu depoya veya `index.html` içine yazmayın.
