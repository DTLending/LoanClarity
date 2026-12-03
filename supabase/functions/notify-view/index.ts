// Emails the loan officer when a borrower opens a comparison share link.
// Called from the borrower page (/view#token) once per open (not on refresh).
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let token = "";
  try { token = String((await req.json()).token || ""); } catch { /* ignore */ }
  if (!/^[0-9a-f]{48}$/.test(token)) return json({ sent: false });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: a, error } = await admin.rpc("claim_view_alert", { share_token: token });
  if (error) { console.error("claim_view_alert", error.message); return json({ sent: false }); }
  if (!a || !a.to) return json({ sent: false });

  const pass = Deno.env.get("ALERT_SMTP_PASSWORD");
  if (!pass) { console.error("ALERT_SMTP_PASSWORD not set"); return json({ sent: false }); }
  const user = Deno.env.get("ALERT_SMTP_USER") || "team@loanclarity.com";

  const who = a.client_name || "Your borrower";
  const what = a.title || "your comparison";
  const views = Number(a.view_count) || 1;
  const first = (a.lo_name || "").split(/\s+/)[0];
  const subject = `${who} just opened ${a.client_name ? "their" : "your"} LoanClarity comparison`;
  const text = `${first ? "Hi " + first + ",\n\n" : ""}${who} just opened "${what}".\n` +
    `Total opens of this link: ${views}.\n\nNow is a great time to follow up.\n\nOpen LoanClarity: https://loanclarity.com/app\n\n` +
    `You get this because view alerts are on. Turn them off on your Account page: https://loanclarity.com/account`;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1d2935">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;border:1px solid #e1e7ec">
<tr><td style="padding:22px 28px;border-bottom:1px solid #e1e7ec;font-family:Georgia,serif;font-size:22px;color:#122c44">Loan<span style="color:#aa7d36">Clarity</span></td></tr>
<tr><td style="padding:26px 28px">
${first ? `<p style="margin:0 0 14px;font-size:15px">Hi ${esc(first)},</p>` : ""}
<p style="margin:0 0 8px;font-size:18px;font-weight:bold;color:#122c44">${esc(who)} just opened your comparison.</p>
<p style="margin:0 0 4px;font-size:15px">${esc(what)}</p>
<p style="margin:0 0 20px;font-size:13px;color:#5b6b78">Total opens of this link: ${views}</p>
<p style="margin:0 0 22px;font-size:15px">Now is a great time to follow up while it's fresh.</p>
<a href="https://loanclarity.com/app" style="display:inline-block;background:#122c44;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;font-size:15px">Open LoanClarity</a>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e1e7ec;font-size:12px;color:#7a8894">You get this because view alerts are on. <a href="https://loanclarity.com/account" style="color:#7a8894">Turn them off on your Account page</a>.</td></tr>
</table></td></tr></table></body></html>`;

  const smtp = new SMTPClient({ connection: { hostname: "smtp.gmail.com", port: 465, tls: true, auth: { username: user, password: pass } } });
  try {
    await smtp.send({ from: `LoanClarity <${user}>`, to: a.to, subject, content: text, html });
    await smtp.close();
    return json({ sent: true });
  } catch (e) {
    console.error("smtp", String(e));
    try { await smtp.close(); } catch { /* ignore */ }
    return json({ sent: false });
  }
});
