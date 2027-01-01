// Yılmaz Studio: Supabase'e bağlanan parçalar (sayaç, bülten, içerik, geri bildirim, giriş).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db = createClient("https://rfvlbfiufpsupmwiwprp.supabase.co", "sb_publishable_-9qaEhJuCiDotvczaGrTjQ_iGYKf-3m");
import * as yorum from "./yorum.js?v=13";
const YS = window.YS; YS.db = db;
const $ = (id) => document.getElementById(id);
const t = (tr, en) => YS.t(tr, en);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mediaUrl = (path) => db.storage.from("studio-media").getPublicUrl(path).data.publicUrl;
YS.mediaUrl = mediaUrl;
const isHttps = (u) => typeof u === "string" && /^https:\/\/[^\s"<>]+$/.test(u);

// ---------- Çerezsiz sayaç: yalnızca günlük toplamlar, kimlik ya da IP yok ----------
const noTrack = () => { try { return localStorage.getItem("ys_notrack") === "1"; } catch (e) { return false; } };
function track(kind, key) { if (noTrack()) return; db.rpc("track_hit", { p_kind: kind, p_key: key }).then(() => {}, () => {}); }
YS.track = track;
document.addEventListener("ys:track", (e) => track(e.detail[0], e.detail[1]));
(function visit() {
  let src = "direct";
  try {
    if (document.referrer) {
      const h = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (h === location.hostname.replace(/^www\./, "")) return;
      if (/(^|\.)(google|bing|yandex|duckduckgo|yahoo|ecosia|baidu|brave)\./.test(h)) src = "search";
      else if (/(^|\.)(youtube|youtu|instagram|facebook|fb|twitter|x|t|tiktok|reddit|discord|discordapp|linkedin|threads|whatsapp|telegram)\.|^t\.co$|^x\.com$/.test(h)) src = "social";
      else src = "other";
    }
  } catch (e) { src = "other"; }
  track("visit", src);
})();
const SKIP_VIEW = ["account", "admin"];
function onRoute(page) { if (!SKIP_VIEW.includes(page)) track("view", page); loadForPage(page); }
document.addEventListener("ys:route", (e) => onRoute(e.detail));

document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[data-track],a[data-download]");
  if (!a) return;
  if (a.dataset.download) track("download", a.dataset.download); else track("click", a.dataset.track);
}, true);

// ---------- Site ayarları: mağaza bağlantıları, demo, fragman, önce/sonra ----------
let settings = {};
let settingsLoaded = false;
let settingsRequest = 0;
function settingsStatus(ok) {
  YS.settingsVerified = ok;
  const status = $("demo-status");
  if (status) status.hidden = ok;
}
async function loadSettings() {
  const request = ++settingsRequest;
  try {
    const { data, error } = await db.from("site_settings").select("key,value");
    if (request !== settingsRequest) return;
    if (error || !Array.isArray(data)) { settingsStatus(false); return; }
    settings = Object.fromEntries(data.map((r) => [r.key, r.value]));
    settingsLoaded = true;
    renderSettings();
    settingsStatus(true);
  } catch {
    if (request === settingsRequest) settingsStatus(false);
  }
}
function renderSettings() {
  // Demo sayfasında tek durum: bağlantı girildiyse indirme, yoksa "haber al"
  const demoReady = isHttps(settings.demo_url);
  if (demoReady && !$("demo-ready")) $("demo-soon").after($("demo-ready-tpl").content.cloneNode(true));
  if (!demoReady) $("demo-ready")?.remove();
  $("demo-soon").hidden = demoReady;
  document.querySelectorAll("[data-demo-chip]").forEach((c) => { c.textContent = demoReady ? t("Demo çıktı", "Demo out now") : t("Demo: 4 Ocak 2027", "Demo: 4 January 2027"); });
  document.querySelectorAll("[data-demo-btn]").forEach((c) => { c.textContent = demoReady ? t("Demoyu indir", "Download the demo") : t("Demo çıkınca haber al", "Get notified about the demo"); });
  document.querySelectorAll("a[data-setting]").forEach((a) => {
    const v = settings[a.dataset.setting];
    if (isHttps(v)) { a.href = v; a.hidden = false; } else { a.removeAttribute("href"); a.hidden = true; }
  });
  document.querySelectorAll("[data-text]").forEach((s) => { s.textContent = settings[s.dataset.text] || ""; });
  document.querySelectorAll("[data-if]").forEach((s) => { s.hidden = !settings[s.dataset.if]; });
  // Mağaza düğmeleri
  document.querySelectorAll("[data-stores]").forEach((box) => {
    box.textContent = "";
    if (isHttps(settings.steam_url)) { const a = el("a", "btn steam", t("Steam'de istek listesine ekle", "Wishlist on Steam")); a.href = settings.steam_url; a.target = "_blank"; a.rel = "noopener"; a.dataset.track = "steam"; box.append(a); } else { const s = el("span", "btn steam off", t("Steam sayfası yakında", "Steam wishlist coming soon")); s.setAttribute("aria-disabled", "true"); box.append(s); }
    if (isHttps(settings.itch_url)) { const a = el("a", "btn itch", t("itch.io'da gör", "View on itch.io")); a.href = settings.itch_url; a.target = "_blank"; a.rel = "noopener"; a.dataset.track = "itch"; box.append(a); }
  });
  // Fragman (YouTube çerezsiz oynatıcı)
  const tb = $("trailer-box");
  if (settings.trailer_youtube && /^[A-Za-z0-9_-]{11}$/.test(settings.trailer_youtube)) {
    if (!tb.firstChild) { const f = document.createElement("iframe"); f.src = "https://www.youtube-nocookie.com/embed/" + settings.trailer_youtube; f.title = YS.gameName(); f.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"; f.loading = "lazy"; f.referrerPolicy = "strict-origin-when-cross-origin"; tb.append(f); }
    tb.hidden = false; $("game-cover").hidden = true;
  } else { tb.hidden = true; $("game-cover").hidden = false; }
  applyName();
  setupCountdown();
  if (settings.before_image && settings.after_image) YS.beforeAfter(mediaUrl(settings.before_image), mediaUrl(settings.after_image));
}
document.addEventListener("ys:lang", () => { if (settingsLoaded) renderSettings(); });

// ---------- Galeri ----------
async function loadGallery() {
  const { data } = await db.from("media_assets").select("file_path,title,caption_tr,caption_en,sort,created_at").eq("in_gallery", true).eq("is_public", true).order("sort").order("created_at", { ascending: false });
  const list = (data || []).filter((m) => /\.(png|jpe?g|webp|gif)$/i.test(m.file_path));
  [["gallery", "gallery-section"], ["press-gallery", null]].forEach(([id, sec]) => {
    const box = $(id); if (!box) return; box.textContent = "";
    list.forEach((m) => {
      const fig = el("figure"); const img = new Image(); img.src = mediaUrl(m.file_path); img.loading = "lazy";
      const cap = t(m.caption_tr || "", m.caption_en || m.caption_tr || ""); img.alt = cap || m.title || YS.gameName();
      img.onclick = () => YS.lightbox(img.src, img.alt); fig.append(img);
      if (cap) fig.append(el("figcaption", null, cap));
      if (id === "press-gallery") { const a = el("a", "dl", t("Tam boy indir", "Download full size")); a.href = img.src; a.target = "_blank"; a.rel = "noopener"; fig.append(a); }
      box.append(fig);
    });
    box.hidden = !list.length;
  });
  $("press-art-note").hidden = true;
}

// ---------- Duyurular ve günlükler ----------
const fmtDate = (d) => new Date(d).toLocaleDateString(document.documentElement.lang === "en" ? "en-GB" : "tr-TR", { day: "numeric", month: "long", year: "numeric" });
function renderPost(p) {
  const a = el("article", "card post");
  if (p.cover_path) { const img = new Image(); img.className = "cov"; img.src = mediaUrl(p.cover_path); img.alt = ""; img.loading = "lazy"; a.append(img); }
  a.append(el("p", "meta", fmtDate(p.published_at || p.created_at)));
  a.append(el("h3", null, t(p.title_tr, p.title_en || p.title_tr)));
  const summary = t(p.summary_tr || "", p.summary_en || p.summary_tr || "");
  if (summary) a.append(el("p", "small", summary));
  const body = el("div", "body"); const text = t(p.body_tr, p.body_en || p.body_tr) || "";
  text.split(/\n\s*\n/).forEach((para) => { if (para.trim()) body.append(el("p", null, para.trim())); });
  if (text.length > 420) {
    body.hidden = true; const b = el("button", "more", t("Devamını oku", "Read more")); b.type = "button";
    b.onclick = () => { body.hidden = !body.hidden; b.textContent = body.hidden ? t("Devamını oku", "Read more") : t("Kapat", "Close"); };
    a.append(body, b);
  } else a.append(body);
  return a;
}
async function loadPosts(kind, target) {
  const box = $(target); if (!box) return;
  const { data, error } = await db.from("posts").select("id,title_tr,title_en,summary_tr,summary_en,body_tr,body_en,cover_path,published_at,created_at").eq("kind", kind).eq("published", true).order("published_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(target === "latest-announcements" ? 3 : 50);
  const sec = target === "latest-announcements" ? $("latest-section") : null;
  if (error || !data?.length) {
    if (sec) { sec.hidden = true; return; }
    box.textContent = error ? t("İçerik şu an yüklenemedi. Lütfen daha sonra tekrar dene.", "Content could not be loaded. Please try again later.") : (kind === "devlog" ? t("İlk geliştirme günlüğü yakında burada. Bültene kaydolursan yeni günlükleri kaçırmazsın.", "The first devlog is coming soon. Sign up below so you don't miss new ones.") : t("Henüz yayımlanmış duyuru yok. Haberler için YouTube ve Instagram hesaplarımızı takip edebilirsin.", "No announcements yet. Follow us on YouTube and Instagram for news."));
    return;
  }
  if (sec) sec.hidden = false;
  box.replaceChildren(...data.map(renderPost));
}

// ---------- Yol haritası ----------
// Panelde yayımlanmış madde yoksa bu taslak görünür. Tarihler hedeftir.
const RM_DEFAULT = [
  { status: "done", when_tr: "2026", when_en: "2026", title_tr: "Dükkânın temelleri", title_en: "The foundations of the shop", body_tr: "Temizlik, onarım, müşteriler, sokak, Türkçe ve İngilizce seslendirme.", body_en: "Cleaning, repairs, customers, the street, and voices in Turkish and English." },
  { status: "in_progress", when_tr: "4 Ocak 2027", when_en: "4 January 2027", title_tr: "Demo", title_en: "Demo", body_tr: "İlk 7 seviye, 16 iş. Bu sitede ve itch.io'da ücretsiz.", body_en: "The first 7 levels, 16 jobs. Free on this site and on itch.io." },
  { status: "planned", when_tr: "Ocak 2027", when_en: "January 2027", title_tr: "Demo güncellemesi", title_en: "Demo update", body_tr: "Yorumlarda yazılan sorunların düzeltmeleri ve seçilen öneriler.", body_en: "Fixes for problems reported in the comments, and selected suggestions." },
  { status: "planned", when_tr: "Şubat 2027", when_en: "February 2027", title_tr: "Steam sayfası ve beta", title_en: "Steam page and beta", body_tr: "Steam'de istek listesi açılır. 30 seviyenin tamamı beta testçileriyle denenir.", body_en: "Wishlisting opens on Steam. All 30 levels are tried with beta testers." },
  { status: "planned", when_tr: "Mart 2027 ortası", when_en: "Mid-March 2027", title_tr: "Tam sürüm", title_en: "Full version", body_tr: "30 seviyenin tamamı Steam'de.", body_en: "All 30 levels on Steam." },
];
async function loadRoadmap() {
  const box = $("roadmap-list"); if (!box) return;
  let { data, error } = await db.from("roadmap_items").select("title_tr,title_en,body_tr,body_en,when_tr,when_en,status,sort").eq("published", true).order("sort").order("created_at");
  box.textContent = "";
  if (error || !data?.length) data = RM_DEFAULT;
  const label = { planned: t("Planlandı", "Planned"), in_progress: t("Üzerinde çalışıyoruz", "In progress"), done: t("Tamamlandı", "Done") };
  data.forEach((r) => {
    const li = el("li", r.status);
    const when = t(r.when_tr || "", r.when_en || r.when_tr || "");
    if (when) li.append(el("span", "when", when));
    li.append(el("h3", null, t(r.title_tr, r.title_en || r.title_tr)));
    const body = t(r.body_tr || "", r.body_en || r.body_tr || ""); if (body) li.append(el("p", null, body));
    li.append(el("span", "chip" + (r.status === "done" ? " done" : r.status === "in_progress" ? " warn" : ""), label[r.status]));
    box.append(li);
  });
}

// ---------- Demo geri sayımı (panelden açılır) ----------
let cdTimer = null;
function setupCountdown() {
  clearInterval(cdTimer);
  const on = settings.countdown_on === "1" && /^\d{4}-\d{2}-\d{2}$/.test(settings.demo_date || "") && !isHttps(settings.demo_url);
  const target = on ? new Date(settings.demo_date + "T00:00:00+03:00").getTime() : 0;
  if (on && !document.querySelector("[data-countdown]")) $("cd-place").append($("cd-tpl").content.cloneNode(true));
  const boxes = document.querySelectorAll("[data-countdown]"), line = document.querySelector("[data-countdown-line]");
  const tick = () => {
    const left = target - Date.now();
    const show = on && left > 0;
    boxes.forEach((b) => { b.hidden = !show; });
    if (line) line.hidden = !show;
    if (!show) { clearInterval(cdTimer); return; }
    const d = Math.floor(left / 864e5), hh = Math.floor(left % 864e5 / 36e5), mm = Math.floor(left % 36e5 / 6e4);
    document.querySelectorAll("[data-cd=d]").forEach((e) => { e.textContent = d; });
    document.querySelectorAll("[data-cd=h]").forEach((e) => { e.textContent = hh; });
    document.querySelectorAll("[data-cd=m]").forEach((e) => { e.textContent = mm; });
    if (line) { line.textContent = ""; const a = el("a", null, t("Demoya " + d + " gün kaldı", d + " days until the demo")); a.href = "#demo"; line.append(a); }
  };
  tick(); if (on) cdTimer = setInterval(tick, 30000);
}

// ---------- SSS (panelden yönetilir) ----------
async function loadFaq() {
  const { data } = await db.from("faq_items").select("q_tr,q_en,a_tr,a_en,sort").eq("published", true).order("sort").order("created_at");
  const list = data || [];
  document.querySelectorAll("[data-faq]").forEach((box) => {
    box.textContent = "";
    list.forEach((f) => {
      const d = el("details"); d.append(el("summary", null, t(f.q_tr, f.q_en || f.q_tr)), el("p", null, t(f.a_tr, f.a_en || f.a_tr)));
      box.append(d);
    });
  });
  document.querySelectorAll("[data-faq-wrap]").forEach((w) => { w.hidden = !list.length; });
}
document.addEventListener("ys:lang", () => loadFaq());

const loaded = {};
function applyName() { const n = (settings.game_name || "").trim(); if (n) YS.setGameName(n); }
function loadForPage(page) {
  if (page === "news") loadPosts("announcement", "news-posts");
  if (page === "devlogs") loadPosts("devlog", "devlog-posts");
  if (page === "roadmap") loadRoadmap();
  if ((page === "mendery" || page === "press") && !loaded.gallery) { loaded.gallery = true; loadGallery(); }
  if (page === "unsubscribe") unsubscribe();
  if (page === "admin") openAdmin();
  if (page === "comments") yorum.show();
  if (page === "account") yorum.account();
}
document.addEventListener("ys:lang", () => loadForPage(YS.page));

// ---------- Bülten ----------
const CONSENT_VERSION = "v1-2026-12-19";
document.querySelectorAll("form.nl-form").forEach((f) => f.addEventListener("submit", async (e) => {
  e.preventDefault();
  const st = f.querySelector("[role=status]"), btn = f.querySelector("button");
  const email = f.email.value.trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { st.textContent = t("Geçerli bir e-posta adresi yaz.", "Please enter a valid email address."); return; }
  if (!f.consent.checked) { st.textContent = t("Kaydolmak için onay kutusunu işaretlemelisin.", "Please tick the consent box to sign up."); return; }
  btn.disabled = true;
  const { data, error } = await db.rpc("subscribe_newsletter", { p_email: email, p_lang: document.documentElement.lang === "en" ? "en" : "tr", p_consent: true, p_consent_version: CONSENT_VERSION });
  btn.disabled = false;
  if (error || data !== "ok") { st.textContent = t("Kaydedilemedi; lütfen tekrar dene.", "Could not sign you up; please try again."); return; }
  st.textContent = t("Teşekkürler! Demo çıktığında sana haber vereceğiz.", "Thanks! We'll let you know when the demo is out.");
  f.reset(); track("event", "newsletter_signup");
}));

async function unsubscribe() {
  const y = YS.params().y, spans = document.querySelectorAll("#p-unsubscribe h1 span");
  if (spans.length === 2) { spans[0].textContent = y ? "Yorum e-postaları" : "Bülten aboneliği"; spans[1].textContent = y ? "Comment emails" : "Newsletter subscription"; }
  if (y) { // yorum e-postasındaki "kapat" bağlantısı
    const { data, error } = /^[0-9a-f-]{36}$/i.test(y) ? await db.rpc("stop_comment_emails", { p_token: y }) : { data: false };
    $("unsub-status").textContent = error ? t("Şu an işlem yapılamadı; lütfen daha sonra tekrar dene.", "Something went wrong; please try again later.") : data ? t("Yorum e-postaların kapatıldı. Yanıtları sitedeki zilde görmeye devam edersin.", "Comment emails are turned off. You will still see replies under the bell on the site.") : t("Bağlantı geçersiz. Kapatmak için destek@yilmazstudio.com adresine yazabilirsin.", "This link is not valid. To turn them off, email destek@yilmazstudio.com.");
    return;
  }
  const tok = YS.params().t, st = $("unsub-status");
  if (!tok || !/^[0-9a-f-]{36}$/i.test(tok)) { st.textContent = t("Bağlantı geçersiz. Çıkmak için destek@yilmazstudio.com adresine yazabilirsin.", "This link is not valid. To unsubscribe, email destek@yilmazstudio.com."); return; }
  const { data, error } = await db.rpc("unsubscribe_newsletter", { p_token: tok });
  st.textContent = error ? t("Şu an işlem yapılamadı; lütfen daha sonra tekrar dene.", "Something went wrong; please try again later.") : data ? t("Bülten aboneliğin iptal edildi. Artık e-posta göndermeyeceğiz.", "You have been unsubscribed. We won't email you again.") : t("Bu adres zaten abonelikten çıkmış.", "This address is already unsubscribed.");
}

// ---------- Geri bildirim (giriş gerekir) ----------
let signedIn = false, fbSent = false;
function feedbackView() { $("fb-need").hidden = signedIn; $("fb-done").hidden = !signedIn || !fbSent; $("feedback-form").hidden = !signedIn || fbSent; }
$("fb-again")?.addEventListener("click", () => { fbSent = false; feedbackView(); $("fb-message").focus(); });
$("feedback-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = e.submitter || e.target.querySelector("button"); const st = $("feedback-status");
  if ($("fb-website").value) { st.textContent = t("Geri bildirimin gönderildi. Teşekkürler.", "Your feedback was sent. Thank you."); return; }
  b.disabled = true;
  const { error } = await db.from("feedback").insert({ category: $("fb-category").value, message: $("fb-message").value.trim(), pc_specs: $("fb-specs").value.trim() || null, contact_email: $("fb-email").value.trim() || null });
  st.textContent = error ? t("Gönderilemedi. Yazdıkların duruyor; lütfen tekrar dene ya da destek@yilmazstudio.com adresine yaz.", "Could not send. Your text is still here; please try again or email destek@yilmazstudio.com.") : "";
  if (!error) { e.target.reset(); track("event", "feedback_sent"); fbSent = true; feedbackView(); $("fb-done").scrollIntoView({ block: "center" }); }
  b.disabled = false;
});

// ---------- İş birliği başvurusu (giriş gerekmez) ----------
const bzView = (sent) => { $("bz-done").hidden = !sent; $("business-form").hidden = sent; };
$("bz-again")?.addEventListener("click", () => { bzView(false); $("bz-message").focus(); });
$("business-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = e.submitter || e.target.querySelector("button"), st = $("bz-status"), v = (k) => $("bz-" + k).value.trim();
  b.disabled = true; st.textContent = t("Gönderiliyor...", "Sending...");
  const { error } = await db.functions.invoke("is-birligi", { body: { name: v("name"), email: v("email"), platform: v("platform"), link: v("link"), followers: v("followers"), kind: v("kind"), message: v("message"), website: v("website"), consent: $("bz-consent").checked, lang: document.documentElement.lang === "en" ? "en" : "tr" } });
  const code = error?.context?.status;
  st.textContent = !error ? "" : code === 429 ? t("Şu anda çok fazla başvuru var. Yazdıkların duruyor; yarın tekrar dene ya da destek@yilmazstudio.com adresine yaz.", "There are too many requests right now. Your text is still here; please try again tomorrow or email destek@yilmazstudio.com.")
    : code === 400 ? t("Bazı alanlar eksik ya da hatalı. E-posta adresini, kanal bağlantısını ve mesajını (en az 10 karakter) kontrol et.", "Some fields are missing or wrong. Check your email address, channel link and message (at least 10 characters).")
    : t("Gönderilemedi. Yazdıkların duruyor; lütfen tekrar dene ya da destek@yilmazstudio.com adresine yaz.", "Could not send. Your text is still here; please try again or email destek@yilmazstudio.com.");
  if (!error) { e.target.reset(); track("event", "business_sent"); bzView(true); $("bz-done").scrollIntoView({ block: "center" }); }
  b.disabled = false;
});

// ---------- Hesaplar: isteğe bağlı kayıt ve giriş (e-posta/şifre, Google) ----------
const say = (id, m) => { const x = $(id); if (x) x.textContent = m; };
const initialHref = location.href;
const cameFromAuth = /access_token=|[?&]code=|type=signup|type=recovery|type=magiclink/.test(initialHref);
let recoveryMode = /type=recovery/.test(initialHref);
const authErr = (error) => {
  const m = (error && error.message) || "";
  if (/Invalid login credentials/i.test(m)) return t("E-posta ya da şifre hatalı.", "Wrong email or password.");
  if (/Email not confirmed/i.test(m)) return t("E-posta adresini henüz doğrulamadın. Gelen kutundaki bağlantıya tıkla.", "Please confirm your email first using the link in your inbox.");
  if (/already registered/i.test(m)) return t("Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.", "An account with this email already exists. Try signing in.");
  if (/Signups not allowed/i.test(m)) return t("Şu an yeni kayıt alınmıyor.", "Sign-ups are closed right now.");
  if (/provider is not enabled/i.test(m)) return t("Google ile giriş şu an kullanılamıyor.", "Google sign-in is not available right now.");
  if (/rate limit/i.test(m)) return t("Çok fazla deneme yapıldı; biraz sonra tekrar dene.", "Too many attempts; please try again later.");
  if (/Password should be/i.test(m)) return t("Şifre yeterince güçlü değil; daha uzun ve harf ile rakam içeren bir şifre dene.", "That password is too weak; try a longer one with letters and numbers.");
  return t("Bir sorun oluştu: ", "Something went wrong: ") + m;
};
let authMode = "in";
document.querySelectorAll("#acc-out [data-mode]").forEach((b) => b.addEventListener("click", () => {
  authMode = b.dataset.mode;
  document.querySelectorAll("#acc-out [data-mode]").forEach((o) => o.setAttribute("aria-selected", String(o === b)));
  $("name-row").hidden = authMode !== "up";
  document.querySelector("#auth-submit .m-in").hidden = authMode !== "in";
  document.querySelector("#auth-submit .m-up").hidden = authMode !== "up";
  $("auth-password").autocomplete = authMode === "up" ? "new-password" : "current-password";
  say("auth-status", "");
}));
$("auth-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("auth-email").value.trim(), password = $("auth-password").value, btn = $("auth-submit");
  if (password.length < 8) return say("auth-status", t("Şifre en az 8 karakter olmalı.", "Password must be at least 8 characters."));
  btn.disabled = true;
  if (authMode === "up") {
    const name = $("auth-name").value.trim().slice(0, 60);
    const { data, error } = await db.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + "/", data: name ? { display_name: name } : {} } });
    btn.disabled = false;
    if (error) return say("auth-status", authErr(error));
    track("event", "signup");
    if (data.session) { location.hash = "#account"; return; }
    say("auth-status", t("Neredeyse tamam! " + email + " adresine bir doğrulama bağlantısı gönderdik. Bağlantıya tıklayınca hesabın açılır (spam klasörüne de bak).", "Almost done! We sent a confirmation link to " + email + ". Click it to activate your account (check spam too)."));
  } else {
    const { error } = await db.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    if (error) return say("auth-status", authErr(error));
    say("auth-status", "");
    if (await role() === "admin" && YS.page === "account" && !localStorage.getItem("ys_next")) location.hash = "#admin";
  }
});
$("google-btn")?.addEventListener("click", async () => {
  const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/" } });
  if (error) say("auth-status", authErr(error));
});
$("forgot-password")?.addEventListener("click", async () => {
  const email = $("auth-email").value.trim(); if (!email) return say("auth-status", t("Önce e-posta adresini yaz.", "Enter your email first."));
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" });
  say("auth-status", error ? authErr(error) : t("Şifre yenileme bağlantısı gönderildi; gelen kutunu ve spam klasörünü kontrol et.", "We sent a password reset link; check your inbox and spam folder."));
});
$("save-new-password")?.addEventListener("click", async () => {
  const password = $("new-password").value; if (password.length < 8) return say("recovery-status", t("Şifre en az 8 karakter olmalı.", "Password must be at least 8 characters."));
  const { error } = await db.auth.updateUser({ password });
  say("recovery-status", error ? authErr(error) : t("Şifren güncellendi.", "Your password was updated."));
  if (!error) { recoveryMode = false; setTimeout(refreshAuth, 1200); }
});
$("sign-out")?.addEventListener("click", async () => { await db.auth.signOut(); location.hash = "#home"; location.reload(); });

async function role() {
  const { data: { user } } = await db.auth.getUser(); if (!user) return null;
  const { data } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return data?.role || "member";
}
YS.role = role;

// Hesabım
const FB_STATUS_PUBLIC = { new: ["Alındı", "Received"], reviewing: ["İnceleniyor", "Being reviewed"], resolved: ["Çözüldü", "Resolved"], closed: ["Kapatıldı", "Closed"] };
const FB_CAT_PUBLIC = { bug: ["Hata", "Bug"], suggestion: ["Öneri", "Suggestion"], other: ["Diğer", "Other"] };
async function loadAccount(user) {
  $("acc-email").textContent = t("Giriş yapılan hesap: ", "Signed in as: ") + (user.email || "");
  const { data: prof } = await db.from("profiles").select("display_name,beta_tester").eq("id", user.id).maybeSingle();
  $("profile-name").value = prof?.display_name || "";
  $("beta-toggle").checked = !!prof?.beta_tester;
  say("beta-status", prof?.beta_tester ? t("Beta testçisi listesindesin.", "You are on the beta tester list.") : "");
  const { data: nl } = await db.rpc("my_newsletter_status");
  $("nl-toggle").checked = nl === "active";
  const { data: reps } = await db.from("feedback").select("category,message,status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  const box = $("my-reports"); box.textContent = "";
  if (!reps?.length) { box.append(el("p", "small", t("Hesabınla gönderdiğin bir bildirim yok.", "You haven't sent any reports while signed in."))); return; }
  reps.forEach((r) => {
    const d = el("div", "fb-item");
    const head = el("div");
    head.append(el("span", "chip", t(...(FB_CAT_PUBLIC[r.category] || [r.category, r.category]))), el("span", "chip" + (r.status === "resolved" ? " done" : r.status === "new" ? "" : " warn"), t(...(FB_STATUS_PUBLIC[r.status] || [r.status, r.status]))), el("span", "small", new Date(r.created_at).toLocaleDateString(document.documentElement.lang === "en" ? "en-GB" : "tr-TR")));
    d.append(head, el("div", "msg", r.message.length > 400 ? r.message.slice(0, 400) + "…" : r.message));
    box.append(d);
  });
}
$("profile-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { data: { user } } = await db.auth.getUser(); if (!user) return;
  const { error } = await db.from("profiles").update({ display_name: $("profile-name").value.trim().slice(0, 60) || null }).eq("id", user.id);
  say("profile-status", error ? authErr(error) : t("Kaydedildi.", "Saved."));
});
$("beta-toggle")?.addEventListener("change", async (e) => {
  const { data: { user } } = await db.auth.getUser(); if (!user) return;
  const on = e.target.checked;
  const { error } = await db.from("profiles").update({ beta_tester: on }).eq("id", user.id);
  if (error) { e.target.checked = !on; return say("beta-status", authErr(error)); }
  if (on) track("event", "beta_join");
  say("beta-status", on ? t("Beta testçisi listesine eklendin. Test sürümü hazır olunca hesabındaki e-postaya yazacağız.", "You're on the beta tester list. We'll email you when a test build is ready.") : t("Beta testçisi listesinden çıktın.", "You left the beta tester list."));
});
$("nl-toggle")?.addEventListener("change", async (e) => {
  const on = e.target.checked;
  const { data, error } = await db.rpc("set_my_newsletter", { p_on: on, p_lang: document.documentElement.lang === "en" ? "en" : "tr" });
  if (error || data !== "ok") { e.target.checked = !on; return say("nl-status", data === "unconfirmed" ? t("Önce e-posta adresini doğrulamalısın.", "Please confirm your email first.") : t("Kaydedilemedi; lütfen tekrar dene.", "Could not save; please try again.")); }
  if (on) track("event", "newsletter_signup");
  say("nl-status", on ? t("Bülten aboneliğin açık.", "You're subscribed.") : t("Bülten aboneliğin kapatıldı.", "You're unsubscribed."));
});
$("delete-account")?.addEventListener("click", async () => {
  const v = $("delete-confirm").value.trim(), en = document.documentElement.lang === "en";
  if (en ? v.toUpperCase() !== "DELETE" : !["SİL", "SIL"].includes(v.toLocaleUpperCase("tr"))) return say("delete-status", t("Onaylamak için kutuya SİL yaz.", "Type DELETE in the box to confirm."));
  $("delete-account").disabled = true;
  const { data, error } = await db.rpc("delete_my_account");
  if (error || data !== "ok") { $("delete-account").disabled = false; return say("delete-status", data === "staff" ? t("Yönetici hesabı buradan silinemez.", "Staff accounts can't be deleted here.") : t("Hesap silinemedi; lütfen tekrar dene ya da destek@yilmazstudio.com adresine yaz.", "Could not delete the account; try again or email destek@yilmazstudio.com.")); }
  await db.auth.signOut(); YS.toast(t("Hesabın ve verilerin silindi.", "Your account and data were deleted.")); location.hash = "#home"; setTimeout(() => location.reload(), 1500);
});

async function refreshAuth() {
  const { data: { user } } = await db.auth.getUser();
  $("acc-recovery").hidden = !(recoveryMode && user);
  $("acc-out").hidden = !!user;
  $("acc-in").hidden = !user || (recoveryMode && !!user);
  document.querySelectorAll("#acct-link [lang=tr]").forEach((s) => { s.textContent = user ? "Hesabım" : "Giriş yap"; });
  document.querySelectorAll("#acct-link [lang=en]").forEach((s) => { s.textContent = user ? "My account" : "Sign in"; });
  $("fb-account-hint").hidden = !user;
  const r = user ? await role() : null;
  const isAdmin = r === "admin";
  // Yönetim bağlantıları sayfanın kendisinde yok; yalnız yönetici girince eklenir
  $("admin-nav")?.remove(); $("admin-entry").textContent = "";
  if (isAdmin) {
    const n = el("a", null, "Yönetim paneli "); n.id = "admin-nav"; n.href = "#admin"; const bd = el("span", "badge"); bd.id = "admin-nav-badge"; bd.hidden = true; n.append(bd); $("nv").append(n);
    const g = el("a", "btn", "Yönetim paneline git"); g.href = "#admin"; $("admin-entry").append(g);
  }
  signedIn = !!user; feedbackView();
  await yorum.setUser(user); yorum.account();
  YS.isAdmin = isAdmin;
  if (user && !recoveryMode) loadAccount(user);
  if (isAdmin) badge();
  const next = user && !recoveryMode ? YS.takeNext() : null;
  if (next) { YS.authRedirected = true; location.hash = "#" + next; }
  if (user && cameFromAuth && !YS.authRedirected) { YS.authRedirected = true; if (YS.page !== "account") location.hash = "#account"; }
  if (YS.page === "admin") openAdmin();
}
db.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") { recoveryMode = true; location.hash = "#account"; } setTimeout(refreshAuth, 0); });
async function badge() {
  const { count } = await db.from("feedback").select("id", { count: "exact", head: true }).eq("status", "new");
  const { data: cc } = await db.rpc("admin_comment_counts");   // yorum tablosu kurulmadıysa boş döner
  const n = (count || 0) + (cc?.[0] ? cc[0].pending + cc[0].fresh : 0);
  const b = $("admin-nav-badge"); if (b) { b.textContent = n || ""; b.hidden = !n; }
}
YS.badge = badge;

let adminMod = null;
async function openAdmin() {
  const stEl = $("admin-status");
  const { data: { user } } = await db.auth.getUser();
  if (!user) { stEl.textContent = "Yönetim paneli için giriş yapmalısın."; $("admin-root").textContent = ""; const a = el("a", "btn", "Giriş yap"); a.href = "#account"; $("admin-root").append(a); return; }
  if (await role() !== "admin") { stEl.textContent = "Bu hesabın yönetim paneline erişim yetkisi yok."; $("admin-root").textContent = ""; return; }
  stEl.textContent = "Oturum: " + user.email;
  if (!adminMod) adminMod = await import("./admin.js?v=16");
  adminMod.mount($("admin-root"), { db, YS, mediaUrl, user, refreshSite: () => { loadSettings(); loadFaq(); loaded.gallery = false; } });
}

// Yayımlanmış günlük varsa menüdeki "çok yakında" kalkar
db.from("posts").select("id", { count: "exact", head: true }).eq("kind", "devlog").eq("published", true).then(({ count }) => { document.querySelectorAll("[data-soon=devlog]").forEach((e) => { e.hidden = !!count; }); });

yorum.init({ db, YS, t, el });
Promise.allSettled([loadSettings(), loadFaq(), loadPosts("announcement", "latest-announcements")]);
onRoute(YS.page);
