// Supabase Edge Function: returns a 5-minute private download link for a purchase.
// Required secrets: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, ALLOWED_ORIGIN
// (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.)
import { createClient } from "jsr:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const LINK_SECONDS = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const r2 = new AwsClient({
  accessKeyId: Deno.env.get("R2_ACCESS_KEY_ID")!,
  secretAccessKey: Deno.env.get("R2_SECRET_ACCESS_KEY")!,
  service: "s3",
  region: "auto",
});
const R2_BASE = `https://${Deno.env.get("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${Deno.env.get("R2_BUCKET") ?? "kits"}`;

async function denialReason(purchaseId: string, userId: string): Promise<string> {
  const { data: p } = await admin
    .from("purchases")
    .select("expires_at, download_count, max_downloads")
    .eq("id", purchaseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!p) return "We couldn't find this purchase.";
  if (new Date(p.expires_at) <= new Date()) return "Your 90-day access to this purchase has ended.";
  if (p.download_count >= p.max_downloads) return "You've already used the download for this purchase.";
  return "This file isn't ready yet. Please contact us on WhatsApp.";
}

async function signedUrl(filePath: string): Promise<string> {
  const fileName = (filePath.split("/").pop() ?? "download").replace(/["\\\r\n]/g, "");
  const url = new URL(`${R2_BASE}/${filePath.split("/").map(encodeURIComponent).join("/")}`);
  url.searchParams.set("X-Amz-Expires", String(LINK_SECONDS));
  url.searchParams.set("response-content-disposition", `attachment; filename="${fileName}"`);
  const signed = await r2.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
  return signed.url;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const user = token ? (await admin.auth.getUser(token)).data.user : null;
  if (!user) return json({ error: "Please log in again." }, 401);

  const { purchase_id } = await req.json().catch(() => ({}));
  if (typeof purchase_id !== "string" || !UUID.test(purchase_id)) return json({ error: "Invalid request." }, 400);

  const { data: filePath, error } = await admin.rpc("claim_download", {
    p_purchase_id: purchase_id,
    p_user_id: user.id,
  });
  if (error) return json({ error: "Download isn't available right now. Please try again." }, 500);
  // 200 with { error } so the account page can show the exact reason
  if (!filePath) return json({ error: await denialReason(purchase_id, user.id) });

  await admin.from("download_log").insert({
    purchase_id,
    user_id: user.id,
    ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null,
    user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
  });

  return json({ url: await signedUrl(filePath as string) });
});
