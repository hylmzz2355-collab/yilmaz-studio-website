// İş birliği başvurusu: kaydeder ve stüdyoya e-posta atar. Ziyaretçi giriş yapmadan çağırır; sınırlar submit_business_inquiry içinde.
// Tek gizli değer SMTP_PASS (yorum-eposta ile aynı); Supabase > Edge Functions > Secrets içinde durur, koda yazılmaz.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import nodemailer from "npm:nodemailer@11.2.0";

const STUDIO = "destek@yilmazstudio.com";
const ORIGINS = ["https://yilmazstudio.com", "https://www.yilmazstudio.com", "https://onizleme.yilmazstudio.com"];
const PLATFORM: Record<string, string> = { youtube: "YouTube", twitch: "Twitch", tiktok: "TikTok", instagram: "Instagram", other: "Diğer" };
const KIND: Record<string, string> = { key: "Oyun anahtarı", promo: "Tanıtım", sponsor: "Sponsorluk", other: "Diğer" };
const key = (dict: string, old: string) => { try { return JSON.parse(Deno.env.get(dict) ?? "{}").default ?? Deno.env.get(old)!; } catch { return Deno.env.get(old)!; } };
const line = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);

Deno.serve(async (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  const cors = { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
  const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out({ error: "method" }, 405);
  const raw = await req.text();
  if (raw.length > 20000) return out({ error: "invalid" }, 413);
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return out({ error: "invalid" }, 400); }
  if (!b || typeof b !== "object") return out({ error: "invalid" }, 400);
  if (b.website) return out({ ok: true }); // bal küpü: yalnız robotlar doldurur

  let link = line(b.link, 300);
  if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
  const r = { name: line(b.name, 100), email: line(b.email, 254).toLowerCase(), link: link.slice(0, 300), platform: String(b.platform ?? ""), followers: line(b.followers, 30), kind: String(b.kind ?? ""), message: String(b.message ?? "").replace(/\r\n?/g, "\n").trim(), lang: b.lang === "en" ? "en" : "tr" };
  if (b.consent !== true || r.name.length < 2 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(r.email) || !/^https?:\/\/[^\s/]+\.[^\s]{2,}$/i.test(r.link) || !Object.hasOwn(PLATFORM, r.platform) || !Object.hasOwn(KIND, r.kind) || r.message.length < 10 || r.message.length > 3000) return out({ error: "invalid" }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: id, error } = await db.rpc("submit_business_inquiry", { p_name: r.name, p_email: r.email, p_link: r.link, p_platform: r.platform, p_followers: r.followers, p_kind: r.kind, p_message: r.message, p_lang: r.lang });
  if (error) { console.error("kayit", error.code); return out({ error: "database" }, 500); }
  if (!id) return out({ error: "too_many" }, 429);

  // Başvuru kaydedildi. E-posta gitmezse başvuru yine panelde durur ve orada "e-posta gitmedi" diye görünür.
  const pass = (Deno.env.get("SMTP_PASS") ?? "").replace(/\s+/g, "");
  if (pass) {
    const smtp = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: STUDIO, pass } });
    try {
      await smtp.sendMail({
        from: { name: "Yılmaz Studio sitesi", address: STUDIO }, to: STUDIO, replyTo: { name: r.name, address: r.email }, subject: `[İş Birliği] ${KIND[r.kind]}: ${r.name}`,
        text: [`Ad: ${r.name}`, `E-posta: ${r.email}`, `Kanal / profil: ${r.link}`, `Platform: ${PLATFORM[r.platform]}`, `Abone / takipçi: ${r.followers || "yazmadı"}`, `Talep: ${KIND[r.kind]}`, `Dil: ${r.lang === "en" ? "İngilizce" : "Türkçe"}`, "", r.message, "", "--", "Bu e-postayı yanıtlarsan yanıtın başvuran kişiye gider. Başvurular sitenin yönetim panelinde de durur.", "Bağlantıyı açmadan önce adresine bak; formu herkes doldurabilir."].join("\n"),
      });
      await db.from("business_inquiries").update({ mailed_at: new Date().toISOString() }).eq("id", id);
    } catch (e) { console.error("e-posta", (e as { code?: string }).code, (e as { responseCode?: number }).responseCode); } finally { smtp.close(); }
  }
  return out({ ok: true });
});