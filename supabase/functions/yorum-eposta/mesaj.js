// Yorum e-postalarının metni. Dış bağımlılığı yok; Node ile de denenebilir.
const SITE = "https://yilmazstudio.com";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const line = (s) => String(s ?? "").replace(/[\r\n]+/g, " ").trim();

const T = {
  tr: {
    hi: (n) => `Merhaba ${n},`, yours: "Senin yorumun", ours: "Yanıtımız", open: "Yorumu sitede aç",
    why: "Bu e-postayı, yorum yazarken haber verilmesini istediğin için aldın.", stop: "Yorum e-postalarını kapat",
    reply: ["Yorumuna yanıt geldi", "Usta's Legacy için yazdığın yorumu yanıtladık."],
    approved: ["Yorumun yayında", "Usta's Legacy için yazdığın yorum onaylandı ve sitede yayımlandı."],
    planned: ["Yorumun planlandı", "Yazdığını yapılacaklar listemize aldık."],
    resolved: ["Yorumun çözüldü", "Yazdığın konu çözüldü olarak işaretlendi."],
  },
  en: {
    hi: (n) => `Hi ${n},`, yours: "Your comment", ours: "Our reply", open: "Open the comment on the site",
    why: "You got this email because you asked to be notified when you wrote your comment.", stop: "Turn off comment emails",
    reply: ["You have a reply to your comment", "We replied to your comment about Usta's Legacy."],
    approved: ["Your comment is live", "Your comment about Usta's Legacy was approved and is now on the site."],
    planned: ["Your comment is planned", "We added what you wrote to our to-do list."],
    resolved: ["Your comment is resolved", "What you wrote about was marked as resolved."],
  },
};

/** r: { kind, status, lang, author_name, body, reply, mail_token } */
export function mesaj(r) {
  const lang = r.lang === "en" ? "en" : "tr", t = T[lang];
  const [subject, lead] = t[r.kind === "status" ? (r.status === "planned" ? "planned" : "resolved") : r.kind === "approved" ? "approved" : "reply"];
  const open = `${SITE}/?lang=${lang}#comments`, stop = `${SITE}/?lang=${lang}#unsubscribe&y=${encodeURIComponent(r.mail_token)}`;
  const reply = r.kind === "reply" ? r.reply : null, name = line(r.author_name);
  const box = (title, text, color) => `<p style="margin:22px 0 6px;font-size:14px;color:#625849">${title}</p><div style="border-left:3px solid ${color};padding:2px 0 2px 14px;font-size:16px;line-height:1.55;white-space:pre-wrap">${esc(text)}</div>`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${subject}</title></head>
<body style="margin:0;background:#F4ECDD;color:#1E1B18;font-family:Georgia,'Times New Roman',serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FBF6EC;border:1px solid #D8CAB0"><tr><td style="padding:28px 26px">
<img src="${SITE}/assets/logo-icon.png" width="44" height="44" alt="Yılmaz Studio" style="display:block;border:0">
<h1 style="margin:18px 0 14px;font-size:24px;line-height:1.25;color:#A8332A">${subject}</h1>
<p style="margin:0;font-size:16px;line-height:1.55">${esc(t.hi(name))}<br>${lead}</p>
${reply ? box(t.ours, reply, "#A8332A") : ""}${box(t.yours, r.body, "#D8CAB0")}
<p style="margin:26px 0 0"><a href="${open}" style="display:inline-block;background:#1E1B18;color:#FBF6EC;text-decoration:none;padding:11px 18px;font-size:16px">${t.open}</a></p>
</td></tr></table>
<p style="max-width:560px;margin:16px auto 0;font-size:13px;line-height:1.5;color:#625849">${t.why} <a href="${stop}" style="color:#625849">${t.stop}</a><br>Yılmaz Studio · <a href="${SITE}" style="color:#625849">yilmazstudio.com</a></p>
</td></tr></table></body></html>`;
  const text = [t.hi(name), lead, "", ...(reply ? [t.ours + ":", reply, ""] : []), t.yours + ":", r.body, "", `${t.open}: ${open}`, "", t.why, `${t.stop}: ${stop}`, "", "Yılmaz Studio, yilmazstudio.com"].join("\n");
  return { subject, html, text, stop };
}

const D = { author_name: "Hüseyin", mail_token: "00000000-0000-0000-0000-000000000000" };
export const DENEME = [
  { ...D, kind: "reply", lang: "tr", body: "Örnek yorum: Radyonun arka kapağını çıkarırken vidalar çok küçük görünüyor.", reply: "Örnek yanıt: Teşekkürler! Vidaları bir sonraki sürümde büyüteceğiz." },
  { ...D, kind: "status", status: "planned", lang: "tr", body: "Örnek yorum: Dükkânda kediyi sevebilsek güzel olurdu." },
  { ...D, kind: "reply", lang: "en", body: "Sample comment: The screws on the radio's back cover look very small.", reply: "Sample reply: Thank you! We will make them bigger in the next version." },
];