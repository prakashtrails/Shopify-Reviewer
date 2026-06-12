// Authenticated admin operations that must run server-side because they touch
// the Shopify access token or service-role logic. The dashboard does plain CRUD
// directly via supabase-js (RLS-protected); it only calls here for these.
//
// Auth: requires a valid Supabase user JWT (verify_jwt = true). We resolve the
// caller's shop via shop_members, then act with the service role.
//
// Routes (POST, path after /admin-api/):
//   connect            { shop_domain, access_token }  -> store token + webhooks + shop info
//   sync-products                                       -> cache products for widget/admin
//   send-request-now   { request_id }                  -> send a review email immediately
//   collect-past-orders { days }                       -> create requests for past orders
//   push-discount      { review_id }                   -> create the Shopify discount code
//   create-referral    { advocate_email, ... }         -> create referral + Shopify codes

import { adminClient, userClient } from "../_shared/supabase.ts";
import { json, preflight, errMsg } from "../_shared/cors.ts";
import {
  shopifyRest,
  createDiscountCode,
  type Shop,
} from "../_shared/shopify.ts";
import { sendEmail, emailLayout } from "../_shared/email.ts";
import { DEFAULT_TEMPLATES, renderTemplate } from "../_shared/templates.ts";

const db = adminClient();
const WEBHOOK_TOPICS = [
  "orders/fulfilled",
  "orders/create",
  "app/uninstalled",
  "customers/redact",
  "shop/redact",
];

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // Who is calling?
  const auth = req.headers.get("Authorization");
  const { data: userData } = await userClient(auth).auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "unauthorized" }, 401);

  const { data: member } = await db
    .from("shop_members")
    .select("shop_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!member) return json({ error: "no shop for user" }, 403);
  const shopId = member.shop_id;

  const route = new URL(req.url).pathname.split("/admin-api/")[1]?.replace(/\/$/, "");
  const body = await req.json().catch(() => ({}));

  try {
    switch (route) {
      case "connect":
        return json(await connect(shopId, body));
      case "sync-products":
        return json(await syncProducts(shopId));
      case "send-request-now":
        return json(await sendRequestNow(shopId, body.request_id));
      case "collect-past-orders":
        return json(await collectPastOrders(shopId, Number(body.days ?? 60)));
      case "push-discount":
        return json(await pushDiscount(shopId, body.review_id));
      case "create-referral":
        return json(await createReferral(shopId, body));
      default:
        return json({ error: "not found" }, 404);
    }
  } catch (e) {
    console.error(route, e);
    return json({ error: errMsg(e) }, 500);
  }
});

async function getShop(shopId: string): Promise<Shop & { settings: any; name: string }> {
  const { data } = await db
    .from("shops")
    .select("id, shop_domain, access_token, webhook_secret, settings, name")
    .eq("id", shopId)
    .single();
  return data as any;
}

// ---- connect: store custom-app token, fetch shop info, register webhooks ----
async function connect(shopId: string, body: any) {
  const { shop_domain, access_token } = body;
  if (!shop_domain || !access_token) {
    throw new Error("shop_domain and access_token required");
  }
  const shop: Shop = {
    id: shopId,
    shop_domain,
    access_token,
    webhook_secret: null,
  };
  // Validate by fetching shop info.
  const info = await shopifyRest(shop, "shop.json");
  const s = info.shop;

  await db
    .from("shops")
    .update({
      shop_domain,
      access_token,
      name: s.name,
      email: s.email,
      currency: s.currency,
      webhook_secret: Deno.env.get("SHOPIFY_API_SECRET") ?? access_token,
      uninstalled_at: null,
    })
    .eq("id", shopId);

  // Register webhooks (idempotent-ish: Shopify dedupes by address+topic).
  const appUrl = Deno.env.get("APP_URL") ?? "";
  const results: Record<string, string> = {};
  for (const topic of WEBHOOK_TOPICS) {
    try {
      await shopifyRest(shop, "webhooks.json", {
        method: "POST",
        body: JSON.stringify({
          webhook: {
            topic,
            address: `${appUrl}/functions/v1/shopify-webhook`,
            format: "json",
          },
        }),
      });
      results[topic] = "ok";
    } catch (e) {
      results[topic] = errMsg(e);
    }
  }
  await db.from("discount_settings").upsert({ shop_id: shopId }, { onConflict: "shop_id" });
  return { ok: true, shop: { name: s.name, domain: shop_domain }, webhooks: results };
}

// ---- sync-products: cache product titles + images --------------------------
async function syncProducts(shopId: string) {
  const shop = await getShop(shopId);
  let sinceId = 0;
  let count = 0;
  for (let page = 0; page < 50; page++) {
    const data = await shopifyRest(
      shop,
      `products.json?limit=250&since_id=${sinceId}&fields=id,title,handle,image`,
    );
    const products = data.products ?? [];
    if (!products.length) break;
    const rows = products.map((p: any) => ({
      shop_id: shopId,
      shopify_product_id: p.id,
      title: p.title,
      handle: p.handle,
      image_url: p.image?.src ?? null,
    }));
    await db.from("products").upsert(rows, { onConflict: "shop_id,shopify_product_id" });
    count += products.length;
    sinceId = products[products.length - 1].id;
    if (products.length < 250) break;
  }
  return { ok: true, synced: count };
}

// ---- send-request-now ------------------------------------------------------
async function sendRequestNow(shopId: string, requestId: string) {
  const { data: rr } = await db
    .from("review_requests")
    .select("*")
    .eq("shop_id", shopId)
    .eq("id", requestId)
    .single();
  const shop = await getShop(shopId);

  const product = (rr.line_items ?? [])[0] ?? {};
  const vars = {
    customer_name: rr.customer_name ?? "there",
    product_title: product.title ?? "your order",
    discount_code: "",
  };
  const def = DEFAULT_TEMPLATES.find((t) => t.key === "review_request")!;
  const base = shop.settings?.review_page_url ?? `https://${shop.shop_domain}/apps/reviews`;
  const html = emailLayout({
    shopName: shop.name ?? shop.shop_domain,
    heading: renderTemplate(def.heading, vars),
    bodyHtml: renderTemplate(def.body, vars),
    buttonText: def.button_text,
    buttonUrl: `${base}?token=${rr.token}`,
    accent: shop.settings?.widget?.accent ?? "#111827",
  });
  await sendEmail({
    to: rr.customer_email,
    subject: renderTemplate(def.subject, vars),
    html,
  });
  await db
    .from("review_requests")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", requestId);
  await db.from("analytics_events").insert({ shop_id: shopId, type: "email_sent", value: 1 });
  return { ok: true };
}

// ---- collect-past-orders ---------------------------------------------------
async function collectPastOrders(shopId: string, days: number) {
  const shop = await getShop(shopId);
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const data = await shopifyRest(
    shop,
    `orders.json?status=any&limit=250&created_at_min=${since}` +
      `&fields=id,name,email,customer,line_items,created_at`,
  );
  let created = 0;
  for (const order of data.orders ?? []) {
    const email = order.email ?? order.customer?.email;
    if (!email) continue;
    const { data: exists } = await db
      .from("review_requests")
      .select("id")
      .eq("shop_id", shopId)
      .eq("shopify_order_id", order.id)
      .maybeSingle();
    if (exists) continue;
    await db.from("review_requests").insert({
      shop_id: shopId,
      shopify_order_id: order.id,
      order_name: order.name,
      customer_name: order.customer?.first_name ?? "there",
      customer_email: email,
      line_items: (order.line_items ?? []).map((li: any) => ({
        id: li.product_id,
        title: li.title,
        handle: li.handle ?? null,
      })),
      scheduled_at: new Date().toISOString(), // ready to send immediately
      status: "scheduled",
    });
    created++;
  }
  return { ok: true, created };
}

// ---- push-discount: create the real Shopify code for an auto-issued reward --
async function pushDiscount(shopId: string, reviewId: string) {
  const shop = await getShop(shopId);
  const { data: dc } = await db
    .from("discount_codes")
    .select("*")
    .eq("shop_id", shopId)
    .eq("review_id", reviewId)
    .maybeSingle();
  if (!dc) throw new Error("no pending discount for review");
  await createDiscountCode(shop, {
    title: `Review reward ${dc.code}`,
    code: dc.code,
    valueType: dc.value_type === "percentage" ? "percentage" : "fixed_amount",
    amount: Number(dc.amount),
    usageLimit: 1,
    oncePerCustomer: true,
  });
  return { ok: true, code: dc.code };
}

// ---- create-referral -------------------------------------------------------
async function createReferral(shopId: string, body: any) {
  const shop = await getShop(shopId);
  const code = "REF-" + crypto.randomUUID().slice(0, 6).toUpperCase();
  if (body.friend_discount) {
    await createDiscountCode(shop, {
      title: `Referral ${code}`,
      code,
      valueType: "percentage",
      amount: Number(body.friend_discount),
    });
  }
  const { data } = await db
    .from("referrals")
    .insert({
      shop_id: shopId,
      advocate_name: body.advocate_name,
      advocate_email: body.advocate_email,
      referral_code: code,
      friend_discount: Number(body.friend_discount ?? 0),
      advocate_reward: Number(body.advocate_reward ?? 0),
    })
    .select()
    .single();
  return { ok: true, referral: data };
}
