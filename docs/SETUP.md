# Revuo — Setup & Deployment

End-to-end guide to go from zero to collecting reviews on your Shopify store.
Estimated time: ~30–40 minutes.

---

## 0. Prerequisites

- A [Supabase](https://supabase.com) account (free tier is fine).
- [Node.js 18+](https://nodejs.org) and the [Supabase CLI](https://supabase.com/docs/guides/cli).
- A Shopify store you're an admin on.
- (Optional but recommended) a [Resend](https://resend.com) account for sending emails.

---

## 1. Create the Supabase project & database

```bash
# from the repo root
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase db push          # applies everything in supabase/migrations
```

This creates all tables, RLS policies, the `create_shop_for_current_user` RPC,
and the public `review-media` storage bucket.

> Auth: in **Supabase → Authentication → Providers → Email**, you can turn
> *"Confirm email"* off for the fastest first-run (the dashboard then logs you in
> immediately on sign-up). Leave it on for production.

## 2. Set function secrets

```bash
cp supabase/functions/.env.example supabase/functions/.env
# edit the file, then:
supabase secrets set --env-file ./supabase/functions/.env
```

## 3. Deploy the edge functions

```bash
supabase functions deploy public-api
supabase functions deploy admin-api
supabase functions deploy shopify-webhook
supabase functions deploy send-review-requests
supabase functions deploy shopify-oauth      # only needed for the App Store path
```

## 4. Schedule the email worker (cron)

Send due requests + reminders every 15 minutes. Easiest is Supabase scheduled
functions (pg_cron + pg_net):

```sql
select cron.schedule(
  'revuo-review-requests',
  '*/15 * * * *',
  $$ select net.http_post(
       url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-review-requests',
       headers := '{"x-cron-secret":"YOUR_CRON_SECRET"}'::jsonb
     ); $$
);
```

(Or point any external cron at that URL with the `x-cron-secret` header.)

## 5. Run / deploy the admin dashboard

```bash
cd admin
cp .env.example .env        # fill VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm install
npm run dev                 # http://localhost:5173
# production: npm run build  -> deploy ./dist to Vercel / Netlify / Cloudflare Pages
```

Sign up (enter your `*.myshopify.com` domain). You'll land on the dashboard.

## 6. Connect Shopify

In the dashboard go to **Settings → Shopify connection** and follow the steps:

1. Shopify admin → **Settings → Apps and sales channels → Develop apps → Create an app**.
2. **Configuration → Admin API integration** → grant scopes:
   `read_orders, read_products, read_fulfillments, write_discounts, write_price_rules`.
3. **Install app**, then copy the **Admin API access token** (`shpat_…`).
4. Paste the domain + token into the dashboard and click **Connect store**.
   This validates the token, stores it, and registers the order/uninstall/GDPR webhooks.
5. Click **Sync products** to cache product titles & images.

## 7. Build & host the storefront widget

```bash
cd widget
npm install
npm run build               # -> widget/dist/revuo-widget.js
```

Upload `revuo-widget.js` to any static host/CDN (Cloudflare R2, Vercel, or even
Shopify **Settings → Files**). Note its public URL.

## 8. Embed on your store

In the dashboard, open **Widgets → Embed on your store** and copy the snippet
(it already contains your `shopToken` and API base). In Shopify:

**Online Store → Themes → Edit code**, open `sections/main-product.liquid`, and
paste the snippet where you want reviews to show. Replace `YOUR-CDN/revuo-widget.js`
with the URL from step 7. Add the compact badge near the product title:

```liquid
<span class="revuo-badge" data-product-id="{{ product.id }}"></span>
```

Alternatively copy `shopify/snippets/revuo-reviews.liquid` into your theme's
Snippets and render it with `{% render 'revuo-reviews' %}`.

## 9. (Optional) A dedicated review page for email/QR links

Create a Shopify **Page** (e.g. `/pages/reviews`) whose template renders the
widget without a product id (store reviews) — or, better, embed the widget and
let the `?token=` from the email auto-open the review form. Put that page URL in
**Collect → Preferences → Review page URL** so request emails and the QR code
point to it.

---

## How the flow works

```
order fulfilled ─▶ shopify-webhook ─▶ review_requests (scheduled)
                                          │  (cron, after delay)
send-review-requests ─▶ email w/ token ──┘
                                          │
customer clicks ─▶ widget opens form ─▶ public-api POST /reviews (pending)
                                          │
                          (auto-publish? otherwise) you moderate in dashboard
                                          │
                                published ─▶ widget shows it on the product page
```

## Using the extra features

- **Import existing reviews** → Manage Reviews → **Import reviews**. Export a CSV from Loox,
  Judge.me, Amazon or AliExpress and upload it; the format is auto-detected and columns are
  mapped for you. Run **Sync products** first so reviews link to products by handle/id.
- **Export** → Manage Reviews → **Export CSV** (respects the current tab/filters).
- **Email templates** → Collect → **Email templates**: edit subject/heading/body/button per
  email with a live preview. Saved copy is used by the `send-review-requests` worker.
- **Bulk moderation** → Manage Reviews: select rows (or *Select all*) → Publish / Hide / Spam / Delete.
- **Product Q&A** → enable by embedding the `#revuo-qa` snippet (Widgets page). Customer questions
  land in the **Questions & Answers** tab; write an answer and publish.
- **Product groups** → Collect → **Product groups**: group variants/related products so a review on
  one shows on all of them.
- **More widgets** (carousel, photo wall, floating pop-in, store badge, all-reviews page) → copy the
  snippets from **Widgets → More widget placements**.
- **Google star ratings** → **Widgets → Google Shopping reviews feed**: copy the feed URL and submit it
  in Google Merchant Center → Product reviews. The widget also emits JSON-LD on product pages for
  organic-search stars.

## Going to the App Store later

The OAuth install flow (`shopify-oauth`) and multi-tenant schema are already in
place. To publish: register a Shopify Partner app, set `SHOPIFY_API_KEY/SECRET`,
point the app URL at `shopify-oauth`, and switch the admin to embed via App Bridge.
No data-model changes required.

## Troubleshooting

- **Emails not sending** → set `RESEND_API_KEY` + verify your `FROM_EMAIL` domain
  in Resend. Without a key, sends are logged only.
- **Webhooks not firing** → re-run **Connect store**; check Shopify admin →
  Settings → Notifications → Webhooks. HMAC uses `SHOPIFY_API_SECRET`.
- **Widget shows nothing** → check the browser console; verify `shopToken` and
  that reviews are `published`. CORS is open on `public-api`.
- **Uploads fail** → confirm the `review-media` bucket exists and is public.
