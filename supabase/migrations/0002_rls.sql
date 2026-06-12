-- Row-Level Security.
--
-- Two access paths:
--   1. Admin dashboard  -> authenticated Supabase user, scoped to shops they belong to
--      (via shop_members). Enforced by the policies below.
--   2. Storefront widget + webhooks -> Edge Functions using the SERVICE ROLE key, which
--      bypasses RLS. Those functions do their own shop scoping by public_token / domain.
--
-- The anon/public role gets NO direct table access; everything public goes through
-- the public-api edge function. This keeps secrets (access_token, emails) safe.

alter table shops             enable row level security;
alter table shop_members      enable row level security;
alter table products          enable row level security;
alter table reviews           enable row level security;
alter table review_requests   enable row level security;
alter table custom_questions  enable row level security;
alter table discount_settings enable row level security;
alter table discount_codes    enable row level security;
alter table email_templates   enable row level security;
alter table referrals         enable row level security;
alter table referral_events   enable row level security;
alter table analytics_events  enable row level security;

-- Helper: shops the current authed user can access.
create or replace function current_user_shop_ids() returns setof uuid as $$
  select shop_id from shop_members where user_id = auth.uid();
$$ language sql stable security definer;

-- shop_members: a user can see their own memberships.
create policy "members read own" on shop_members
  for select using (user_id = auth.uid());

-- Generic per-shop policy applied to every tenant table.
do $$
declare t text;
begin
  foreach t in array array[
    'shops','products','reviews','review_requests','custom_questions',
    'discount_settings','discount_codes','email_templates','referrals',
    'referral_events','analytics_events'
  ]
  loop
    if t = 'shops' then
      execute format($f$
        create policy "shop members full access" on %1$I
        for all to authenticated
        using (id in (select current_user_shop_ids()))
        with check (id in (select current_user_shop_ids()));
      $f$, t);
    else
      execute format($f$
        create policy "shop members full access" on %1$I
        for all to authenticated
        using (shop_id in (select current_user_shop_ids()))
        with check (shop_id in (select current_user_shop_ids()));
      $f$, t);
    end if;
  end loop;
end $$;
