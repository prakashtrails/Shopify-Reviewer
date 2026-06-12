// Receives Shopify webhooks. Verifies HMAC, then routes by topic.
//   orders/fulfilled, orders/create  -> schedule a review request
//   app/uninstalled                  -> mark shop uninstalled, scrub token
//   customers/redact, shop/redact, customers/data_request -> GDPR
//
// The shop is identified by the X-Shopify-Shop-Domain header.

import { adminClient } from "../_shared/supabase.ts";
import { json, preflight } from "../_shared/cors.ts";
import { verifyShopifyHmac } from "../_shared/shopify.ts";

const db = adminClient();

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const topic = req.headers.get("x-shopify-topic") ?? "";
  const shopDomain = req.headers.get("x-shopify-shop-domain") ?? "";
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  const raw = await req.text();

  const { data: shop } = await db
    .from("shops")
    .select("id, shop_domain, webhook_secret, settings")
    .eq("shop_domain", shopDomain)
    .maybeSingle();

  // Verify against either the shop-specific secret or the app-level secret.
  const secret =
    shop?.webhook_secret ?? Deno.env.get("SHOPIFY_API_SECRET") ?? "";
  const valid = await verifyShopifyHmac(raw, hmac, secret);
  if (!valid) return json({ error: "Invalid HMAC" }, 401);
  if (!shop) return json({ ok: true }); // 200 so Shopify stops retrying

  const payload = JSON.parse(raw || "{}");

  try {
    switch (topic) {
      case "orders/fulfilled":
      case "orders/create":
        await scheduleRequest(shop, payload, topic);
        break;
      case "app/uninstalled":
        await db
          .from("shops")
          .update({
            uninstalled_at: new Date().toISOString(),
            access_token: null,
          })
          .eq("id", shop.id);
        break;
      case "customers/redact":
        await db
          .from("reviews")
          .update({ author_email: null, author_name: "Anonymous", ip: null })
          .eq("shop_id", shop.id)
          .eq("author_email", payload?.customer?.email ?? "__none__");
        break;
      case "shop/redact":
        await db.from("shops").delete().eq("id", shop.id);
        break;
      default:
        // customers/data_request and anything else: acknowledge.
        break;
    }
  } catch (e) {
    console.error("webhook error", topic, e);
    // Still 200 — we don't want infinite Shopify retries for app-side bugs.
  }
  return json({ ok: true });
});

async function scheduleRequest(shop: any, order: any, topic: string) {
  const settings = shop.settings?.collect ?? {};
  // Only schedule on the configured trigger (default: fulfillment).
  const trigger = settings.trigger ?? "fulfilled";
  if (trigger === "fulfilled" && topic !== "orders/fulfilled") return;
  if (trigger === "order" && topic !== "orders/create") return;

  const email = order?.email ?? order?.customer?.email;
  if (!email) return;

  // Don't double-schedule for the same order.
  const { data: existing } = await db
    .from("review_requests")
    .select("id")
    .eq("shop_id", shop.id)
    .eq("shopify_order_id", order.id)
    .maybeSingle();
  if (existing) return;

  const delayDays = Number(settings.delay_days ?? 5);
  const scheduledAt = new Date(Date.now() + delayDays * 86400_000);

  const lineItems = (order.line_items ?? []).map((li: any) => ({
    id: li.product_id,
    title: li.title,
    handle: li.handle ?? null,
    image: null,
  }));

  await db.from("review_requests").insert({
    shop_id: shop.id,
    shopify_order_id: order.id,
    order_name: order.name,
    customer_name:
      order?.customer?.first_name ??
      order?.billing_address?.first_name ??
      "there",
    customer_email: email,
    line_items: lineItems,
    scheduled_at: scheduledAt.toISOString(),
    status: "scheduled",
  });
}
