// Stripe -> LoanClarity: keeps public.subscriptions in step with Stripe (trial started, paid, card failed, cancelled).
// Secrets: STRIPE_WEBHOOK_SECRET (whsec_...), STRIPE_SECRET_KEY. Comped accounts are never changed here.
import { createClient } from "npm:@supabase/supabase-js@2";

const enc = new TextEncoder();
async function validSignature(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((p) => { const i = p.indexOf("="); return [p.slice(0, i).trim(), p.slice(i + 1)]; }));
  const t = parts["t"];
  const sigs = header.split(",").filter((p) => p.trim().startsWith("v1=")).map((p) => p.trim().slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // 5-minute tolerance
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(t + "." + payload)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}
const ts = (n: unknown) => (typeof n === "number" && n > 0 ? new Date(n * 1000).toISOString() : null);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const payload = await req.text();
  if (!secret || !(await validSignature(payload, req.headers.get("stripe-signature") || "", secret))) return new Response("bad signature", { status: 400 });
  const event = JSON.parse(payload);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (event.type?.startsWith("customer.subscription.")) {
    const s = event.data.object;
    let owner = s.metadata?.owner_id as string | undefined;
    if (!owner) {
      const { data } = await admin.from("subscriptions").select("owner_id").eq("stripe_customer_id", s.customer).maybeSingle();
      owner = data?.owner_id;
    }
    if (!owner) { console.error("no owner for", s.id); return new Response("ok"); }
    const { data: cur } = await admin.from("subscriptions").select("status, stripe_subscription_id").eq("owner_id", owner).maybeSingle();
    if (cur?.status === "comped") return new Response("ok");
    // Ignore events for an older subscription once a newer one is on file.
    if (cur?.stripe_subscription_id && cur.stripe_subscription_id !== s.id && event.type !== "customer.subscription.created" && s.status !== "active" && s.status !== "trialing") return new Response("ok");
    const item = s.items?.data?.[0];
    const row = {
      owner_id: owner,
      stripe_customer_id: s.customer,
      stripe_subscription_id: s.id,
      status: event.type === "customer.subscription.deleted" ? "canceled" : s.status,
      price_id: item?.price?.id ?? null,
      plan: s.metadata?.plan ?? null,
      trial_end: ts(s.trial_end),
      current_period_end: ts(item?.current_period_end ?? s.current_period_end),
      cancel_at_period_end: !!(s.cancel_at_period_end || s.cancel_at),
    };
    const { error } = await admin.from("subscriptions").upsert(row);
    if (error) { console.error("upsert", error.message); return new Response("db error", { status: 500 }); }
  }
  return new Response("ok");
});
