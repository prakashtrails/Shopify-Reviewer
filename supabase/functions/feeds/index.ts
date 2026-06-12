// Public product-review feeds. Submit the Google feed URL to Google Merchant
// Center (Product Reviews) so your star ratings show on Google Shopping.
//
//   GET /feeds/google?token=<public_token>   -> Google product reviews XML
//
// The shop is identified by its public_token (safe to share). Only published
// product reviews are included.

import { adminClient } from "../_shared/supabase.ts";
import { errMsg } from "../_shared/cors.ts";

const db = adminClient();

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.split("/feeds/")[1]?.replace(/\/$/, "") ?? "";
  const token = url.searchParams.get("token");

  try {
    if (!token) return new Response("token required", { status: 400 });
    const { data: shop } = await db
      .from("shops")
      .select("id, name, shop_domain")
      .eq("public_token", token)
      .maybeSingle();
    if (!shop) return new Response("unknown shop", { status: 404 });

    if (route !== "google") return new Response("not found", { status: 404 });

    const { data: reviews } = await db
      .from("reviews")
      .select("id, rating, title, body, author_name, created_at, shopify_product_id, product_title, product_handle")
      .eq("shop_id", shop.id)
      .eq("type", "product")
      .eq("status", "published")
      .not("shopify_product_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(5000);

    const xml = buildGoogleFeed(shop, reviews ?? []);
    return new Response(xml, {
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  } catch (e) {
    return new Response(errMsg(e), { status: 500 });
  }
});

function esc(s: string): string {
  return (s ?? "").replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!)
  );
}

// Google Product Reviews Feed spec:
// https://support.google.com/merchants/answer/7045996
function buildGoogleFeed(
  shop: { name: string | null; shop_domain: string },
  reviews: any[],
): string {
  const publisher = esc(shop.name ?? shop.shop_domain);

  const items = reviews
    .map((r) => {
      const productUrl = r.product_handle
        ? `https://${shop.shop_domain}/products/${r.product_handle}`
        : `https://${shop.shop_domain}`;
      return `    <review>
      <review_id>${esc(r.id)}</review_id>
      <reviewer><name>${esc(r.author_name)}</name></reviewer>
      <review_timestamp>${new Date(r.created_at).toISOString()}</review_timestamp>
      <title>${esc(r.title ?? "")}</title>
      <content>${esc(r.body ?? "")}</content>
      <review_url type="singleton">${esc(productUrl)}</review_url>
      <ratings><overall min="1" max="5">${r.rating}</overall></ratings>
      <products><product>
        <product_ids><skus><sku>${esc(String(r.shopify_product_id))}</sku></skus></product_ids>
        <product_name>${esc(r.product_title ?? "")}</product_name>
        <product_url>${esc(productUrl)}</product_url>
      </product></products>
    </review>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:vc="http://www.w3.org/2007/XMLSchema-versioning"
      xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
      xsi:noNamespaceSchemaLocation="http://www.google.com/shopping/reviews/schema/product/2.3/product_reviews.xsd">
  <version>2.3</version>
  <publisher><name>${publisher}</name></publisher>
  <reviews>
${items}
  </reviews>
</feed>`;
}
