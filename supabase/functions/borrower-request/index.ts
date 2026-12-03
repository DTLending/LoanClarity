// Borrower responses from a share link: "I like this one" and "I'd like to see changes".
// Saves the response (record_borrower_request, max 10 per link per hour) and emails the loan officer from team@.
// Secrets: ALERT_SMTP_PASSWORD (Gmail app password for team@loanclarity.com). Optional: ALERT_SMTP_USER.
import { createClient } from "npm:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const num = (v: unknown, min: number, max: number) => {
  const n = Number(String(v ?? "").replace(/[$,%\s]/g, ""));
  return v === null || v === undefined || String(v).trim() === "" || !Number.isFinite(n) || n < min || n > max ? null : n;
};
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  const token = clean(b.token, 64);
  const kind = b.kind === "like" ? "like" : b.kind === "change" ? "change" : "";
  if (!/^[0-9a-f]{48}$/.test(token) || !kind) return json({ ok: false }, 400);
  const scenario = clean(b.scenario, 200);
  const price = kind === "change" ? num(b.price, 1000, 99999999) : null;
  const rate = kind === "change" ? num(b.rate, 0, 24.999) : null;
  let down = "";
  if (kind === "change" && String(b.down ?? "").trim()) {
    const d = num(b.down, 0, 99999999);
    if (d !== null) down = b.downType === "$" ? money(d) : (d <= 100 ? d + "%" : "");
  }
  const notes = clean(b.notes, 1000);
  if (kind === "change" && price === null && rate === null && !down && !notes) return json({ ok: false, error: "empty" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: a, error } = await admin.rpc("record_borrower_request", {
    share_token: token, p_kind: kind, p_scenario: scenario, p_price: price, p_down: down || null, p_rate: rate, p_notes: notes || null,
  });
  if (error) { console.error("record_borrower_request", error.message); return json({ ok: false }, 500); }
  if (!a) return json({ ok: false }, 404);
  if (a.limited) return json({ ok: false, error: "limited" }, 429);

  const pass = Deno.env.get("ALERT_SMTP_PASSWORD");
  if (!pass || !a.to) { console.error("email not sent: missing password or recipient"); return json({ ok: true, emailed: false }); }
  const user = Deno.env.get("ALERT_SMTP_USER") || "team@loanclarity.com";
  const who = a.client_name || "Your borrower";
  const first = (a.lo_name || "").split(/\s+/)[0];
  const opt = scenario || "one of the options";
  const subject = kind === "like" ? `${who} likes "${opt}"` : `${who} would like to see changes`;
  const rows: [string, string][] = [];
  if (kind === "change") {
    rows.push(["Starting from", opt]);
    if (price !== null) rows.push(["Purchase price", money(price)]);
    if (down) rows.push(["Down payment", down]);
    if (rate !== null) rows.push(["Interest rate", rate + "%"]);
  }
  const headline = kind === "like" ? `${who} likes this option:` : `${who} would like to see a new option.`;
  const text = `${first ? "Hi " + first + ",\n\n" : ""}${headline}${kind === "like" ? " " + opt : ""}\n` +
    `Comparison: ${a.title || "(untitled)"}\n` + rows.map(([k, v]) => `${k}: ${v}`).join("\n") + (rows.length ? "\n" : "") +
    (notes ? `\nTheir note:\n${notes}\n` : "") + `\nOpen LoanClarity: https://loanclarity.com/app`;
  const table = rows.map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#5b6b78;font-size:14px">${esc(k)}</td><td style="padding:6px 0;font-size:15px;font-weight:bold;color:#122c44">${esc(v)}</td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1d2935">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;border:1px solid #e1e7ec">
<tr><td style="padding:22px 28px;border-bottom:1px solid #e1e7ec;font-family:Georgia,serif;font-size:22px;color:#122c44">Loan<span style="color:#aa7d36">Clarity</span></td></tr>
<tr><td style="padding:26px 28px">
${first ? `<p style="margin:0 0 14px;font-size:15px">Hi ${esc(first)},</p>` : ""}
<p style="margin:0 0 6px;font-size:18px;font-weight:bold;color:#122c44">${esc(headline)}</p>
${kind === "like" ? `<p style="margin:0 0 14px;font-size:17px;color:#aa7d36;font-weight:bold">${esc(opt)}</p>` : ""}
<p style="margin:0 0 16px;font-size:13px;color:#5b6b78">Comparison: ${esc(a.title || "(untitled)")}</p>
${table ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${table}</table>` : ""}
${notes ? `<div style="margin:0 0 20px;padding:14px 16px;background:#f7f4ec;border-left:4px solid #aa7d36;border-radius:6px;font-size:15px;white-space:pre-wrap">${esc(notes)}</div>` : ""}
<p style="margin:0 0 22px;font-size:15px">${kind === "like" ? "Great time to reach out and lock in next steps." : "Update the comparison and their link will refresh automatically."}</p>
<a href="https://loanclarity.com/app" style="display:inline-block;background:#122c44;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;font-size:15px">Open LoanClarity</a>
</td></tr></table></td></tr></table></body></html>`;

  const smtp = new SMTPClient({ connection: { hostname: "smtp.gmail.com", port: 465, tls: true, auth: { username: user, password: pass } } });
  try {
    await smtp.send({ from: `LoanClarity <${user}>`, to: a.to, subject, content: text, html });
    await smtp.close();
    return json({ ok: true, emailed: true });
  } catch (e) {
    console.error("smtp", String(e));
    try { await smtp.close(); } catch { /* ignore */ }
    return json({ ok: true, emailed: false });
  }
});
