// OAuth install flow — only needed for the public App Store path. For a single
// store you can skip this and paste a custom-app token in Settings instead.
//
//   GET /shopify-oauth?shop=foo.myshopify.com        -> redirect to Shopify consent
//   GET /shopify-oauth/callback?shop=&code=&hmac=     -> exchange code, store token,
//                                                        register webhooks
//
// Env: SHOPIFY_API_KEY, SHOPIFY_API_SECRET, APP_URL, SCOPES

import { adminClient } from "../_shared/supabase.ts";
import { json } from "../_shared/cors.ts";

const db = adminClient();
const API_KEY = Deno.env.get("SHOPIFY_API_KEY") ?? "";
const API_SECRET = Deno.env.get("SHOPIFY_API_SECRET") ?? "";
const APP_URL = Deno.env.get("APP_URL") ?? "";
const SCOPES =
  Deno.env.get("SCOPES") ??
  "read_orders,read_products,read_fulfillments,write_discounts,write_price_rules";

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const isCallback = url.pathname.endsWith("/callback");
  const shop = url.searchParams.get("shop") ?? "";
  if (!/^[a-z0-9-]+\.myshopify\.com$/i.test(shop)) {
    return json({ error: "invalid shop" }, 400);
  }

  // ---- Step 1: redirect merchant to Shopify consent screen ----------------
  if (!isCallback) {
    const redirectUri = `${APP_URL}/functions/v1/shopify-oauth/callback`;
    const state = crypto.randomUUID();
    const install =
      `https://${shop}/admin/oauth/authorize?client_id=${API_KEY}` +
      `&scope=${encodeURIComponent(SCOPES)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
    return Response.redirect(install, 302);
  }

  // ---- Step 2: callback — verify HMAC, exchange code ----------------------
  const code = url.searchParams.get("code") ?? "";
  const ok = await verifyOAuthHmac(url.searchParams);
  if (!ok) return json({ error: "hmac verification failed" }, 401);

  const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: API_KEY,
      client_secret: API_SECRET,
      code,
    }),
  });
  const tokenJson = await tokenRes.json();
  const accessToken = tokenJson.access_token;
  if (!accessToken) return json({ error: "token exchange failed" }, 400);

  // Upsert the shop.
  const { data: shopRow } = await db
    .from("shops")
    .upsert(
      {
        shop_domain: shop,
        access_token: accessToken,
        scopes: tokenJson.scope,
        webhook_secret: API_SECRET,
        uninstalled_at: null,
      },
      { onConflict: "shop_domain" },
    )
    .select("id")
    .single();

  await registerWebhooks(shop, accessToken);
  await seedDefaults(shopRow!.id);

  // Send the merchant to the embedded admin.
  return Response.redirect(`${APP_URL.replace("/functions/v1", "")}/admin`, 302);
});

async function verifyOAuthHmac(params: URLSearchParams): Promise<boolean> {
  const hmac = params.get("hmac") ?? "";
  const pairs: string[] = [];
  params.forEach((v, k) => {
    if (k !== "hmac" && k !== "signature") pairs.push(`${k}=${v}`);
  });
  const message = pairs.sort().join("&");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(API_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message),
  );
  const hex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hex === hmac;
}

async function registerWebhooks(shop: string, token: string) {
  const topics = [
    "orders/fulfilled",
    "orders/create",
    "app/uninstalled",
    "customers/redact",
    "shop/redact",
    "customers/data_request",
  ];
  for (const topic of topics) {
    await fetch(`https://${shop}/admin/api/2024-10/webhooks.json`, {
      method: "POST",
      headers: {
        "X-Shopify-Access-Token": token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        webhook: {
          topic,
          address: `${APP_URL}/functions/v1/shopify-webhook`,
          format: "json",
        },
      }),
    }).catch((e) => console.error("webhook register failed", topic, e));
  }
}

async function seedDefaults(shopId: string) {
  await db.from("discount_settings").upsert({ shop_id: shopId }, { onConflict: "shop_id" });
}
