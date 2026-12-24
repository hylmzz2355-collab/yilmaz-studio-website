// Yılmaz Studio: herkese açık yorumlar, beğeniler ve bildirimler. Tablolar: supabase/2026-12-25-comments.sql
const COLS = "id,author_name,category,rating,body,lang,status,like_count,reply,replied_at,created_at";
const PAGE = 20;
export const CATS = { bug: ["Hata", "Bug"], suggestion: ["Öneri", "Suggestion"], question: ["Soru", "Question"] };
export const STATUS = { new: ["Yeni", "New"], read: ["Okundu", "Read"], planned: ["Planlandı", "Planned"], resolved: ["Çözüldü", "Resolved"] };
const VIS = { pending: ["Onay bekliyor", "Waiting for approval"], hidden: ["Gizlendi", "Hidden"], rejected: ["Yayımlanmadı", "Not published"] };
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z"/></svg>';
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S3.6 15.4 3.6 9.3A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.4 2.6c0 6.1-8.4 11-8.4 11z"/></svg>';

let db, YS, t, el, user = null, open = null, cat = "", sort = "new", shown = PAGE, likes = new Set(), mine = new Map(), rating = 0;
const $ = (id) => document.getElementById(id);

// Yalnız önizleme adresinde ?ornek=1: tablo kurulmadan görünüşü denemek için örnek satırlar. Yayında çalışmaz.
const SAMPLE = !/^(www\.)?yilmazstudio\.com$/.test(location.hostname) && /[?&]ornek=1\b/.test(location.search);
const sampleRows = () => [
  { id: "1", author_name: "Örnek kişi 1", category: "bug", rating: 4, body: "Örnek yorum: fısfısı bırakınca sesi bir saniye daha sürüyor.", status: "resolved", like_count: 3, reply: "Örnek yanıt: Teşekkürler, düzelttik.", replied_at: new Date().toISOString(), created_at: new Date(Date.now() - 864e5).toISOString() },
  { id: "2", author_name: "Örnek kişi 2", category: "suggestion", rating: 5, body: "Örnek yorum: dükkânın duvar rengini seçebilsek güzel olur.", status: "planned", like_count: 7, reply: null, created_at: new Date(Date.now() - 2 * 864e5).toISOString() },
  { id: "3", author_name: "Örnek kişi 3", category: "question", rating: null, body: "Örnek yorum: demo kaydım tam sürüme geçecek mi?", status: "read", like_count: 0, reply: null, created_at: new Date(Date.now() - 3 * 864e5).toISOString() },
];

const day = (d) => new Date(d).toLocaleDateString(document.documentElement.lang === "en" ? "en-GB" : "tr-TR", { day: "numeric", month: "long", year: "numeric" });
export function stars(n, label) {
  const s = el("span", "stars"); s.setAttribute("role", "img"); s.setAttribute("aria-label", label);
  for (let i = 1; i <= 5; i++) { const x = el("i", i <= n ? "on" : ""); x.innerHTML = STAR; s.append(x); }
  return s;
}

export function init(ctx) {
  ({ db, YS, t, el } = ctx);
  buildStars();
  $("cm-form").addEventListener("submit", send);
  $("cm-filter").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; cat = b.dataset.c; shown = PAGE; $("cm-filter").querySelectorAll("button").forEach((o) => o.setAttribute("aria-pressed", String(o === b))); list(); });
  $("cm-sort").addEventListener("change", (e) => { sort = e.target.value; shown = PAGE; list(); });
  $("cm-more").addEventListener("click", () => { shown += PAGE; list(); });
}

function buildStars() {
  const box = $("cm-stars");
  const paint = (n) => box.querySelectorAll("label").forEach((l, i) => l.classList.toggle("on", i < n));
  for (let i = 1; i <= 5; i++) {
    const l = el("label"), r = document.createElement("input"), n = el("span", "sr");
    r.type = "radio"; r.name = "rate"; r.value = i; n.dataset.n = i;
    l.innerHTML = STAR; l.prepend(r); l.append(n); box.append(l);
    // Aynı yıldıza ikinci tıklama puanı geri alır.
    r.addEventListener("click", () => { if (rating === i) { rating = 0; r.checked = false; } else rating = i; paint(rating); });
    r.addEventListener("change", () => { rating = i; paint(i); });
    l.addEventListener("mouseenter", () => paint(i));
  }
  box.addEventListener("mouseleave", () => paint(rating));
  box.clear = () => { rating = 0; box.querySelectorAll("input").forEach((r) => { r.checked = false; }); paint(0); };
}

export async function setUser(u) {
  user = u; likes = new Set(); mine = new Map();
  if (open === false) return;
  if (YS.page === "comments") await show();
}

export async function show() {
  if (SAMPLE) open = true;
  if (open === null) { const { error } = await db.from("comments").select("id").limit(1); open = !error; }
  $("cm-soon").hidden = open; $("cm-live").hidden = !open;
  if (!open) return;
  $("cm-need").hidden = !!user; $("cm-form").hidden = !user;
  document.querySelectorAll("#cm-stars .sr").forEach((n) => { n.textContent = t(n.dataset.n + " yıldız", n.dataset.n + (n.dataset.n === "1" ? " star" : " stars")); });
  if (user && !SAMPLE) {
    const [a, b] = await Promise.all([db.rpc("my_comment_likes"), db.rpc("my_comments")]);
    likes = new Set((a.data || []).map((x) => (typeof x === "string" ? x : x.my_comment_likes)));
    mine = new Map((b.data || []).map((c) => [c.id, c]));
  }
  await list();
}

async function list() {
  const box = $("cm-list"); let rows, total;
  if (SAMPLE) {
    rows = sampleRows().filter((r) => !cat || r.category === cat); if (sort === "top") rows.sort((a, b) => b.like_count - a.like_count); total = rows.length;
  } else {
    let q = db.from("comments").select(COLS, { count: "exact" }).eq("visibility", "published");
    if (cat) q = q.eq("category", cat);
    if (sort === "top") q = q.order("like_count", { ascending: false });
    const r = await q.order("created_at", { ascending: false }).range(0, shown - 1);
    if (r.error) { box.textContent = t("Yorumlar şu an yüklenemedi. Lütfen daha sonra tekrar dene.", "Comments could not be loaded. Please try again later."); return; }
    rows = r.data; total = r.count || 0;
    const st = await db.rpc("comment_stats"), s = st.data && st.data[0], av = $("cm-avg");
    av.hidden = !(s && s.rated >= 3); av.textContent = "";
    if (!av.hidden) { const v = Number(s.average).toLocaleString(document.documentElement.lang === "en" ? "en-GB" : "tr-TR"); av.append(stars(Math.round(s.average), t("5 üzerinden " + v, v + " out of 5")), " " + t(`${v} ortalama, ${s.rated} puan`, `${v} average, ${s.rated} ratings`)); }
  }
  const wait = [...mine.values()].filter((c) => c.visibility !== "published" && (!cat || c.category === cat));
  box.replaceChildren(...wait.map((c) => card({ ...c, author_name: t("Sen", "You") }, true)), ...rows.map((c) => card(c)));
  if (!wait.length && !rows.length) box.append(el("p", "small", t("Henüz yorum yok. İlkini sen yazabilirsin.", "No comments yet. You can write the first one.")));
  $("cm-more").hidden = total <= shown;
}

function card(c, waiting) {
  const a = el("article", "cm"), head = el("div", "cm-head"), foot = el("div", "cm-foot");
  head.append(el("b", null, c.author_name), el("span", "small", day(c.created_at)));
  if (c.rating) head.append(stars(c.rating, t("5 üzerinden " + c.rating, c.rating + " out of 5")));
  const tags = el("div", "cm-tags");
  tags.append(el("span", "chip", t(...CATS[c.category])));
  if (waiting) tags.append(el("span", "chip warn", t(...(VIS[c.visibility] || VIS.pending))));
  else tags.append(el("span", "chip st-" + c.status, t(...STATUS[c.status])));
  a.append(head, tags, el("p", "cm-body", c.body));
  if (c.reply) { const r = el("div", "cm-reply"); r.append(el("b", null, "Yılmaz Studio"), el("p", null, c.reply)); a.append(r); }
  if (!waiting) {
    const b = el("button", "like"); b.type = "button"; const n = el("span", null, String(c.like_count));
    const paint = () => { const on = likes.has(c.id); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", t(on ? "Beğeniyi geri al" : "Beğen", on ? "Remove like" : "Like")); };
    b.innerHTML = HEART; b.append(n); paint();
    b.onclick = async () => {
      if (!user) { YS.next("comments"); return; }
      b.disabled = true; const r = SAMPLE ? { data: c.like_count + (likes.has(c.id) ? 0 : 1) } : await db.rpc("toggle_comment_like", { p_id: c.id }); b.disabled = false;
      if (r.error) return YS.toast(t("Beğeni kaydedilemedi; lütfen tekrar dene.", "Could not save your like; please try again."));
      likes.has(c.id) ? likes.delete(c.id) : likes.add(c.id); n.textContent = r.data; paint();
    };
    foot.append(b);
  }
  if (mine.has(c.id)) foot.append(delBtn(c.id, show));
  a.append(foot);
  return a;
}

function delBtn(id, after) {
  const d = el("button", "more", t("Sil", "Delete")); d.type = "button"; let sure = false;
  d.onclick = async () => {
    if (!sure) { sure = true; d.textContent = t("Silmek için tekrar tıkla", "Click again to delete"); setTimeout(() => { sure = false; d.textContent = t("Sil", "Delete"); }, 4000); return; }
    const { error } = await db.from("comments").delete().eq("id", id);
    if (error) return YS.toast(t("Yorum silinemedi; lütfen tekrar dene.", "Could not delete the comment; please try again."));
    mine.delete(id); YS.toast(t("Yorumun silindi.", "Your comment was deleted.")); after();
  };
  return d;
}

async function send(e) {
  e.preventDefault();
  const f = e.target, st = $("cm-status"), btn = f.querySelector("button[type=submit]"), body = $("cm-body").value.trim();
  if (body.length < 5) { st.textContent = t("Yorumun çok kısa; en az 5 harf yaz.", "Your comment is too short; write at least 5 characters."); return; }
  if (SAMPLE) { st.textContent = t("Örnek görünümde yorum gönderilmez.", "Comments are not sent in the sample view."); return; }
  btn.disabled = true;
  const { data, error } = await db.from("comments").insert({ category: f.elements.cat.value, rating: rating || null, body, lang: document.documentElement.lang === "en" ? "en" : "tr", notify_email: $("cm-mail").checked }).select("id,visibility").single();
  btn.disabled = false;
  if (error) {
    const m = error.message || "";
    st.textContent = /rate_limit/.test(m) ? t("Kısa sürede çok yorum yazdın. Biraz sonra tekrar dene.", "You have posted a lot in a short time. Please try again later.")
      : /duplicate/.test(m) ? t("Bu yorumu zaten göndermişsin.", "You have already posted this comment.")
      : t("Yorum gönderilemedi; lütfen tekrar dene.", "Could not post your comment; please try again.");
    return;
  }
  f.reset(); $("cm-stars").clear(); YS.track("event", "comment_sent");
  st.textContent = data.visibility === "published" ? t("Yorumun yayında. Teşekkürler.", "Your comment is live. Thank you.") : t("Yorumun bize ulaştı. Kısa bir incelemeden sonra yayımlanacak.", "We got your comment. It will be published after a short review.");
  show();
}

// Hesabım sayfası ve üst çubuktaki zil
export async function account() {
  const box = $("mycm-list"), nbox = $("notif-list"), bell = $("bell");
  if (!user) { bell.hidden = true; return; }
  const [{ data: cs, error }, { data: ns }] = await Promise.all([db.rpc("my_comments"), db.from("comment_notifications").select("id,comment_id,kind,status,created_at,read_at").order("created_at", { ascending: false }).limit(30)]);
  if (error) { $("mycm-sec").hidden = $("notif-sec").hidden = bell.hidden = true; return; }
  mine = new Map((cs || []).map((c) => [c.id, c]));
  $("mycm-sec").hidden = false;
  box.replaceChildren(...(cs || []).map((c) => { const a = card({ ...c, author_name: t("Sen", "You") }, c.visibility !== "published"); return a; }));
  if (!cs?.length) box.append(el("p", "small", t("Henüz yorum yazmadın.", "You haven't written any comments yet.")));
  const list = ns || [], unread = list.filter((n) => !n.read_at);
  bell.hidden = !unread.length; $("bell-n").textContent = unread.length || "";
  $("notif-sec").hidden = !list.length;
  nbox.replaceChildren(...list.map((n) => {
    const c = mine.get(n.comment_id), d = el("div", "fb-item" + (n.read_at ? "" : " new"));
    const what = n.kind === "reply" ? t("Yorumuna yanıt geldi", "You got a reply to your comment") : n.kind === "approved" ? t("Yorumun yayımlandı", "Your comment was published") : t("Yorumunun durumu değişti: ", "Your comment's status changed: ") + t(...(STATUS[n.status] || STATUS.read));
    d.append(el("b", null, what), el("span", "small", " · " + day(n.created_at)));
    if (c) d.append(el("p", "small", "“" + (c.body.length > 120 ? c.body.slice(0, 120) + "…" : c.body) + "”"));
    if (n.kind === "reply" && c?.reply) d.append(el("p", null, c.reply));
    return d;
  }));
  // Hesabım sayfasında görüldü sayılır
  if (YS.page === "account" && unread.length) {
    await db.from("comment_notifications").update({ read_at: new Date().toISOString() }).in("id", unread.map((n) => n.id));
    bell.hidden = true;
  }
}
