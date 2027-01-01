// Yorum e-postaları: bekleyen bildirimleri Google Workspace SMTP ile gönderir.
// Yalnız yönetici çağırabilir (yönetim paneli). Tek gizli değer SMTP_PASS; Supabase > Edge Functions > Secrets içinde durur, koda yazılmaz.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import nodemailer from "npm:nodemailer@11.2.0";
import { DENEME, mesaj } from "./mesaj.js";

const FROM = "destek@yilmazstudio.com";
const ORIGINS = ["https://yilmazstudio.com", "https://www.yilmazstudio.com", "https://onizleme.yilmazstudio.com"];
const key = (dict: string, old: string) => { try { return JSON.parse(Deno.env.get(dict) ?? "{}").default ?? Deno.env.get(old)!; } catch { return Deno.env.get(old)!; } };
const url = Deno.env.get("SUPABASE_URL")!, opt = { auth: { persistSession: false } };

Deno.serve(async (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  const cors = { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
  const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out({ error: "method" }, 405);
  const { deneme = false } = await req.json().catch(() => ({}));

  const auth = req.headers.get("authorization") ?? "";
  const caller = createClient(url, key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), { ...opt, global: { headers: { Authorization: auth } } });
  const { data: admin } = await caller.rpc("is_admin");
  if (admin !== true) return out({ error: "not_allowed" }, 403);

  const pass = (Deno.env.get("SMTP_PASS") ?? "").replace(/\s+/g, "");
  if (!pass) return out({ error: "no_password" }, 503);
  const smtp = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: FROM, pass } });
  const send = (to: string, r: Record<string, unknown>, mark = "") => {
    const m = mesaj(r);
    return smtp.sendMail({ from: { name: "Yılmaz Studio", address: FROM }, to: { name: "", address: to }, subject: mark + m.subject, html: m.html, text: m.text, headers: { "List-Unsubscribe": `<${m.stop}>`, "Auto-Submitted": "auto-generated" } });
  };
  const db = createClient(url, key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), opt);
  let sent = 0, failed = 0;
  try {
    await smtp.verify(); // şifre yanlışsa bildirimlerin deneme hakkı harcanmasın, panel sebebi söylesin
    if (deneme) { // örnekler yalnız yöneticinin kendi adresine gider
      const { data: u } = await caller.auth.getUser(auth.replace(/^Bearer /i, ""));
      for (const r of DENEME) { await send(u.user!.email!, r, "[Deneme] "); sent++; }
      return out({ sent, failed });
    }
    const { data: rows, error } = await db.rpc("claim_comment_emails", { p_limit: 20 });
    if (error) return out({ error: "database" }, 500);
    for (const r of rows ?? []) {
      try { await send(r.email, r); sent++; }
      catch (e) { failed++; console.error("gonderilemedi", (e as { code?: string }).code, (e as { responseCode?: number }).responseCode); await db.rpc("release_comment_email", { p_id: r.id }); }
    }
    return out({ sent, failed });
  } catch (e) {
    const c = (e as { code?: string }).code ?? "unknown"; console.error("hata", c, (e as { responseCode?: number }).responseCode, "uygulama sifresi bicimi:", /^[a-z]{16}$/i.test(pass));
    return out({ error: c === "EAUTH" ? "password_refused" : "send_failed", code: c, sent }, 502);
  } finally { smtp.close(); }
});