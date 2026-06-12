// Minimal Shopify Admin API helpers (REST + GraphQL) plus webhook HMAC verify.

const API_VERSION = "2024-10";

export interface Shop {
  id: string;
  shop_domain: string;
  access_token: string | null;
  webhook_secret: string | null;
}

export async function shopifyRest(
  shop: Shop,
  path: string,
  init: RequestInit = {},
) {
  const url = `https://${shop.shop_domain}/admin/api/${API_VERSION}/${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      "X-Shopify-Access-Token": shop.access_token ?? "",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`Shopify REST ${path} ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function shopifyGraphQL(
  shop: Shop,
  query: string,
  variables: Record<string, unknown> = {},
) {
  const url = `https://${shop.shop_domain}/admin/api/${API_VERSION}/graphql.json`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "X-Shopify-Access-Token": shop.access_token ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  const data = await res.json();
  if (data.errors) throw new Error(JSON.stringify(data.errors));
  return data.data;
}

// Verify the X-Shopify-Hmac-Sha256 header against the raw request body.
export async function verifyShopifyHmac(
  rawBody: string,
  hmacHeader: string | null,
  secret: string,
): Promise<boolean> {
  if (!hmacHeader) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody),
  );
  const digest = btoa(String.fromCharCode(...new Uint8Array(sig)));
  // constant-time-ish compare
  if (digest.length !== hmacHeader.length) return false;
  let diff = 0;
  for (let i = 0; i < digest.length; i++) {
    diff |= digest.charCodeAt(i) ^ hmacHeader.charCodeAt(i);
  }
  return diff === 0;
}

// Create a Shopify price-rule + discount code (used for review rewards / referrals).
export async function createDiscountCode(
  shop: Shop,
  opts: {
    title: string;
    code: string;
    valueType: "fixed_amount" | "percentage";
    amount: number; // positive number; converted to negative for Shopify
    usageLimit?: number;
    oncePerCustomer?: boolean;
  },
): Promise<string> {
  const priceRule = await shopifyRest(shop, "price_rules.json", {
    method: "POST",
    body: JSON.stringify({
      price_rule: {
        title: opts.title,
        target_type: "line_item",
        target_selection: "all",
        allocation_method: "across",
        value_type: opts.valueType,
        value: `-${Math.abs(opts.amount)}`,
        customer_selection: "all",
        usage_limit: opts.usageLimit ?? null,
        once_per_customer: opts.oncePerCustomer ?? true,
        starts_at: new Date().toISOString(),
      },
    }),
  });
  const ruleId = priceRule.price_rule.id;
  await shopifyRest(shop, `price_rules/${ruleId}/discount_codes.json`, {
    method: "POST",
    body: JSON.stringify({ discount_code: { code: opts.code } }),
  });
  return opts.code;
}
