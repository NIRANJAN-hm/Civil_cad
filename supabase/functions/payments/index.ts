// Supabase Edge Function "payments": Razorpay checkout for the cart.
//   { action: "create", items: [product ids] }  -> creates a Razorpay order (prices from the database)
//   { action: "verify", razorpay_* fields }     -> checks the payment signature and gives access
//   Razorpay webhook "order.paid"               -> same as verify, in case the buyer closes the page
// Deploy with "Verify JWT" OFF (Razorpay's webhook has no Supabase login); users are checked below.
// Required secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, ALLOWED_ORIGIN
import { createClient } from "jsr:@supabase/supabase-js@2";

const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID")!;
const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET")!;
const WEBHOOK_SECRET = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") ?? "";
const PRODUCT_ID = /^[a-z0-9-]{2,60}$/;

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function createOrder(userId: string, email: string, body: Record<string, unknown>) {
  const raw = Array.isArray(body.items) ? body.items : [];
  const ids = [...new Set(raw.filter((id): id is string => typeof id === "string" && PRODUCT_ID.test(id)))];
  if (!ids.length || ids.length > 50 || ids.length !== raw.length) return json({ error: "Your cart looks invalid. Please refresh the page." });

  const { data: products, error } = await admin.from("products").select("id, title, price_inr").in("id", ids).eq("active", true);
  if (error) return json({ error: "Checkout isn't available right now. Please try again." }, 500);
  if (products.length !== ids.length) return json({ error: "Some items in your cart are no longer available. Please refresh the page." });

  const amount = products.reduce((sum, p) => sum + p.price_inr, 0);
  if (amount < 1) return json({ error: "Your cart total must be more than ₹0." });

  const items = products.map((p) => ({ product_id: p.id, price_inr: p.price_inr }));
  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({ user_id: userId, amount_inr: amount, items })
    .select("id")
    .single();
  if (orderError) return json({ error: "Checkout isn't available right now. Please try again." }, 500);

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${btoa(`${KEY_ID}:${KEY_SECRET}`)}` },
    body: JSON.stringify({ amount: amount * 100, currency: "INR", receipt: order.id, notes: { order_id: order.id, user_id: userId } }),
  });
  if (!res.ok) {
    console.error("Razorpay order failed", res.status, await res.text());
    await admin.from("orders").update({ status: "failed" }).eq("id", order.id);
    return json({ error: "Payment couldn't be started. Please try again." }, 502);
  }
  const rzpOrder = await res.json();
  await admin.from("orders").update({ razorpay_order_id: rzpOrder.id }).eq("id", order.id);

  const { data: profile } = await admin.from("profiles").select("full_name, phone").eq("id", userId).maybeSingle();
  return json({
    key_id: KEY_ID,
    order_id: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    description: products.length === 1 ? products[0].title : `${products.length} items`,
    prefill: { name: profile?.full_name ?? "", email, contact: profile?.phone ?? "" },
  });
}

async function verifyPayment(userId: string, body: Record<string, unknown>) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body;
  if (typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string") {
    return json({ error: "Invalid request." }, 400);
  }

  const { data: order } = await admin
    .from("orders")
    .select("status")
    .eq("razorpay_order_id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!order) return json({ error: "We couldn't find this order." }, 404);

  const expected = await hmacHex(KEY_SECRET, `${orderId}|${paymentId}`);
  if (!safeEqual(expected, signature)) return json({ error: "Payment couldn't be verified." }, 400);

  if (order.status === "created") {
    const { error } = await admin.rpc("fulfill_order", { p_razorpay_order_id: orderId, p_payment_id: paymentId });
    if (error) return json({ error: "Payment received, but access couldn't be added yet." }, 500);
  }
  return json({ ok: true });
}

async function handleWebhook(req: Request, signature: string) {
  const raw = await req.text();
  if (!WEBHOOK_SECRET || !safeEqual(await hmacHex(WEBHOOK_SECRET, raw), signature)) return new Response("Invalid signature", { status: 400 });

  const event = JSON.parse(raw);
  if (event.event === "order.paid") {
    const orderId = event.payload?.order?.entity?.id;
    const paymentId = event.payload?.payment?.entity?.id;
    if (orderId && paymentId) {
      const { error } = await admin.rpc("fulfill_order", { p_razorpay_order_id: orderId, p_payment_id: paymentId });
      // Non-200 makes Razorpay retry later
      if (error) return new Response("Retry", { status: 500 });
    }
  }
  return new Response("ok");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const webhookSignature = req.headers.get("x-razorpay-signature");
  if (webhookSignature) return handleWebhook(req, webhookSignature);

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const user = token ? (await admin.auth.getUser(token)).data.user : null;
  if (!user) return json({ error: "Please log in to pay." }, 401);

  const body = await req.json().catch(() => ({}));
  if (body.action === "create") return createOrder(user.id, user.email ?? "", body);
  if (body.action === "verify") return verifyPayment(user.id, body);
  return json({ error: "Invalid request." }, 400);
});
