// Storefront-facing API. No auth — the shop is identified by its public_token.
// All writes land as `pending` for moderation. Service role is used internally
// but never exposed; we scope every query by the resolved shop_id.
//
// Routes (path after /public-api/):
//   GET  reviews?product_id=&page=&sort=&rating=   -> published reviews + summary
//   GET  summary?product_id=                       -> aggregate rating/counts
//   GET  form                                      -> review form config + questions
//   GET  request?token=                            -> prefill data for a review link
//   POST upload-url        { filename, content_type } -> signed Storage upload URL
//   POST reviews           { ...review }            -> create pending review
//   POST helpful           { review_id }            -> increment helpful_count

import { adminClient } from "../_shared/supabase.ts";
import { json, preflight, errMsg } from "../_shared/cors.ts";

const db = adminClient();

// Expand a single product id to every product sharing its group (if any), so
// grouped products / variants pool their reviews. Returns null product filter
// for store-wide queries.
async function productIdsFor(shopId: string, productId: string | null): Promise<string[] | null> {
  if (!productId) return null;
  const { data: prod } = await db
    .from("products")
    .select("group_id")
    .eq("shop_id", shopId)
    .eq("shopify_product_id", productId)
    .maybeSingle();
  if (!prod?.group_id) return [productId];
  const { data: siblings } = await db
    .from("products")
    .select("shopify_product_id")
    .eq("shop_id", shopId)
    .eq("group_id", prod.group_id);
  const ids = (siblings ?? []).map((s: any) => String(s.shopify_product_id));
  return ids.length ? ids : [productId];
}

async function resolveShop(req: Request): Promise<{ id: string; settings: any } | null> {
  const token =
    req.headers.get("x-shop-token") ??
    new URL(req.url).searchParams.get("shop_token");
  if (!token) return null;
  const { data } = await db
    .from("shops")
    .select("id, settings")
    .eq("public_token", token)
    .maybeSingle();
  return data;
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  const url = new URL(req.url);
  const route = url.pathname.split("/public-api/")[1]?.replace(/\/$/, "") ?? "";

  const shop = await resolveShop(req);
  if (!shop) return json({ error: "Unknown or missing shop token" }, 401);

  try {
    // ---- GET summary --------------------------------------------------------
    if (req.method === "GET" && route === "summary") {
      return json(await summary(shop.id, url.searchParams.get("product_id")));
    }

    // ---- GET reviews --------------------------------------------------------
    if (req.method === "GET" && route === "reviews") {
      const productId = url.searchParams.get("product_id");
      const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
      const perPage = 10;
      const sort = url.searchParams.get("sort") ?? "recent";
      const rating = url.searchParams.get("rating");

      let q = db
        .from("reviews")
        .select(
          "id, type, rating, title, body, author_name, is_verified, media, " +
            "custom_answers, reply, featured, helpful_count, created_at, product_title",
          { count: "exact" },
        )
        .eq("shop_id", shop.id)
        .eq("status", "published");

      const ids = await productIdsFor(shop.id, productId);
      if (ids) q = q.in("shopify_product_id", ids);
      if (rating) q = q.eq("rating", Number(rating));

      if (sort === "highest") q = q.order("rating", { ascending: false });
      else if (sort === "lowest") q = q.order("rating", { ascending: true });
      else if (sort === "helpful") q = q.order("helpful_count", { ascending: false });
      else if (sort === "photos") {
        q = q.order("created_at", { ascending: false });
      }
      // Featured first, then chosen sort.
      q = q.order("featured", { ascending: false });
      q = q.range((page - 1) * perPage, page * perPage - 1);

      const { data, count } = await q;
      let reviews = data ?? [];
      if (sort === "photos") {
        reviews = reviews.filter((r: any) => (r.media?.length ?? 0) > 0);
      }
      return json({
        reviews,
        page,
        per_page: perPage,
        total: count ?? 0,
        summary: await summary(shop.id, productId),
      });
    }

    // ---- GET form (custom questions + branding) -----------------------------
    if (req.method === "GET" && route === "form") {
      const { data: questions } = await db
        .from("custom_questions")
        .select("id, question, type, options, position")
        .eq("shop_id", shop.id)
        .eq("active", true)
        .order("position");
      return json({
        questions: questions ?? [],
        widget: shop.settings?.widget ?? {},
        form: shop.settings?.form ?? {},
        discount: await publicDiscountTeaser(shop.id),
      });
    }

    // ---- GET request (prefill a review from an email link / QR) -------------
    if (req.method === "GET" && route === "request") {
      const token = url.searchParams.get("token");
      if (!token) return json({ error: "token required" }, 400);
      const { data } = await db
        .from("review_requests")
        .select("id, customer_name, customer_email, line_items, status")
        .eq("shop_id", shop.id)
        .eq("token", token)
        .maybeSingle();
      if (!data) return json({ error: "Invalid link" }, 404);
      // mark opened
      if (data.status === "sent" || data.status === "scheduled") {
        await db
          .from("review_requests")
          .update({ status: "opened", opened_at: new Date().toISOString() })
          .eq("id", data.id);
      }
      return json({ request: data });
    }

    // ---- POST upload-url ----------------------------------------------------
    if (req.method === "POST" && route === "upload-url") {
      const { filename, content_type } = await req.json();
      const ext = (filename?.split(".").pop() ?? "bin").toLowerCase();
      const path = `${shop.id}/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await db.storage
        .from("review-media")
        .createSignedUploadUrl(path);
      if (error) throw error;
      const { data: pub } = db.storage.from("review-media").getPublicUrl(path);
      return json({
        path,
        token: data.token,
        signed_url: data.signedUrl,
        public_url: pub.publicUrl,
        content_type,
      });
    }

    // ---- POST reviews -------------------------------------------------------
    if (req.method === "POST" && route === "reviews") {
      const b = await req.json();
      if (!b.rating || !b.author_name) {
        return json({ error: "rating and name are required" }, 400);
      }
      const isStore = b.type === "store";
      const media = Array.isArray(b.media) ? b.media.slice(0, 8) : [];

      // verified-buyer check + request linkage via token
      let requestId: string | null = null;
      let verified = false;
      if (b.request_token) {
        const { data: rr } = await db
          .from("review_requests")
          .select("id, customer_email")
          .eq("shop_id", shop.id)
          .eq("token", b.request_token)
          .maybeSingle();
        if (rr) {
          requestId = rr.id;
          verified = true;
          await db
            .from("review_requests")
            .update({ status: "reviewed", reviewed_at: new Date().toISOString() })
            .eq("id", rr.id);
        }
      }

      const autoPublish = shop.settings?.publishing?.auto_publish ?? false;
      const minAuto = shop.settings?.publishing?.auto_publish_min_rating ?? 4;
      const status =
        autoPublish && Number(b.rating) >= minAuto ? "published" : "pending";

      const { data: review, error } = await db
        .from("reviews")
        .insert({
          shop_id: shop.id,
          type: isStore ? "store" : "product",
          shopify_product_id: isStore ? null : b.product_id ?? null,
          product_title: b.product_title ?? null,
          product_handle: b.product_handle ?? null,
          rating: Math.min(5, Math.max(1, Number(b.rating))),
          title: b.title ?? null,
          body: b.body ?? null,
          author_name: String(b.author_name).slice(0, 120),
          author_email: b.author_email ?? null,
          status,
          is_verified: verified,
          source: requestId ? "review_request" : "widget",
          media,
          custom_answers: Array.isArray(b.custom_answers) ? b.custom_answers : [],
          request_id: requestId,
          published_at: status === "published" ? new Date().toISOString() : null,
        })
        .select("id, status")
        .single();
      if (error) throw error;

      await db.from("analytics_events").insert([
        { shop_id: shop.id, type: "review_collected", value: 1 },
        ...(media.length
          ? [{ shop_id: shop.id, type: "media_review", value: 1 }]
          : []),
      ]);

      // Issue a discount reward if configured.
      const discount = await maybeIssueDiscount(shop.id, review.id, media);

      return json({ ok: true, review_id: review.id, status: review.status, discount });
    }

    // ---- POST helpful -------------------------------------------------------
    if (req.method === "POST" && route === "helpful") {
      const { review_id } = await req.json();
      const { data } = await db
        .from("reviews")
        .select("helpful_count")
        .eq("shop_id", shop.id)
        .eq("id", review_id)
        .maybeSingle();
      if (data) {
        await db
          .from("reviews")
          .update({ helpful_count: (data.helpful_count ?? 0) + 1 })
          .eq("id", review_id);
      }
      return json({ ok: true });
    }

    // ---- GET qa (published questions & answers) ----------------------------
    if (req.method === "GET" && route === "qa") {
      const productId = url.searchParams.get("product_id");
      const ids = await productIdsFor(shop.id, productId);
      let q = db
        .from("questions_answers")
        .select("id, question, answer, asker_name, answered_at, helpful_count, created_at")
        .eq("shop_id", shop.id)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (ids) q = q.in("shopify_product_id", ids);
      const { data } = await q;
      return json({ items: data ?? [] });
    }

    // ---- POST qa (ask a question -> pending) -------------------------------
    if (req.method === "POST" && route === "qa") {
      const b = await req.json();
      if (!b.question || !b.asker_name) {
        return json({ error: "question and name are required" }, 400);
      }
      const { error } = await db.from("questions_answers").insert({
        shop_id: shop.id,
        shopify_product_id: b.product_id ?? null,
        product_title: b.product_title ?? null,
        question: String(b.question).slice(0, 1000),
        asker_name: String(b.asker_name).slice(0, 120),
        asker_email: b.asker_email ?? null,
        status: "pending",
      });
      if (error) throw error;
      return json({ ok: true });
    }

    return json({ error: "Not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: errMsg(e) }, 500);
  }
});

// ---------------------------------------------------------------------------
async function summary(shopId: string, productId: string | null) {
  let q = db
    .from("reviews")
    .select("rating")
    .eq("shop_id", shopId)
    .eq("status", "published");
  const ids = await productIdsFor(shopId, productId);
  if (ids) q = q.in("shopify_product_id", ids);
  const { data } = await q;
  const ratings = (data ?? []).map((r: any) => r.rating);
  const total = ratings.length;
  const avg = total ? ratings.reduce((a, b) => a + b, 0) / total : 0;
  const distribution = [1, 2, 3, 4, 5].reduce((acc: any, n) => {
    acc[n] = ratings.filter((r) => r === n).length;
    return acc;
  }, {});
  return { total, average: Math.round(avg * 100) / 100, distribution };
}

async function publicDiscountTeaser(shopId: string) {
  const { data } = await db
    .from("discount_settings")
    .select("enabled, value_type, photo_amount, video_amount, text_amount")
    .eq("shop_id", shopId)
    .maybeSingle();
  if (!data?.enabled) return null;
  return data;
}

async function maybeIssueDiscount(shopId: string, reviewId: string, media: any[]) {
  const { data: ds } = await db
    .from("discount_settings")
    .select("*")
    .eq("shop_id", shopId)
    .maybeSingle();
  if (!ds?.enabled) return null;

  const hasVideo = media.some((m) => m.type === "video");
  const hasPhoto = media.some((m) => m.type === "image");
  let amount = Number(ds.text_amount);
  if (ds.discount_type === "different") {
    if (hasVideo) amount = Number(ds.video_amount);
    else if (hasPhoto) amount = Number(ds.photo_amount);
  } else {
    amount = Number(ds.photo_amount || ds.text_amount);
  }
  if (!amount) return null;

  let code = ds.shared_code;
  if (ds.generation_type === "auto") {
    code = "REV-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    await db.from("discount_codes").insert({
      shop_id: shopId,
      review_id: reviewId,
      code,
      value_type: ds.value_type,
      amount,
    });
    // Note: the actual Shopify code object is created by admin-api / webhook
    // worker to keep this public endpoint free of Admin API credentials.
  }
  if (ds.offer_timing !== "on_submit") return null; // delivered via reminder instead
  return code ? { code, value_type: ds.value_type, amount } : null;
}
