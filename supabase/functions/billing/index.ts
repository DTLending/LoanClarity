// LoanClarity billing: start a Stripe Checkout (14-day trial, card required) or open the Stripe billing portal.
// Called by a signed-in LO from the Account page. Secrets: STRIPE_SECRET_KEY.
// Optional overrides for live mode: STRIPE_PRICE_MONTHLY, STRIPE_PRICE_FOUNDING, STRIPE_PRICE_YEARLY.
import { createClient } from "npm:@supabase/supabase-js@2";

const PRICES = {
  monthly: Deno.env.get("STRIPE_PRICE_MONTHLY") || "price_1Uj27HFZPkmAqJEp9dEF7u9L",   // $79 / month (sandbox)
  founding: Deno.env.get("STRIPE_PRICE_FOUNDING") || "price_1Uj28qFZPkmAqJEpaIPkAL11", // $49 / month, first 100 (sandbox)
  yearly: Deno.env.get("STRIPE_PRICE_YEARLY") || "price_1Uj28HFZPkmAqJEpvZR6XN6M",     // $790 / year (sandbox)
};
const FOUNDING_LIMIT = 100;
const TRIAL_DAYS = 14;
const SITE = "https://loanclarity.com";
const ALLOWED_ORIGIN = /^https:\/\/((www\.)?loanclarity\.com|([a-z0-9-]+\.)?loanclarity-3ji\.pages\.dev)$/;

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN.test(origin) ? origin : SITE,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

async function stripe(path: string, params: Record<string, string>) {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const data = await r.json();
  if (!r.ok) throw new Error("stripe " + path + ": " + (data?.error?.message || r.status));
  return data;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const headers = cors(origin);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(jwt);
  const user = auth?.user;
  if (!user) return json({ error: "signin" }, 401);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty */ }
  const back = (ALLOWED_ORIGIN.test(origin) ? origin : SITE) + "/account";

  const { data: sub } = await admin.from("subscriptions").select("*").eq("owner_id", user.id).maybeSingle();

  try {
    if (body.action === "portal") {
      if (!sub?.stripe_customer_id) return json({ error: "no_customer" }, 400);
      const s = await stripe("billing_portal/sessions", { customer: sub.stripe_customer_id, return_url: back });
      return json({ url: s.url });
    }

    if (body.action === "checkout") {
      if (sub?.status === "comped") return json({ error: "comped" }, 400);
      if (sub && ["trialing", "active", "past_due"].includes(sub.status)) return json({ error: "already" }, 400);
      const yearly = body.plan === "yearly";
      let plan = yearly ? "yearly" : "monthly";
      if (!yearly) {
        const { count } = await admin.from("subscriptions").select("owner_id", { count: "exact", head: true })
          .eq("plan", "founding").in("status", ["trialing", "active", "past_due"]);
        if ((count ?? 0) < FOUNDING_LIMIT) plan = "founding";
      }
      let customer = sub?.stripe_customer_id as string | undefined;
      if (!customer) {
        const c = await stripe("customers", { email: user.email || "", "metadata[owner_id]": user.id });
        customer = c.id as string;
        await admin.from("subscriptions").upsert({ owner_id: user.id, stripe_customer_id: customer, status: sub?.status || "none" });
      }
      const params: Record<string, string> = {
        mode: "subscription",
        customer: customer!,
        client_reference_id: user.id,
        "line_items[0][price]": PRICES[plan as keyof typeof PRICES],
        "line_items[0][quantity]": "1",
        payment_method_collection: "always",
        allow_promotion_codes: "true",
        "subscription_data[metadata][owner_id]": user.id,
        "subscription_data[metadata][plan]": plan,
        success_url: back + "?billing=success",
        cancel_url: back + "?billing=cancel",
      };
      // One free trial per account.
      if (!sub?.stripe_subscription_id) params["subscription_data[trial_period_days]"] = String(TRIAL_DAYS);
      const s = await stripe("checkout/sessions", params);
      return json({ url: s.url, plan });
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    console.error(String(e));
    return json({ error: "stripe" }, 502);
  }
});
