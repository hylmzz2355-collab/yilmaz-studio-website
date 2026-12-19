# Yılmaz Studio sitesi (önizleme v0.1)

**Proje kökü: bu `yilmaz-studio` klasörü.** `index.html` doğrudan kökte olmalı.

## Klasör yapısı
- `index.html`: tüm site (TR/EN, menü, sayfalar). Hash ile sayfa değiştirir (`#games`, `#press` ...).
- `assets/`: logolar (`logo-main.png`, `logo-icon.png`, `logo-wordmark.png`). Orijinal dosyalardır, değiştirilmedi.
- `.gitignore`: gizli dosyaların (`.env`) GitHub'a gitmesini engeller.

## Durum

Çalışıyor:
- TR | EN dil seçici (seçim tarayıcıda saklanır), menü, sayfa gezinmesi
- Dust & Relic sayfası (yalnızca bildirilen bilgiler), gerçek YouTube/Instagram bağlantıları
- Logoların gösterimi, mobil uyum, koyu/açık tema

19 Aralık 2026 güncellemesi: iç notlar ziyaretçi metniyle değiştirildi, gizlilik sayfası (#privacy), iletişim e-postası, basın kiti indirmeleri, paylaşım önizlemesi (og-image), robots.txt eklendi. Veritabanı düzeltmesi: `supabase/2026-12-19-fix-public-read.sql`.

Henüz eksik:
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
