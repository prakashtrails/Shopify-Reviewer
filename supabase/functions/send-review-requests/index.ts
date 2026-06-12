// Cron worker. Run on a schedule (e.g. every 15 min via Supabase scheduled
// functions or an external cron hitting this URL with the CRON_SECRET).
//
// 1. Sends due `scheduled` requests whose scheduled_at <= now.
// 2. Sends reminders to `sent`/`opened` requests that haven't been reviewed,
//    respecting the per-shop reminder count + spacing.

import { adminClient } from "../_shared/supabase.ts";
import { json, errMsg } from "../_shared/cors.ts";
import { sendEmail, emailLayout } from "../_shared/email.ts";
import { DEFAULT_TEMPLATES, renderTemplate } from "../_shared/templates.ts";

const db = adminClient();
const BATCH = 100;

Deno.serve(async (req) => {
  // Simple shared-secret guard for the cron caller.
  const secret = Deno.env.get("CRON_SECRET");
  const provided =
    req.headers.get("x-cron-secret") ??
    new URL(req.url).searchParams.get("secret");
  if (secret && provided !== secret) return json({ error: "unauthorized" }, 401);

  const now = new Date().toISOString();
  let sent = 0;
  let reminders = 0;

  // ---- 1. Initial sends -----------------------------------------------------
  const { data: due } = await db
    .from("review_requests")
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_at", now)
    .limit(BATCH);

  for (const rr of due ?? []) {
    try {
      await sendRequestEmail(rr, "review_request");
      await db
        .from("review_requests")
        .update({ status: "sent", sent_at: now })
        .eq("id", rr.id);
      await db.from("analytics_events").insert({
        shop_id: rr.shop_id,
        type: "email_sent",
        value: 1,
      });
      sent++;
    } catch (e) {
      await db
        .from("review_requests")
        .update({ status: "failed", error: errMsg(e) })
        .eq("id", rr.id);
    }
  }

  // ---- 2. Reminders ---------------------------------------------------------
  const { data: shops } = await db.from("shops").select("id, settings");
  const remindCfgByShop = new Map(
    (shops ?? []).map((s: any) => [s.id, s.settings?.collect ?? {}]),
  );

  const { data: pending } = await db
    .from("review_requests")
    .select("*")
    .in("status", ["sent", "opened"])
    .limit(BATCH);

  for (const rr of pending ?? []) {
    const cfg: any = remindCfgByShop.get(rr.shop_id) ?? {};
    const maxReminders = Number(cfg.max_reminders ?? 2);
    const spacingDays = Number(cfg.reminder_spacing_days ?? 4);
    if (rr.reminders_sent >= maxReminders) continue;

    const last = new Date(rr.last_reminder_at ?? rr.sent_at ?? rr.scheduled_at);
    if (Date.now() - last.getTime() < spacingDays * 86400_000) continue;

    try {
      // Use the photo-incentive reminder if discounts for media are on.
      const { data: ds } = await db
        .from("discount_settings")
        .select("enabled")
        .eq("shop_id", rr.shop_id)
        .maybeSingle();
      await sendRequestEmail(rr, ds?.enabled ? "photo_reminder" : "reminder");
      await db
        .from("review_requests")
        .update({
          reminders_sent: rr.reminders_sent + 1,
          last_reminder_at: now,
        })
        .eq("id", rr.id);
      await db.from("analytics_events").insert({
        shop_id: rr.shop_id,
        type: "email_sent",
        value: 1,
      });
      reminders++;
    } catch (e) {
      console.error("reminder failed", rr.id, e);
    }
  }

  return json({ ok: true, sent, reminders });
});

async function sendRequestEmail(rr: any, key: string) {
  const { data: shop } = await db
    .from("shops")
    .select("id, name, shop_domain, settings")
    .eq("id", rr.shop_id)
    .single();
  if (!shop) return;

  const { data: custom } = await db
    .from("email_templates")
    .select("*")
    .eq("shop_id", rr.shop_id)
    .eq("key", key)
    .maybeSingle();

  const def = DEFAULT_TEMPLATES.find((t) => t.key === key)!;
  const tpl = custom?.enabled === false ? null : { ...def, ...stripNulls(custom) };
  if (!tpl) return;

  const product = (rr.line_items ?? [])[0] ?? {};
  const vars = {
    customer_name: rr.customer_name ?? "there",
    product_title: product.title ?? "your order",
    discount_code: "",
  };

  const reviewBase =
    shop.settings?.review_page_url ??
    `https://${shop.shop_domain}/apps/reviews`;
  const reviewUrl = `${reviewBase}?token=${rr.token}`;

  const html = emailLayout({
    shopName: shop.name ?? shop.shop_domain,
    heading: renderTemplate(tpl.heading, vars),
    bodyHtml: renderTemplate(tpl.body, vars),
    buttonText: tpl.button_text,
    buttonUrl: reviewUrl,
    accent: shop.settings?.widget?.accent ?? "#111827",
  });

  await sendEmail({
    to: rr.customer_email,
    subject: renderTemplate(tpl.subject, vars),
    html,
  });
}

function stripNulls(obj: any) {
  if (!obj) return {};
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== null && v !== undefined),
  );
}
