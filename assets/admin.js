// Yılmaz Studio yönetim paneli. Veriler Supabase RLS ile yalnızca admin rolüne açıktır;
// bu dosya herkese açık olsa da yetkisiz biri hiçbir veriyi okuyamaz ya da değiştiremez.
let ctx, root, tab = "overview", pollTimer = null, lastNew = null, cmNew = 0, rangeDays = 30;

const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "text") e.textContent = v; else if (k === "value") e.value = v; else if (k === "checked") e.checked = !!v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
};
const fmt = (d) => d ? new Date(d).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }) : "-";
const istDay = (offset = 0) => { const d = new Date(Date.now() - offset * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d); };
const toast = (m) => ctx.YS.toast(m);
const sum = (rows) => rows.reduce((a, r) => a + r.hits, 0);

function csv(name, rows) {
  const cell = (v) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const text = "\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const field = (label, input) => h("div", null, h("label", { text: label }), input);

const TABS = [["overview", "Genel bakış"], ["feedback", "Geri bildirimler"], ["business", "İş birliği"], ["comments", "Yorumlar"], ["newsletter", "Bülten"], ["posts", "Duyuru ve günlükler"], ["roadmap", "Yol haritası"], ["faq", "SSS"], ["media", "Galeri ve medya"], ["accounts", "Hesaplar"], ["settings", "Site ayarları"]];

export function mount(el, c) {
  ctx = c; root = el;
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(poll, 60000); poll(true);
  render();
}

async function poll(first) {
  if (ctx.YS.page !== "admin") return;
  const { count } = await ctx.db.from("feedback").select("id", { count: "exact", head: true }).eq("status", "new");
  if (!first && lastNew != null && count > lastNew) { toast("Yeni bir sorun bildirimi ya da geri bildirim geldi."); if (tab === "feedback" || tab === "overview") render(); }
  lastNew = count; ctx.YS.badge();
  const b = root.querySelector("[data-fb-badge]"); if (b) { b.textContent = count || ""; b.hidden = !count; }
  const { data: cc } = await ctx.db.rpc("admin_comment_counts"), n = cc?.[0] ? cc[0].pending + cc[0].fresh : 0;
  if (!first && n > cmNew) { toast("Yeni yorum geldi."); if (tab === "comments") render(); }
  cmNew = n; const cb = root.querySelector("[data-cm-badge]"); if (cb) { cb.textContent = n || ""; cb.hidden = !n; }
}

function render() {
  root.textContent = "";
  const tabs = h("div", { class: "adm-tabs", role: "tablist" }, TABS.map(([k, label]) => h("button", { type: "button", role: "tab", "aria-selected": String(k === tab), onclick: () => { tab = k; render(); } }, label, k === "feedback" ? h("span", { class: "badge", "data-fb-badge": "", hidden: !lastNew }, lastNew || "") : k === "comments" ? h("span", { class: "badge", "data-cm-badge": "", hidden: !cmNew }, cmNew || "") : null)));
  const body = h("div", null, h("p", { class: "small", text: "Yükleniyor…" }));
  root.append(tabs, body);
  ({ overview, feedback, business, comments, newsletter, posts, roadmap, faq, media, accounts, settings })[tab](body).catch((e) => { body.textContent = "Bir hata oluştu: " + (e?.message || e); });
}

// ---------------- Genel bakış ----------------
const PAGE_LABELS = { home: "Ana sayfa", games: "Oyunlarımız", mendery: "Oyun sayfası", demo: "Demo", roadmap: "Yol haritası", news: "Duyurular", devlogs: "Günlükler", press: "Basın kiti", business: "İş birliği", support: "Destek", feedback: "Geri bildirim", about: "Hakkımızda", privacy: "Gizlilik", comments: "Yorumlar", terms: "Demo koşulları", unsubscribe: "Bülten çıkışı", newsletter: "Bülten" };
const SRC_LABELS = { direct: "Doğrudan", search: "Arama motoru", social: "Sosyal medya", other: "Diğer siteler" };
const CLICK_LABELS = { youtube: "YouTube", instagram: "Instagram", discord: "Discord", steam: "Steam", itch: "itch.io", email: "E-posta bağlantısı" };
const DL_LABELS = { demo: "Demo", "logo-main": "Ana logo", "logo-icon": "Simge", "logo-wordmark": "Yazı logosu", "press-zip": "Basın kiti (ZIP)", "creator-zip": "İçerik paketi (ZIP)", "art-key": "Ana görsel", "art-gif": "Kısa GIF" };
const EV_LABELS = { newsletter_signup: "Bülten kaydı", feedback_sent: "Geri bildirim gönderildi", trailer_play: "Fragman oynatma", signup: "Yeni hesap (kayıt formu)", beta_join: "Beta testçisi olan", comment_sent: "Yorum gönderildi", business_sent: "İş birliği başvurusu" };

async function overview(body) {
  const from = istDay(rangeDays - 1);
  const [{ data: rows, error }, fbNew, subs] = await Promise.all([
    ctx.db.from("site_stats_daily").select("day,kind,key,hits").gte("day", from).order("day"),
    ctx.db.from("feedback").select("id", { count: "exact", head: true }).eq("status", "new"),
    ctx.db.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);
  if (error) throw error;
  const by = (kind, key) => rows.filter((r) => r.kind === kind && (key == null || r.key === key));
  const today = istDay(0);
  const kpi = (n, label) => h("div", { class: "kpi" }, h("b", { text: n.toLocaleString("tr-TR") }), h("span", { text: label }));
  let noTrack = false; try { noTrack = localStorage.getItem("ys_notrack") === "1"; } catch (e) {}
  const range = h("select", { onchange: (e) => { rangeDays = +e.target.value; render(); }, style: "width:auto" }, [7, 30, 90].map((d) => h("option", { value: d, selected: d === rangeDays ? "" : null }, "Son " + d + " gün")));

  // Günlük ziyaret grafiği
  const days = []; for (let i = rangeDays - 1; i >= 0; i--) days.push(istDay(i));
  const perDay = Object.fromEntries(days.map((d) => [d, 0])); by("visit").forEach((r) => { if (r.day in perDay) perDay[r.day] += r.hits; });
  const max = Math.max(1, ...Object.values(perDay));
  const bars = h("div", { class: "bars", role: "img", "aria-label": "Günlük ziyaret grafiği" }, days.map((d) => h("div", { style: `height:${(perDay[d] / max) * 100}%`, "data-t": `${d.slice(8, 10)}.${d.slice(5, 7)}: ${perDay[d]} ziyaret` })));

  const table = (title, kind, labels) => {
    const agg = {}; by(kind).forEach((r) => { agg[r.key] = (agg[r.key] || 0) + r.hits; });
    const list = Object.entries(agg).sort((a, b) => b[1] - a[1]);
    return h("div", { class: "card" }, h("h3", { text: title }), list.length ? h("table", { class: "tbl" }, h("tbody", null, list.map(([k, v]) => h("tr", null, h("td", { text: labels[k] || k }), h("td", { class: "n", text: v }))))) : h("p", { class: "small", text: "Bu dönemde kayıt yok." }));
  };

  body.replaceChildren(
    h("div", { class: "inline", style: "justify-content:space-between;flex-wrap:wrap" }, h("div", { class: "inline" }, range),
      h("div", { class: "inline" }, h("button", { class: "btn alt sm", type: "button", onclick: () => csv(`istatistik-${from}-${today}.csv`, [["Gün", "Tür", "Anahtar", "Sayı"], ...rows.map((r) => [r.day, r.kind, r.key, r.hits])]) }, "CSV indir"))),
    h("div", { class: "kpis", style: "margin-top:12px" },
      kpi(sum(by("visit").filter((r) => r.day === today)), "Bugün ziyaret"),
      kpi(sum(by("visit")), "Ziyaret"),
      kpi(sum(by("view")), "Sayfa görüntüleme"),
      kpi(sum(by("click", "youtube")), "YouTube tıklaması"),
      kpi(sum(by("click", "instagram")), "Instagram tıklaması"),
      kpi(sum(by("download", "demo")), "Demo indirme"),
      kpi(fbNew.count || 0, "Yeni bildirim (bekleyen)"),
      kpi(subs.count || 0, "Aktif bülten abonesi")),
    h("div", { class: "card", style: "margin-top:16px" }, h("h3", { text: "Günlük ziyaretler" }), bars, h("p", { class: "small", text: `${days[0]} - ${today} · çubukların üzerine gelince sayı görünür` })),
    h("div", { class: "adm-grid", style: "margin-top:16px" },
      table("En çok açılan sayfalar", "view", PAGE_LABELS), table("Ziyaretçiler nereden geldi", "visit", SRC_LABELS),
      table("Dış bağlantı tıklamaları", "click", CLICK_LABELS), table("İndirmeler", "download", DL_LABELS), table("Etkinlikler", "event", EV_LABELS)),
    h("div", { class: "card", style: "margin-top:16px" },
      h("label", { class: "inline", style: "font-weight:600" }, h("input", { type: "checkbox", checked: noTrack, onchange: (e) => { try { localStorage.setItem("ys_notrack", e.target.checked ? "1" : "0"); } catch (er) {} toast(e.target.checked ? "Bu tarayıcıdaki ziyaretlerin artık sayılmayacak." : "Bu tarayıcıdaki ziyaretlerin yeniden sayılacak."); } }), "Bu tarayıcıdan yaptığım ziyaretleri sayma"),
      h("p", { class: "small", text: "Sayım çerezsizdir: IP adresi ya da kişiyi tanıtan bilgi tutulmaz, yalnızca günlük toplamlar saklanır. Ziyaret, sitenin bir sekmede açılması demektir; aynı kişinin farklı günlerdeki ziyaretleri ayrı sayılır." })));
}

// ---------------- Geri bildirimler ----------------
const FB_STATUS = { new: "Yeni", reviewing: "Okundu", resolved: "Çözüldü", closed: "Kapatıldı" };
const FB_CAT = { bug: "Hata", suggestion: "Öneri", other: "Diğer" };
let fbFilter = "open";
async function feedback(body) {
  let q = ctx.db.from("feedback").select("id,category,message,pc_specs,contact_email,status,user_id,created_at,updated_at").order("created_at", { ascending: false }).limit(500);
  if (fbFilter === "open") q = q.in("status", ["new", "reviewing"]); else if (fbFilter !== "all") q = q.eq("status", fbFilter);
  const { data, error } = await q; if (error) throw error;
  const notes = {};
  if (data.length) { const { data: nd } = await ctx.db.from("feedback_notes").select("feedback_id,note").in("feedback_id", data.map((f) => f.id)); (nd || []).forEach((n) => { notes[n.feedback_id] = n.note; }); }
  data.forEach((f) => { f.admin_note = notes[f.id] || ""; });
  const saveNote = async (id, text) => { const r = text ? await ctx.db.from("feedback_notes").upsert({ feedback_id: id, note: text, updated_at: new Date().toISOString() }) : await ctx.db.from("feedback_notes").delete().eq("feedback_id", id); if (r.error) { toast("Not kaydedilemedi: " + r.error.message); return false; } return true; };
  const filter = h("select", { style: "width:auto", onchange: (e) => { fbFilter = e.target.value; render(); } }, [["open", "Açık olanlar"], ["new", "Yeni"], ["reviewing", "Okundu"], ["resolved", "Çözüldü"], ["closed", "Kapatıldı"], ["all", "Tümü"]].map(([v, l]) => h("option", { value: v, selected: v === fbFilter ? "" : null }, l)));
  const update = async (id, patch) => { const { error } = await ctx.db.from("feedback").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id); if (error) toast("Kaydedilemedi: " + error.message); else { toast("Kaydedildi."); poll(true); } return !error; };
  const items = data.map((f) => {
    const st = h("select", { style: "width:auto" }, Object.entries(FB_STATUS).map(([v, l]) => h("option", { value: v, selected: v === f.status ? "" : null }, l)));
    const note = h("textarea", { rows: 2, maxlength: 2000, placeholder: "Yalnızca senin göreceğin not", value: f.admin_note || "" });
    const mail = f.contact_email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.contact_email) ? h("a", { href: "mailto:" + encodeURIComponent(f.contact_email).replace(/%40/g, "@") + "?subject=" + encodeURIComponent("Yılmaz Studio geri bildirimin hakkında") }, f.contact_email) : null;
    return h("div", { class: "fb-item" + (f.status === "new" ? " new" : "") },
      h("div", null, h("span", { class: "chip" + (f.category === "bug" ? " warn" : "") }, FB_CAT[f.category] || f.category), h("span", { class: "chip" }, FB_STATUS[f.status] || f.status), h("span", { class: "small" }, fmt(f.created_at))),
      h("div", { class: "msg", text: f.message }),
      f.pc_specs ? h("p", { class: "small" }, "Bilgisayar: ", f.pc_specs) : null,
      mail ? h("p", { class: "small" }, "İletişim: ", mail) : null,
      f.user_id ? h("p", { class: "small", text: "Hesabıyla gönderdi; kişi bu bildirimin durumunu Hesabım sayfasında görüyor (notunu görmüyor)." }) : null,
      h("div", { class: "inline", style: "flex-wrap:wrap;margin-top:8px" }, st, note),
      h("div", null,
        h("button", { class: "btn sm", type: "button", onclick: async () => { if (await saveNote(f.id, note.value.trim()) && await update(f.id, { status: st.value })) render(); } }, "Kaydet"),
        f.status === "new" ? h("button", { class: "btn alt sm", type: "button", onclick: async () => { if (await update(f.id, { status: "reviewing" })) render(); } }, "Okundu yap") : null,
        h("button", { class: "btn alt sm", type: "button", onclick: async () => { if (await update(f.id, { status: "resolved" })) render(); } }, "Çözüldü"),
        h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm("Bu geri bildirim kalıcı olarak silinsin mi?")) return; const { error } = await ctx.db.from("feedback").delete().eq("id", f.id); if (error) toast("Silinemedi: " + error.message); else { toast("Silindi."); poll(true); render(); } } }, "Sil")));
  });
  const newIds = data.filter((f) => f.status === "new").map((f) => f.id);
  body.replaceChildren(
    h("div", { class: "inline", style: "flex-wrap:wrap;margin-bottom:12px" }, filter,
      newIds.length ? h("button", { class: "btn alt sm", type: "button", onclick: async () => { const { error } = await ctx.db.from("feedback").update({ status: "reviewing", updated_at: new Date().toISOString() }).in("id", newIds); if (error) toast(error.message); else { poll(true); render(); } } }, `Yenilerin hepsini okundu yap (${newIds.length})`) : null,
      h("button", { class: "btn alt sm", type: "button", onclick: () => csv("geri-bildirimler.csv", [["Tarih", "Kategori", "Durum", "Mesaj", "Bilgisayar", "E-posta", "Not"], ...data.map((f) => [fmt(f.created_at), FB_CAT[f.category], FB_STATUS[f.status], f.message, f.pc_specs, f.contact_email, f.admin_note])]) }, "CSV indir")),
    h("p", { class: "small", text: "Yeni bildirimler panel açıkken her dakika kontrol edilir; gelince bildirim çıkar ve menüde sayı görünür." }),
    data.length ? h("div", null, items) : h("p", { class: "small", text: "Bu filtrede bildirim yok." }));
}

// ---------------- İş birliği başvuruları ----------------
const BZ_KIND = { key: "Oyun anahtarı", promo: "Tanıtım", sponsor: "Sponsorluk", other: "Diğer" };
const BZ_PLATFORM = { youtube: "YouTube", twitch: "Twitch", tiktok: "TikTok", instagram: "Instagram", other: "Diğer" };
async function business(body) {
  const { data, error } = await ctx.db.from("business_inquiries").select("*").order("created_at", { ascending: false }).limit(500); if (error) throw error;
  const items = data.map((f) => h("div", { class: "fb-item" + (f.status === "new" ? " new" : "") },
    h("div", null, h("span", { class: "chip" }, BZ_KIND[f.kind] || f.kind), h("span", { class: "chip" }, BZ_PLATFORM[f.platform] || f.platform), f.mailed_at ? null : h("span", { class: "chip warn" }, "E-posta gitmedi"), h("span", { class: "small" }, fmt(f.created_at))),
    h("p", null, h("b", { text: f.name }), f.followers ? " · " + f.followers + " takipçi" : "", f.lang === "en" ? " · İngilizce" : ""),
    h("div", { class: "msg", text: f.message }),
    h("p", { class: "small" }, "Kanal: ", /^https?:\/\//i.test(f.link) ? h("a", { href: f.link, target: "_blank", rel: "noopener noreferrer nofollow" }, f.link) : f.link),
    h("p", { class: "small" }, "E-posta: ", h("a", { href: "mailto:" + encodeURIComponent(f.email).replace(/%40/g, "@") }, f.email)),
    h("div", { class: "inline", style: "flex-wrap:wrap;margin-top:8px" },
      h("select", { style: "width:auto", "aria-label": "Durum", onchange: async (e) => { const { error: er } = await ctx.db.from("business_inquiries").update({ status: e.target.value }).eq("id", f.id); toast(er ? "Kaydedilemedi: " + er.message : "Kaydedildi."); render(); } }, Object.entries(FB_STATUS).map(([v, l]) => h("option", { value: v, selected: v === f.status ? "" : null }, l))),
      h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm("Bu başvuru kalıcı olarak silinsin mi?")) return; const { error: er } = await ctx.db.from("business_inquiries").delete().eq("id", f.id); toast(er ? "Silinemedi: " + er.message : "Silindi."); render(); } }, "Sil"))));
  body.replaceChildren(
    h("p", { class: "small", text: "İş birliği sayfasından gelen başvurular. Her biri destek@yilmazstudio.com adresine de e-posta olarak gider; o e-postayı yanıtlarsan yanıtın başvuran kişiye gider." }),
    data.length ? h("div", null, items) : h("p", { class: "small", text: "Henüz başvuru yok." }));
}

// ---------------- Yorumlar ----------------
const CM_CAT = { bug: "Hata", suggestion: "Öneri", question: "Soru" }, CM_ST = { new: "Yeni", read: "Okundu", planned: "Planlandı", resolved: "Çözüldü" };
const CM_VIS = { published: "Yayında", pending: "Onay bekliyor", hidden: "Gizli", rejected: "Reddedildi" };
const CM_WHY = { link: "bağlantı var", email: "e-posta adresi var", phone: "telefon numarası olabilir", spam: "tekrarlanan harfler", caps: "hepsi büyük harf", word: "engelli sözcük", name: "yazanın adı süzgece takıldı" };
let cmFilter = "all", cmMailed = false;
// Bekleyen yorum e-postalarını gönderir (supabase/functions/yorum-eposta). Dönen metin panelde gösterilir.
const MAIL_ERR = { no_password: "e-posta şifresi henüz girilmedi", password_refused: "Google e-posta şifresini kabul etmedi", not_allowed: "yetki yok" };
async function sendMails(deneme) {
  const { data: r, error } = await ctx.db.functions.invoke("yorum-eposta", { body: { deneme: !!deneme } });
  if (error) { let c = ""; try { c = (await error.context.json()).error; } catch (e) { /* yanıt okunamadı */ } return "E-posta gönderilemedi" + (MAIL_ERR[c] ? ": " + MAIL_ERR[c] : "") + "."; }
  return r.failed ? r.failed + " e-posta gönderilemedi; paneli açınca yeniden denenir." : r.sent ? r.sent + " e-posta gönderildi." : "";
}
async function comments(body) {
  const { data, error } = await ctx.db.rpc("admin_list_comments");
  if (error) { body.replaceChildren(h("p", { class: "note", text: "Yorum tablosu henüz kurulmadı. supabase/2026-12-25-comments.sql uygulanınca bu sekme çalışır." })); return; }
  const { data: words } = await ctx.db.rpc("admin_get_blocked_words");
  if (!cmMailed && data.some((c) => c.notify_email)) { cmMailed = true; sendMails().then((m) => m && toast(m)); }
  const save = async (id, patch, msg) => { const { data: r, error: er } = await ctx.db.rpc("admin_update_comment", { p_id: id, ...patch }); if (er || r !== "ok") toast("Kaydedilemedi: " + (er?.message || r)); else { const mail = data.find((c) => c.id === id)?.notify_email ? await sendMails() : ""; toast(mail ? msg + " " + mail : msg); await poll(true); render(); } };
  const FILTERS = { all: ["Tümü", () => true], pending: ["Onay bekleyen", (c) => c.visibility === "pending"], new: ["Yeni", (c) => c.status === "new"], noreply: ["Yanıtlanmamış", (c) => !c.reply && c.visibility === "published"], bug: ["Hatalar", (c) => c.category === "bug"], suggestion: ["Öneriler", (c) => c.category === "suggestion"], question: ["Sorular", (c) => c.category === "question"], hidden: ["Gizli ya da reddedilen", (c) => c.visibility === "hidden" || c.visibility === "rejected"] };
  const list = data.filter(FILTERS[cmFilter][1]);
  const filter = h("select", { style: "width:auto", onchange: (e) => { cmFilter = e.target.value; render(); } }, Object.entries(FILTERS).map(([v, [l, fn]]) => h("option", { value: v, selected: v === cmFilter ? "" : null }, `${l} (${data.filter(fn).length})`)));
  const btn = (cls, text, fn) => h("button", { class: "btn sm " + cls, type: "button", onclick: fn }, text);
  const items = list.map((c) => {
    const reply = h("textarea", { rows: 2, maxlength: 2000, placeholder: "Herkesin göreceği yanıt", value: c.reply || "" });
    return h("div", { class: "fb-item" + (c.visibility === "pending" ? " new" : "") },
      h("div", null, h("b", { text: c.author_name + " " }), h("span", { class: "small", text: `${c.email} · ${fmt(c.created_at)} · ${c.lang.toUpperCase()}${c.notify_email ? " · e-posta istiyor" : ""}` })),
      h("div", null, h("span", { class: "chip" + (c.category === "bug" ? " warn" : ""), text: CM_CAT[c.category] }), h("span", { class: "chip", text: CM_VIS[c.visibility] + (c.visibility === "pending" && c.flag_reason ? ": " + (CM_WHY[c.flag_reason] || c.flag_reason) : "") }), h("span", { class: "chip", text: (c.rating ? c.rating + "/5 puan · " : "") + c.like_count + " beğeni" })),
      h("div", { class: "msg", text: c.body }),
      c.visibility === "pending" ? h("div", null, btn("", "Onayla ve yayımla", () => save(c.id, { p_visibility: "published" }, "Yorum yayında.")), btn("danger", "Reddet", () => save(c.id, { p_visibility: "rejected" }, "Yorum reddedildi."))) : null,
      h("div", { class: "seg", role: "group", "aria-label": "Durum" }, Object.entries(CM_ST).map(([v, l]) => h("button", { type: "button", "aria-pressed": String(v === c.status), onclick: () => v !== c.status && save(c.id, { p_status: v }, "Durum: " + l) }, l))),
      reply,
      h("div", null, btn("", c.reply ? "Yanıtı güncelle" : "Yanıtla", () => { const v = reply.value.trim(); if (!v && !c.reply) return toast("Önce yanıtı yaz."); save(c.id, { p_reply: v }, v ? "Yanıt yayında; yazana bildirim gitti." : "Yanıt kaldırıldı."); }),
        c.visibility === "published" ? btn("alt", "Gizle", () => save(c.id, { p_visibility: "hidden" }, "Yorum gizlendi.")) : c.visibility !== "pending" ? btn("alt", "Yeniden yayımla", () => save(c.id, { p_visibility: "published" }, "Yorum yayında.")) : null,
        btn("danger", "Sil", async () => { if (!confirm("Bu yorum kalıcı olarak silinsin mi? Gizlemek çoğu zaman yeterlidir.")) return; const { error: er } = await ctx.db.rpc("admin_delete_comment", { p_id: c.id }); if (er) toast(er.message); else { toast("Silindi."); poll(true); render(); } })));
  });
  const wbox = h("textarea", { rows: 8, value: words || "" });
  body.replaceChildren(
    h("div", { class: "inline", style: "flex-wrap:wrap;margin-bottom:12px" }, filter, h("button", { class: "btn alt sm", type: "button", onclick: () => csv("yorumlar.csv", [["Tarih", "Ad", "Kategori", "Puan", "Beğeni", "Durum", "Görünürlük", "Yorum", "Yanıt"], ...list.map((c) => [fmt(c.created_at), c.author_name, CM_CAT[c.category], c.rating, c.like_count, CM_ST[c.status], CM_VIS[c.visibility], c.body, c.reply])]) }, "CSV indir"), h("button", { class: "btn alt sm", type: "button", onclick: async (e) => { const b = e.currentTarget; b.disabled = true; toast(await sendMails(true)); b.disabled = false; } }, "Bana deneme e-postası gönder")),
    h("p", { class: "small", text: "Temiz yorumlar hemen yayımlanır. Küfür, bağlantı ya da istenmeyen ileti içerebilecekler burada onay bekler." }),
    items.length ? h("div", null, items) : h("p", { class: "small", text: "Bu filtrede yorum yok." }),
    h("details", { style: "margin-top:20px" }, h("summary", { text: "Engelli sözcükler" }), h("p", { class: "small", text: "Her satıra bir sözcük. Sonuna * koyarsan o harflerle başlayan bütün sözcükler süzülür." }), wbox,
      h("button", { class: "btn sm", type: "button", onclick: async () => { const { data: n, error: er } = await ctx.db.rpc("admin_set_blocked_words", { p_words: wbox.value }); if (er) toast(er.message); else { toast(n + " sözcük kaydedildi."); render(); } } }, "Kaydet")));
}

// ---------------- Bülten ----------------
let nlSearch = "";
async function newsletter(body) {
  const { data, error } = await ctx.db.from("newsletter_subscribers").select("id,email,lang,status,consent_version,consented_at,unsubscribed_at,unsubscribe_token,created_at").order("created_at", { ascending: false }).limit(5000);
  if (error) throw error;
  const active = data.filter((s) => s.status === "active");
  const link = (s) => `https://yilmazstudio.com/#unsubscribe&t=${s.unsubscribe_token}`;
  const list = data.filter((s) => !nlSearch || s.email.includes(nlSearch.toLowerCase()));
  const search = h("input", { type: "search", placeholder: "E-posta ara", value: nlSearch, style: "max-width:280px", oninput: (e) => { nlSearch = e.target.value; clearTimeout(search._t); search._t = setTimeout(render, 350); } });
  body.replaceChildren(
    h("div", { class: "kpis" }, h("div", { class: "kpi" }, h("b", { text: active.length }), h("span", { text: "Aktif abone" })), h("div", { class: "kpi" }, h("b", { text: data.length - active.length }), h("span", { text: "Abonelikten çıkan" })), h("div", { class: "kpi" }, h("b", { text: active.filter((s) => s.lang === "en").length }), h("span", { text: "İngilizce tercih eden" }))),
    h("div", { class: "inline", style: "flex-wrap:wrap;margin:14px 0" }, search,
      h("button", { class: "btn alt sm", type: "button", onclick: () => csv("bulten-aboneleri.csv", [["E-posta", "Dil", "Onay tarihi", "Onay sürümü", "Çıkış bağlantısı"], ...active.map((s) => [s.email, s.lang, fmt(s.consented_at), s.consent_version, link(s)])]) }, "Aktif aboneleri CSV indir")),
    h("p", { class: "small", text: "E-posta göndermek için henüz bir bülten servisi bağlı değil. Gönderdiğin her e-postaya abonenin kendi çıkış bağlantısını eklemelisin; CSV'de hazır." }),
    list.length ? h("table", { class: "tbl" }, h("thead", null, h("tr", null, ["E-posta", "Dil", "Kayıt", "Durum", ""].map((x) => h("th", { text: x })))),
      h("tbody", null, list.map((s) => h("tr", null, h("td", { text: s.email }), h("td", { text: s.lang.toUpperCase() }), h("td", { text: fmt(s.consented_at) }), h("td", { text: s.status === "active" ? "Aktif" : "Çıktı " + fmt(s.unsubscribed_at) }),
        h("td", null,
          h("button", { class: "btn alt sm", type: "button", onclick: async () => { try { await navigator.clipboard.writeText(link(s)); toast("Çıkış bağlantısı kopyalandı."); } catch (e) { prompt("Çıkış bağlantısı:", link(s)); } } }, "Çıkış bağlantısı"),
          s.status === "active" ? h("button", { class: "btn alt sm", type: "button", onclick: async () => { const { error } = await ctx.db.from("newsletter_subscribers").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("id", s.id); if (error) toast(error.message); else render(); } }, "Aboneliği iptal et") : null,
          h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm(s.email + " kalıcı olarak silinsin mi?")) return; const { error } = await ctx.db.from("newsletter_subscribers").delete().eq("id", s.id); if (error) toast(error.message); else render(); } }, "Sil")))))) : h("p", { class: "small", text: "Henüz abone yok." }));
}

// ---------------- Duyuru ve günlükler ----------------
async function uploadFile(file, folder) {
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, "_").slice(-80);
  const path = `${folder}/${Date.now()}-${safe}`;
  const { error } = await ctx.db.storage.from("studio-media").upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return path;
}
async function posts(body) {
  const { data, error } = await ctx.db.from("posts").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  const formBox = h("div", null, postForm(null));
  body.replaceChildren(
    h("div", { class: "adm-grid" },
      h("div", { class: "card" }, h("h3", { text: "Yazılar" }), data.length ? h("table", { class: "tbl" }, h("tbody", null, data.map((p) => h("tr", null,
        h("td", null, h("b", { text: p.title_tr }), h("div", { class: "small", text: (p.kind === "devlog" ? "Günlük" : "Duyuru") + " · " + (p.published ? "Yayında " + fmt(p.published_at || p.created_at) : "Taslak") })),
        h("td", null, h("button", { class: "btn alt sm", type: "button", onclick: () => { formBox.replaceChildren(postForm(p)); formBox.scrollIntoView({ behavior: "smooth" }); } }, "Düzenle"),
          h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm("“" + p.title_tr + "” silinsin mi?")) return; const { error } = await ctx.db.from("posts").delete().eq("id", p.id); if (error) toast(error.message); else render(); } }, "Sil")))))) : h("p", { class: "small", text: "Henüz yazı yok." })),
      formBox));
  function postForm(p) {
    const f = {
      kind: h("select", null, h("option", { value: "devlog", selected: p?.kind === "devlog" ? "" : null }, "Geliştirme günlüğü"), h("option", { value: "announcement", selected: p?.kind === "announcement" ? "" : null }, "Duyuru")),
      title_tr: h("input", { maxlength: 180, required: true, value: p?.title_tr || "" }), title_en: h("input", { maxlength: 180, value: p?.title_en || "" }),
      summary_tr: h("input", { maxlength: 300, value: p?.summary_tr || "" }), summary_en: h("input", { maxlength: 300, value: p?.summary_en || "" }),
      body_tr: h("textarea", { rows: 8, required: true, value: p?.body_tr || "" }), body_en: h("textarea", { rows: 8, value: p?.body_en || "" }),
      cover: h("input", { type: "file", accept: "image/png,image/jpeg,image/webp" }), published: h("input", { type: "checkbox", checked: p?.published }),
    };
    if (!p) f.kind.value = "devlog";
    const st = h("p", { class: "small", role: "status" });
    const card = h("form", { class: "card", onsubmit: async (e) => {
      e.preventDefault(); st.textContent = "Kaydediliyor…";
      try {
        const row = { kind: f.kind.value, title_tr: f.title_tr.value.trim(), title_en: f.title_en.value.trim() || null, summary_tr: f.summary_tr.value.trim() || null, summary_en: f.summary_en.value.trim() || null, body_tr: f.body_tr.value.trim(), body_en: f.body_en.value.trim() || null, published: f.published.checked, updated_at: new Date().toISOString() };
        if (f.cover.files[0]) row.cover_path = await uploadFile(f.cover.files[0], "covers");
        if (row.published && !p?.published_at) row.published_at = new Date().toISOString();
        const res = p ? await ctx.db.from("posts").update(row).eq("id", p.id) : await ctx.db.from("posts").insert({ ...row, created_by: ctx.user.id });
        if (res.error) throw res.error;
        toast(row.published ? "Kaydedildi ve sitede yayında." : "Taslak olarak kaydedildi."); render();
      } catch (er) { st.textContent = "Kaydedilemedi: " + er.message; }
    } },
      h("h3", { text: p ? "Yazıyı düzenle" : "Yeni yazı" }),
      field("Tür", f.kind), field("Başlık (TR)", f.title_tr), field("Başlık (EN)", f.title_en), field("Kısa özet (TR)", f.summary_tr), field("Kısa özet (EN)", f.summary_en),
      field("İçerik (TR) · paragrafları boş satırla ayır", f.body_tr), field("İçerik (EN)", f.body_en),
      field(p?.cover_path ? "Kapak görseli (yenisini seçersen değişir)" : "Kapak görseli (isteğe bağlı)", f.cover),
      p?.cover_path ? h("img", { class: "thumb", src: ctx.mediaUrl(p.cover_path), alt: "", style: "margin-top:8px;max-width:240px" }) : null,
      h("label", { class: "inline" }, f.published, "Sitede yayımla"),
      h("button", { class: "btn", type: "submit" }, "Kaydet"), p ? h("button", { class: "btn alt", type: "button", onclick: () => render() }, "Vazgeç") : null, st);
    return card;
  }
}

// ---------------- Yol haritası ----------------
const RM_STATUS = { planned: "Planlandı", in_progress: "Üzerinde çalışılıyor", done: "Tamamlandı" };
async function roadmap(body) {
  const { data, error } = await ctx.db.from("roadmap_items").select("*").order("sort").order("created_at");
  if (error) throw error;
  const formBox = h("div", null, rmForm(null));
  body.replaceChildren(h("div", { class: "adm-grid" },
    h("div", { class: "card" }, h("h3", { text: "Maddeler (sıra numarasına göre)" }), data.length ? h("table", { class: "tbl" }, h("tbody", null, data.map((r) => h("tr", null,
      h("td", null, h("b", { text: r.sort + ". " + r.title_tr }), h("div", { class: "small", text: [r.when_tr, RM_STATUS[r.status], r.published ? "Yayında" : "Gizli"].filter(Boolean).join(" · ") })),
      h("td", null, h("button", { class: "btn alt sm", type: "button", onclick: () => { formBox.replaceChildren(rmForm(r)); formBox.scrollIntoView({ behavior: "smooth" }); } }, "Düzenle"),
        h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm("Bu madde silinsin mi?")) return; const { error } = await ctx.db.from("roadmap_items").delete().eq("id", r.id); if (error) toast(error.message); else render(); } }, "Sil")))))) : h("p", { class: "small", text: "Henüz madde yok." })),
    formBox));
  function rmForm(r) {
    const f = { title_tr: h("input", { required: true, maxlength: 160, value: r?.title_tr || "" }), title_en: h("input", { maxlength: 160, value: r?.title_en || "" }),
      when_tr: h("input", { maxlength: 80, placeholder: "Örn. Hedef: 10–18 Ocak 2027", value: r?.when_tr || "" }), when_en: h("input", { maxlength: 80, placeholder: "e.g. Target: 10–18 January 2027", value: r?.when_en || "" }),
      body_tr: h("textarea", { rows: 3, maxlength: 2000, value: r?.body_tr || "" }), body_en: h("textarea", { rows: 3, maxlength: 2000, value: r?.body_en || "" }),
      status: h("select", null, Object.entries(RM_STATUS).map(([v, l]) => h("option", { value: v, selected: v === (r?.status || "planned") ? "" : null }, l))),
      sort: h("input", { type: "number", value: r?.sort ?? (data.length + 1) * 10, style: "max-width:120px" }), published: h("input", { type: "checkbox", checked: r ? r.published : true }) };
    const st = h("p", { class: "small", role: "status" });
    return h("form", { class: "card", onsubmit: async (e) => {
      e.preventDefault();
      const row = { title_tr: f.title_tr.value.trim(), title_en: f.title_en.value.trim() || null, when_tr: f.when_tr.value.trim() || null, when_en: f.when_en.value.trim() || null, body_tr: f.body_tr.value.trim() || null, body_en: f.body_en.value.trim() || null, status: f.status.value, sort: parseInt(f.sort.value, 10) || 0, published: f.published.checked, updated_at: new Date().toISOString() };
      const res = r ? await ctx.db.from("roadmap_items").update(row).eq("id", r.id) : await ctx.db.from("roadmap_items").insert(row);
      if (res.error) st.textContent = "Kaydedilemedi: " + res.error.message; else { toast("Kaydedildi."); render(); }
    } }, h("h3", { text: r ? "Maddeyi düzenle" : "Yeni madde" }), field("Başlık (TR)", f.title_tr), field("Başlık (EN)", f.title_en), field("Zaman (TR)", f.when_tr), field("Zaman (EN)", f.when_en), field("Açıklama (TR)", f.body_tr), field("Açıklama (EN)", f.body_en), field("Durum", f.status), field("Sıra (küçük olan üstte)", f.sort), h("label", { class: "inline" }, f.published, "Sitede göster"), h("button", { class: "btn", type: "submit" }, "Kaydet"), r ? h("button", { class: "btn alt", type: "button", onclick: () => render() }, "Vazgeç") : null, st);
  }
}

// ---------------- Galeri ve medya ----------------
async function getSettings() { const { data } = await ctx.db.from("site_settings").select("key,value"); return Object.fromEntries((data || []).map((r) => [r.key, r.value])); }
async function setSetting(key, value) {
  const res = value ? await ctx.db.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() }) : await ctx.db.from("site_settings").delete().eq("key", key);
  if (res.error) throw res.error;
}
async function media(body) {
  const [{ data, error }, s] = await Promise.all([ctx.db.from("media_assets").select("*").order("sort").order("created_at", { ascending: false }), getSettings()]);
  if (error) throw error;
  const files = h("input", { type: "file", multiple: true, accept: "image/png,image/jpeg,image/webp,image/gif" });
  const toGallery = h("input", { type: "checkbox", checked: true });
  const st = h("p", { class: "small", role: "status" });
  const upload = h("form", { class: "card", onsubmit: async (e) => {
    e.preventDefault(); if (!files.files.length) { st.textContent = "Önce görsel seç."; return; }
    try { for (const file of files.files) { st.textContent = file.name + " yükleniyor…"; const path = await uploadFile(file, "gallery");
      const { error } = await ctx.db.from("media_assets").insert({ title: file.name, file_path: path, file_type: "image", is_public: true, in_gallery: toGallery.checked, uploaded_by: ctx.user.id, sort: 100 }); if (error) throw error; }
      toast("Yüklendi."); ctx.refreshSite(); render();
    } catch (er) { st.textContent = "Yüklenemedi: " + er.message; }
  } }, h("h3", { text: "Görsel yükle" }), h("p", { class: "small", text: "PNG, JPG, WebP ya da GIF, en fazla 20 MB. Ekran görüntüleri için 1920×1080 önerilir." }), files, h("label", { class: "inline" }, toGallery, "Oyun sayfasındaki galeride ve basın kitinde göster"), h("button", { class: "btn", type: "submit" }, "Yükle"), st);

  const ba = h("div", { class: "card" }, h("h3", { text: "Önce/sonra kaydırıcısı" }),
    h("p", { class: "small", text: (s.before_image && s.after_image) ? "Kaydırıcı sitede açık. Değiştirmek için aşağıdaki görsellerden yeniden seç." : "Kaydırıcı, hem “önce” hem “sonra” görseli seçilince ana sayfada ve oyun sayfasında görünür. Aynı açıdan çekilmiş kirli ve temiz eşya görüntüleri seç." }),
    h("p", { class: "small" }, "Önce: ", s.before_image || "seçilmedi", " · Sonra: ", s.after_image || "seçilmedi"),
    (s.before_image || s.after_image) ? h("button", { class: "btn alt sm", type: "button", onclick: async () => { await setSetting("before_image", null); await setSetting("after_image", null); toast("Kaydırıcı kapatıldı."); ctx.refreshSite(); render(); } }, "Kaydırıcıyı kapat") : null);

  const cards = data.map((m) => {
    const isImg = /\.(png|jpe?g|webp|gif)$/i.test(m.file_path);
    const cap_tr = h("input", { maxlength: 200, value: m.caption_tr || "", placeholder: "Açıklama (TR)" }), cap_en = h("input", { maxlength: 200, value: m.caption_en || "", placeholder: "Caption (EN)" });
    const sort = h("input", { type: "number", value: m.sort, style: "max-width:100px" }), gal = h("input", { type: "checkbox", checked: m.in_gallery });
    const url = ctx.mediaUrl(m.file_path);
    return h("div", { class: "card" }, isImg ? h("img", { class: "thumb", src: url, alt: m.title, loading: "lazy" }) : h("p", { text: m.title }),
      h("p", { class: "small", text: m.title + ((s.before_image === m.file_path) ? " · ÖNCE" : "") + ((s.after_image === m.file_path) ? " · SONRA" : "") }),
      cap_tr, cap_en, h("div", { class: "inline", style: "margin-top:8px" }, h("label", { class: "inline", style: "margin:0" }, gal, "Galeride"), h("span", { class: "small" }, "Sıra"), sort),
      h("div", null,
        h("button", { class: "btn sm", type: "button", onclick: async () => { const { error } = await ctx.db.from("media_assets").update({ caption_tr: cap_tr.value.trim() || null, caption_en: cap_en.value.trim() || null, sort: parseInt(sort.value, 10) || 0, in_gallery: gal.checked }).eq("id", m.id); if (error) toast(error.message); else { toast("Kaydedildi."); ctx.refreshSite(); } } }, "Kaydet"),
        isImg ? h("button", { class: "btn alt sm", type: "button", onclick: async () => { try { await setSetting("before_image", m.file_path); toast("“Önce” görseli seçildi."); ctx.refreshSite(); render(); } catch (er) { toast(er.message); } } }, "Önce yap") : null,
        isImg ? h("button", { class: "btn alt sm", type: "button", onclick: async () => { try { await setSetting("after_image", m.file_path); toast("“Sonra” görseli seçildi."); ctx.refreshSite(); render(); } catch (er) { toast(er.message); } } }, "Sonra yap") : null,
        h("a", { class: "btn alt sm", href: url, target: "_blank", rel: "noopener" }, "Aç"),
        h("button", { class: "btn danger sm", type: "button", onclick: async () => {
          if (!confirm(m.title + " kalıcı olarak silinsin mi?")) return;
          const r1 = await ctx.db.storage.from("studio-media").remove([m.file_path]); if (r1.error) { toast(r1.error.message); return; }
          await ctx.db.from("media_assets").delete().eq("id", m.id);
          if (s.before_image === m.file_path) await setSetting("before_image", null); if (s.after_image === m.file_path) await setSetting("after_image", null);
          toast("Silindi."); ctx.refreshSite(); render(); } }, "Sil")));
  });
  body.replaceChildren(h("div", { class: "adm-grid" }, upload, ba), h("h3", { text: "Yüklenen dosyalar", style: "margin-top:20px" }), cards.length ? h("div", { class: "adm-grid" }, cards) : h("p", { class: "small", text: "Henüz dosya yok." }));
}

// ---------------- Site ayarları ----------------
const SETTINGS = [
  ["game_name", "Oyunun adı", "Örn. Usta's Legacy", "Sitedeki bütün oyun adı geçişleri buradan değişir. Boş bırakılırsa sitedeki varsayılan ad kalır."],
  ["steam_url", "Steam mağaza sayfası", "https://store.steampowered.com/app/…", "Steam sayfan açılınca adresini yaz; “Steam'de istek listesine ekle” düğmeleri o zaman sitede açılır. Boşken “Steam sayfası yakında” yazar."],
  ["itch_url", "itch.io sayfası", "https://yilmazstudio.itch.io/…", "Girilince itch.io düğmeleri görünür."],
  ["discord_url", "Discord davet bağlantısı", "https://discord.gg/…", "Girilince Discord bağlantıları görünür. Boşken gizli."],
  ["demo_url", "Demo indirme bağlantısı", "https://…/Demo.zip", "Girilince demo sayfası “Demoyu indir” düğmesiyle açılır ve indirmeler sayılır."],
  ["demo_version", "Demo sürümü", "0.1.0", ""],
  ["demo_size", "Demo boyutu", "850 MB", ""],
  ["demo_date", "Demo hedef tarihi", "", "Geri sayım bu tarihe göre çalışır (gece 00:00, Türkiye saati)."],
  ["countdown_on", "Demo geri sayımını sitede göster", "", "Açınca demo sayfasında ve ana sayfada geri sayım görünür. Demo indirme bağlantısı girilince kendiliğinden kapanır."],
  ["trailer_youtube", "Fragman (YouTube bağlantısı ya da video kimliği)", "https://www.youtube.com/watch?v=…", "Girilince oyun sayfasında fragman görünür."],
];
function ytId(v) { const m = String(v).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(v) ? v : null); }
async function settings(body) {
  const s = await getSettings();
  const inputs = {};
  const st = h("p", { class: "small", role: "status" });
  const form = h("form", { class: "card", onsubmit: async (e) => {
    e.preventDefault(); st.textContent = "Kaydediliyor…";
    try {
      for (const [key] of SETTINGS) {
        let v = key === "countdown_on" ? (inputs[key].checked ? "1" : "0") : inputs[key].value.trim();
        if (v && key === "demo_date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error("Demo tarihi geçersiz.");
        if (v && key === "game_name" && v.length > 80) throw new Error("Oyun adı en fazla 80 karakter olabilir.");
        if (v && key.endsWith("_url") && !/^https:\/\/[^\s"<>]+$/.test(v)) throw new Error(`“${v}” https:// ile başlayan geçerli bir adres olmalı.`);
        if (v && key === "trailer_youtube") { const id = ytId(v); if (!id) throw new Error("Fragman için geçerli bir YouTube bağlantısı gir."); v = id; }
        if ((s[key] || "") !== v) await setSetting(key, v || null);
      }
      toast("Ayarlar kaydedildi; site hemen güncellendi."); ctx.refreshSite(); render();
    } catch (er) { st.textContent = "Kaydedilemedi: " + er.message; }
  } }, h("h3", { text: "Bağlantılar ve demo" }), SETTINGS.map(([key, label, ph, hint]) => {
    if (key === "countdown_on") { inputs[key] = h("input", { type: "checkbox", checked: s[key] === "1" }); return h("div", null, h("label", { class: "inline" }, inputs[key], label), hint ? h("p", { class: "small", style: "margin:4px 0 0", text: hint }) : null); }
    inputs[key] = key === "demo_date" ? h("input", { type: "date", value: s[key] || "", style: "max-width:220px" }) : h("input", { value: s[key] || "", placeholder: ph, maxlength: 500 });
    return h("div", null, h("label", { text: label }), inputs[key], hint ? h("p", { class: "small", style: "margin:4px 0 0", text: hint }) : null); }),
  h("p", { class: "small", text: "Boş bırakılan alanlar sitede gizli kalır." }), h("button", { class: "btn", type: "submit", style: "margin-top:12px" }, "Kaydet"), st);
  body.replaceChildren(form);
}

// ---------------- Hesaplar ----------------
const PROVIDER = { email: "E-posta", google: "Google" };
async function accounts(body) {
  const { data, error } = await ctx.db.rpc("admin_list_users");
  if (error) throw error;
  const beta = data.filter((u) => u.beta_tester);
  const kpi = (n, label) => h("div", { class: "kpi" }, h("b", { text: n }), h("span", { text: label }));
  body.replaceChildren(
    h("div", { class: "kpis" }, kpi(data.length, "Kayıtlı hesap"), kpi(beta.length, "Beta testçisi"), kpi(data.filter((u) => u.provider === "google").length, "Google ile giren"), kpi(data.filter((u) => !u.confirmed).length, "E-postasını doğrulamayan")),
    h("div", { class: "inline", style: "flex-wrap:wrap;margin:14px 0" },
      h("button", { class: "btn alt sm", type: "button", onclick: () => csv("beta-testcileri.csv", [["E-posta", "Ad", "Katılma tarihi"], ...beta.map((u) => [u.email, u.display_name, fmt(u.beta_joined_at)])]) }, "Beta testçilerini CSV indir")),
    h("p", { class: "small", text: "Bu liste yalnızca yönetici hesabına görünür. Hesap yetkileri (yönetici olma) buradan değiştirilemez." }),
    data.length ? h("table", { class: "tbl" }, h("thead", null, h("tr", null, ["E-posta", "Ad", "Giriş türü", "Beta", "Kayıt", "Son giriş", "Rol"].map((x) => h("th", { text: x })))),
      h("tbody", null, data.map((u) => h("tr", null, h("td", { text: u.email || "-" }), h("td", { text: u.display_name || "-" }), h("td", { text: PROVIDER[u.provider] || u.provider }), h("td", { text: u.beta_tester ? "Evet" : "-" }), h("td", { text: fmt(u.created_at) }), h("td", { text: fmt(u.last_sign_in_at) }), h("td", { text: u.role === "admin" ? "Yönetici" : u.role === "editor" ? "Editör" : "Üye" }))))) : h("p", { class: "small", text: "Henüz hesap yok." }));
}

// ---------------- SSS ----------------
async function faq(body) {
  const { data, error } = await ctx.db.from("faq_items").select("*").order("sort").order("created_at");
  if (error) throw error;
  const formBox = h("div", null, faqForm(null));
  body.replaceChildren(
    h("p", { class: "small", text: "Yayında olan sorular oyun sayfasında ve Destek sayfasında görünür. Cevabı belli olmayanları gizli tut; cevabı yazınca “Sitede göster”i işaretle." }),
    h("div", { class: "adm-grid" },
      h("div", { class: "card" }, h("h3", { text: "Sorular (sıra numarasına göre)" }), data.length ? h("table", { class: "tbl" }, h("tbody", null, data.map((f) => h("tr", null,
        h("td", null, h("b", { text: f.sort + ". " + f.q_tr }), h("div", { class: "small", text: f.published ? "Yayında" : (f.a_tr ? "Gizli" : "Gizli · cevap yok") })),
        h("td", null, h("button", { class: "btn alt sm", type: "button", onclick: () => { formBox.replaceChildren(faqForm(f)); formBox.scrollIntoView({ behavior: "smooth" }); } }, "Düzenle"),
          h("button", { class: "btn danger sm", type: "button", onclick: async () => { if (!confirm("Bu soru silinsin mi?")) return; const { error } = await ctx.db.from("faq_items").delete().eq("id", f.id); if (error) toast(error.message); else { ctx.refreshSite(); render(); } } }, "Sil")))))) : h("p", { class: "small", text: "Henüz soru yok." })),
      formBox));
  function faqForm(f) {
    const i = { q_tr: h("input", { required: true, maxlength: 200, value: f?.q_tr || "" }), q_en: h("input", { maxlength: 200, value: f?.q_en || "" }),
      a_tr: h("textarea", { rows: 3, maxlength: 2000, value: f?.a_tr || "" }), a_en: h("textarea", { rows: 3, maxlength: 2000, value: f?.a_en || "" }),
      sort: h("input", { type: "number", value: f?.sort ?? (data.length + 1) * 10, style: "max-width:120px" }), published: h("input", { type: "checkbox", checked: f ? f.published : false }) };
    const st = h("p", { class: "small", role: "status" });
    return h("form", { class: "card", onsubmit: async (e) => {
      e.preventDefault();
      const row = { q_tr: i.q_tr.value.trim(), q_en: i.q_en.value.trim() || null, a_tr: i.a_tr.value.trim() || null, a_en: i.a_en.value.trim() || null, sort: parseInt(i.sort.value, 10) || 0, published: i.published.checked, updated_at: new Date().toISOString() };
      if (row.published && !row.a_tr) { st.textContent = "Sitede göstermek için önce Türkçe cevabı yaz."; return; }
      const res = f ? await ctx.db.from("faq_items").update(row).eq("id", f.id) : await ctx.db.from("faq_items").insert(row);
      if (res.error) st.textContent = "Kaydedilemedi: " + res.error.message; else { toast("Kaydedildi."); ctx.refreshSite(); render(); }
    } }, h("h3", { text: f ? "Soruyu düzenle" : "Yeni soru" }), field("Soru (TR)", i.q_tr), field("Soru (EN)", i.q_en), field("Cevap (TR)", i.a_tr), field("Cevap (EN)", i.a_en), field("Sıra (küçük olan üstte)", i.sort), h("label", { class: "inline" }, i.published, "Sitede göster"), h("button", { class: "btn", type: "submit" }, "Kaydet"), f ? h("button", { class: "btn alt", type: "button", onclick: () => render() }, "Vazgeç") : null, st);
  }
}
