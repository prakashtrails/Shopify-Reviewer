-- Revuo reviews app — initial schema
-- Multi-tenant: every row is scoped by shop_id. Works for one store today,
-- scales to many stores (Shopify App Store) later.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Shops (tenants)
-- ---------------------------------------------------------------------------
create table shops (
  id                uuid primary key default gen_random_uuid(),
  shop_domain       text not null unique,             -- e.g. saadaa.myshopify.com
  name              text,
  email             text,
  -- Shopify Admin API access token. For a single-store custom app this is pasted
  -- in Settings; for the OAuth (App Store) flow it is written by shopify-oauth.
  access_token      text,
  scopes            text,
  -- Public token used by the storefront widget to identify the shop without
  -- exposing any secret. Safe to embed in theme JS.
  public_token      text not null default encode(gen_random_bytes(16), 'hex'),
  webhook_secret    text,                             -- Shopify webhook HMAC secret
  plan              text not null default 'free',
  currency          text default 'USD',
  -- Free-form settings blob: widget styling, email branding, preferences, etc.
  settings          jsonb not null default '{}'::jsonb,
  installed_at      timestamptz not null default now(),
  uninstalled_at    timestamptz
);
create index on shops (public_token);

-- Map Supabase Auth users to shops (admin access). Future-proofs multi-user teams.
create table shop_members (
  shop_id    uuid not null references shops(id) on delete cascade,
  user_id    uuid not null,                           -- auth.users.id
  role       text not null default 'owner',           -- owner | staff
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Product cache (so the widget/admin can show titles + images without a live
-- Shopify call on every request). Refreshed from webhooks / periodic sync.
-- ---------------------------------------------------------------------------
create table products (
  id                  uuid primary key default gen_random_uuid(),
  shop_id             uuid not null references shops(id) on delete cascade,
  shopify_product_id  bigint not null,
  title               text,
  handle              text,
  image_url           text,
  updated_at          timestamptz not null default now(),
  unique (shop_id, shopify_product_id)
);

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
create type review_type   as enum ('product', 'store');
create type review_status as enum ('pending', 'published', 'hidden', 'spam');
create type review_source as enum ('manual', 'review_request', 'widget', 'import');

create table reviews (
  id                  uuid primary key default gen_random_uuid(),
  shop_id             uuid not null references shops(id) on delete cascade,
  type                review_type not null default 'product',
  -- null for store reviews
  shopify_product_id  bigint,
  product_title       text,
  product_handle      text,
  rating              int not null check (rating between 1 and 5),
  title               text,
  body                text,
  author_name         text not null,
  author_email        text,
  status              review_status not null default 'pending',
  is_verified         boolean not null default false,   -- verified buyer
  source              review_source not null default 'widget',
  -- media: [{ "type": "image"|"video", "url": "...", "thumb": "..." }]
  media               jsonb not null default '[]'::jsonb,
  -- answers to custom questions: [{ "question_id": "...", "question": "...", "answer": "..." }]
  custom_answers      jsonb not null default '[]'::jsonb,
  -- merchant reply: { "body": "...", "at": "timestamp" }
  reply               jsonb,
  featured            boolean not null default false,    -- pinned
  helpful_count       int not null default 0,
  flagged_reason      text,                              -- e.g. "Gibberish"
  ip                  inet,
  -- links the review back to the request that generated it (for discounts etc.)
  request_id          uuid,
  created_at          timestamptz not null default now(),
  published_at        timestamptz
);
create index on reviews (shop_id, status);
create index on reviews (shop_id, shopify_product_id, status);
create index on reviews (shop_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Review requests (the outbound email pipeline)
-- ---------------------------------------------------------------------------
create type request_status as enum
  ('scheduled', 'sent', 'opened', 'reviewed', 'cancelled', 'failed');

create table review_requests (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references shops(id) on delete cascade,
  shopify_order_id bigint,
  order_name      text,                                 -- e.g. #1001
  customer_name   text,
  customer_email  text not null,
  -- products in the order: [{ "id": 123, "title": "...", "handle": "...", "image": "..." }]
  line_items      jsonb not null default '[]'::jsonb,
  status          request_status not null default 'scheduled',
  -- unique unguessable token used in the review link/QR (no login needed)
  token           text not null unique default encode(gen_random_bytes(20), 'hex'),
  scheduled_at    timestamptz not null,
  sent_at         timestamptz,
  opened_at       timestamptz,
  reviewed_at     timestamptz,
  reminders_sent  int not null default 0,
  last_reminder_at timestamptz,
  error           text,
  created_at      timestamptz not null default now()
);
create index on review_requests (shop_id, status, scheduled_at);
create index on review_requests (token);
alter table reviews
  add constraint reviews_request_fk
  foreign key (request_id) references review_requests(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Custom questions on the review form
-- ---------------------------------------------------------------------------
create type question_type as enum ('text', 'rating', 'choice');

create table custom_questions (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  question   text not null,
  type       question_type not null default 'text',
  options    jsonb not null default '[]'::jsonb,        -- for 'choice'
  position   int not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create index on custom_questions (shop_id, position);

-- ---------------------------------------------------------------------------
-- Discounts for reviews (the "leave a photo/video review → get a discount" flow)
-- ---------------------------------------------------------------------------
create table discount_settings (
  shop_id           uuid primary key references shops(id) on delete cascade,
  enabled           boolean not null default false,
  -- 'same' = one amount for all media reviews; 'different' = per media type
  discount_type     text not null default 'same',
  value_type        text not null default 'fixed',     -- 'fixed' | 'percentage'
  text_amount       numeric not null default 0,        -- reward for a text-only review
  photo_amount      numeric not null default 0,
  video_amount      numeric not null default 0,
  -- 'auto' = generate a one-time code per review; 'shared' = same code for everyone
  generation_type   text not null default 'shared',
  shared_code       text,
  -- 'on_submit' = include code in thank-you email; 'via_reminder' = only in reminders
  offer_timing      text not null default 'on_submit',
  -- optional: restrict eligible products to a Shopify collection
  collection_id     bigint,
  updated_at        timestamptz not null default now()
);

-- Issued discount codes (for the auto-generate path + analytics)
create table discount_codes (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id) on delete cascade,
  review_id   uuid references reviews(id) on delete set null,
  code        text not null,
  value_type  text not null,
  amount      numeric not null,
  used        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on discount_codes (shop_id, code);

-- ---------------------------------------------------------------------------
-- Email templates (per shop, overridable; defaults seeded in app code)
-- ---------------------------------------------------------------------------
create table email_templates (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  -- key: review_request | reminder | photo_reminder | thank_you_product |
  --      thank_you_store | reply_notification | discount_reminder
  key        text not null,
  enabled    boolean not null default true,
  subject    text,
  heading    text,
  body       text,
  button_text text,
  settings   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (shop_id, key)
);

-- ---------------------------------------------------------------------------
-- Referrals (advocate refers a friend → both get rewarded)
-- ---------------------------------------------------------------------------
create table referrals (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references shops(id) on delete cascade,
  advocate_name   text,
  advocate_email  text not null,
  referral_code   text not null,                        -- shareable code/link slug
  friend_discount numeric not null default 0,
  advocate_reward numeric not null default 0,
  store_visits    int not null default 0,
  orders          int not null default 0,
  revenue         numeric not null default 0,
  created_at      timestamptz not null default now(),
  unique (shop_id, referral_code)
);

create table referral_events (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id) on delete cascade,
  referral_id uuid references referrals(id) on delete cascade,
  type        text not null,                            -- visit | order
  value       numeric not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Lightweight analytics events (powers the dashboard)
-- ---------------------------------------------------------------------------
create table analytics_events (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id) on delete cascade,
  type        text not null,    -- email_sent | review_collected | media_review | revenue
  value       numeric not null default 0,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index on analytics_events (shop_id, type, created_at);

-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_products_updated   before update on products
  for each row execute function set_updated_at();
create trigger trg_discount_updated   before update on discount_settings
  for each row execute function set_updated_at();
create trigger trg_email_updated      before update on email_templates
  for each row execute function set_updated_at();
