// =========================================================================
// CashAuto — odesílání pošty z administrace (Supabase Edge Function „send-mail“)
//
// Volá ji administrace (assets/js/backend.js → AKbackend.mail.send) s přihlašovacím
// tokenem správce. Funkce:
//   1) ověří, že volající je přihlášený správce (profiles.role = 'staff'),
//   2) ověří, že smí psát ze zvolené adresy (tabulka mail_accounts: vlastní nebo společná),
//   3) odešle zprávu přes SMTP poštovní schránky (Seznam Email Profi),
//   4) zapíše výsledek do mail_messages (přehled „Odeslané“ v administraci).
//
// Hesla ke schránkám NEJSOU v repozitáři ani v databázi — jen v tajných proměnných funkce:
//   supabase secrets set MAIL_PASSWORDS='{"info@cashauto.cz":"…","jmeno@cashauto.cz":"…"}'
// Volitelné: MAIL_SMTP_HOST (výchozí smtp.seznam.cz), MAIL_SMTP_PORT (465),
//            MAIL_ALLOWED_ORIGINS (výchozí https://cashauto.cz,https://www.cashauto.cz).
// Nasazení a celý postup: tools/OSTRY-PROVOZ.md, část „Pošta v administraci“.
// =========================================================================
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const ORIGINS = (Deno.env.get("MAIL_ALLOWED_ORIGINS") ?? "https://cashauto.cz,https://www.cashauto.cz").split(",").map((s) => s.trim()).filter(Boolean);
const HOST = Deno.env.get("MAIL_SMTP_HOST") ?? "smtp.seznam.cz";
const PORT = Number(Deno.env.get("MAIL_SMTP_PORT") ?? "465");
const HOURLY_LIMIT = 60;           // zpráv na jednoho správce za hodinu
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/;

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(req: Request, status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json; charset=utf-8" } });
}
// hlavičky: žádné konce řádků (ochrana proti podvržení hlaviček)
const line = (v: unknown, max: number) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
const addresses = (v: unknown) => String(v ?? "").split(/[,;\s]+/).map((a) => a.trim().toLowerCase()).filter(Boolean);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "Nepodporovaný požadavek." });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1) kdo volá
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth, error: authError } = await db.auth.getUser(jwt);
  const user = auth?.user;
  if (authError || !user) return reply(req, 401, { ok: false, error: "Přihlášení vypršelo. Přihlaste se znovu." });
  const { data: profile } = await db.from("profiles").select("role, name").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "staff") return reply(req, 403, { ok: false, error: "Poštu mohou odesílat jen správci." });

  // 2) co posílá
  let m: Record<string, unknown>;
  try { m = await req.json(); } catch { return reply(req, 400, { ok: false, error: "Neplatný požadavek." }); }
  const from = line(m.from, 200).toLowerCase(), to = addresses(m.to), cc = addresses(m.cc);
  const subject = line(m.subject, 200), body = String(m.body ?? "").replace(/\r\n?/g, "\n").trimEnd(), caseId = line(m.case_id, 40);
  if (!EMAIL.test(from)) return reply(req, 400, { ok: false, error: "Vyberte adresu odesílatele." });
  if (!to.length || [...to, ...cc].some((a) => !EMAIL.test(a))) return reply(req, 400, { ok: false, error: "Zkontrolujte adresy příjemců." });
  if (to.length + cc.length > 10) return reply(req, 400, { ok: false, error: "Jedna zpráva může mít nejvýše 10 příjemců." });
  if (!subject || body.length < 2) return reply(req, 400, { ok: false, error: "Doplňte předmět a text zprávy." });
  if (body.length > 20000) return reply(req, 400, { ok: false, error: "Zpráva je příliš dlouhá." });

  // 3) smí psát z této adresy?
  const { data: account } = await db.from("mail_accounts").select("address, display_name, user_id, shared").eq("address", from).maybeSingle();
  if (!account || !(account.shared || account.user_id === user.id)) return reply(req, 403, { ok: false, error: "Z této adresy nemáte oprávnění psát." });

  // 4) pojistka proti zneužití účtu
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from("mail_messages").select("id", { count: "exact", head: true }).eq("sent_by", user.id).gte("created_at", since);
  if ((count ?? 0) >= HOURLY_LIMIT) return reply(req, 429, { ok: false, error: "Dosáhli jste hodinového limitu odeslaných zpráv. Zkuste to později." });

  const record = (status: "sent" | "failed", error: string | null) => db.from("mail_messages").insert({
    sent_by: user.id, sender_name: profile.name ?? "", from_address: from, to_address: to.join(", "), cc: cc.join(", "),
    subject, body, case_id: caseId, status, error,
  });

  let password = "";
  try { password = String(JSON.parse(Deno.env.get("MAIL_PASSWORDS") ?? "{}")[from] ?? ""); } catch { password = ""; }
  if (!password) {
    await record("failed", "Schránka nemá na serveru nastavené heslo (MAIL_PASSWORDS).");
    return reply(req, 500, { ok: false, error: "Schránka " + from + " ještě není na serveru připojená. Obraťte se na vlastníka projektu." });
  }

  // 5) odeslání; kopie jde i do schránky odesílatele, aby měl zprávu u sebe
  try {
    const transport = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: from, pass: password } });
    await transport.sendMail({
      from: { name: account.display_name, address: from },
      to, cc: cc.length ? cc : undefined, bcc: from, replyTo: from,
      subject, text: body,
    });
  } catch (e) {
    const detail = line((e as Error)?.message ?? e, 300);
    await record("failed", detail);
    return reply(req, 502, { ok: false, error: "Poštovní server zprávu nepřijal. Zkuste to znovu, případně ji pošlete ze schránky." });
  }
  await record("sent", null);
  return reply(req, 200, { ok: true });
});
