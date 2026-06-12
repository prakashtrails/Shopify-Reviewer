-- Product Q&A + product groups.

-- ---------------------------------------------------------------------------
-- Questions & Answers (separate from reviews; reuses review_status enum)
-- ---------------------------------------------------------------------------
create table questions_answers (
  id                  uuid primary key default gen_random_uuid(),
  shop_id             uuid not null references shops(id) on delete cascade,
  shopify_product_id  bigint,
  product_title       text,
  question            text not null,
  asker_name          text,
  asker_email         text,
  answer              text,
  answered_at         timestamptz,
  status              review_status not null default 'pending',
  helpful_count       int not null default 0,
  created_at          timestamptz not null default now()
);
create index on questions_answers (shop_id, status);
create index on questions_answers (shop_id, shopify_product_id, status);

-- ---------------------------------------------------------------------------
-- Product groups — share reviews across grouped products / variants.
-- A product's reviews are pooled with every other product in the same group.
-- ---------------------------------------------------------------------------
create table product_groups (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);
create index on product_groups (shop_id);

alter table products
  add column group_id uuid references product_groups(id) on delete set null;
create index on products (shop_id, group_id);

-- ---------------------------------------------------------------------------
-- RLS for the new tables (0002's do-block only covered the original tables).
-- ---------------------------------------------------------------------------
alter table questions_answers enable row level security;
alter table product_groups    enable row level security;

create policy "shop members full access" on questions_answers
  for all to authenticated
  using (shop_id in (select current_user_shop_ids()))
  with check (shop_id in (select current_user_shop_ids()));

create policy "shop members full access" on product_groups
  for all to authenticated
  using (shop_id in (select current_user_shop_ids()))
  with check (shop_id in (select current_user_shop_ids()));
