# Revuo — Shopify Reviews App

A self-hostable, Loox-style product-reviews platform for Shopify. Collect photo/video
reviews, automate request emails, moderate, reward reviewers with discounts, and display
everything on your storefront with a lightweight embeddable widget.

Built on **Supabase** (Postgres + Auth + Storage + Edge Functions). Multi-tenant from day
one so it can later be published to the Shopify App Store, but works today with a single
store using a custom-app Admin API token.

```
review/
├── supabase/
│   ├── config.toml
│   ├── migrations/            # Postgres schema (source of truth)
│   └── functions/            # Deno Edge Functions
│       ├── _shared/          # cors, supabase, shopify, email helpers
│       ├── public-api/       # storefront: list + submit reviews, signed uploads
│       ├── admin-api/        # authenticated admin operations
│       ├── shopify-webhook/  # orders/fulfilled, app/uninstalled, GDPR
│       ├── shopify-oauth/    # OAuth install (App Store path; optional for single store)
│       └── send-review-requests/ # scheduled email sender (cron)
├── admin/                    # React + Vite + Tailwind admin dashboard
├── widget/                   # Embeddable storefront widget (vanilla TS → single JS file)
├── shopify/                  # Theme snippets + setup docs for store integration
└── docs/                     # Setup / deployment guides
```

## Feature coverage (from the Loox reference)

| Area | Status |
|------|--------|
| Collect reviews via scheduled request emails (after delivery) | ✅ |
| Manual review requests / reminders | ✅ |
| Photo & video reviews + media gallery | ✅ |
| Customizable review form + custom questions | ✅ |
| Discounts for (photo/video) reviews — auto code or shared code | ✅ |
| Moderation: pending / published / hidden / spam, product vs store reviews | ✅ |
| Storefront widgets: rating badge, review grid, photo gallery | ✅ |
| Review link + QR code | ✅ |
| Referrals (advocate → friend discount) | ✅ |
| Upsell after review | ✅ (basic) |
| Dashboard analytics (reviews collected, revenue, referrals) | ✅ |
| SEO rich snippets (JSON-LD) → Google star ratings | ✅ |
| Extra widgets: carousel, photo wall, floating pop-in, store badge, all-reviews page | ✅ |
| Product Q&A (questions & answers) + moderation | ✅ |
| Product groups (pool reviews across variants) | ✅ |
| CSV import (Loox/Judge.me/Amazon/AliExpress) + export | ✅ |
| Email template editor with live preview | ✅ |
| Bulk moderation (publish/hide/spam/delete) | ✅ |
| Google Shopping product-reviews XML feed | ✅ |

## Quick start

See [`docs/SETUP.md`](docs/SETUP.md). TL;DR:

1. Create a Supabase project, run `supabase db push` (applies migrations).
2. Create the `review-media` storage bucket.
3. Deploy edge functions: `supabase functions deploy`.
4. In Shopify admin → Settings → Apps → *Develop apps* → create a custom app, grant
   `read_orders, read_products, read_fulfillments, write_discounts`, install, copy the
   Admin API token, and paste it into the app's **Settings → Shopify** screen.
5. Add the webhook + theme snippet (the app prints exact values for you).
6. Deploy the `admin/` dashboard (Vercel/Netlify/any static host) and the `widget/` bundle.
