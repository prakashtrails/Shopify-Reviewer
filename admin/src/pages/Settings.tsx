import { useState } from "react";
import { useShop } from "../lib/ShopContext";
import { adminApi, FUNCTIONS_URL } from "../lib/supabase";
import { Section, Field } from "../components/ui";

export default function Settings() {
  const { shop, refresh } = useShop();
  const [domain, setDomain] = useState(shop?.shop_domain ?? "");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function connect() {
    setBusy("connect"); setMsg(null);
    try {
      const r = await adminApi("connect", { shop_domain: domain.trim(), access_token: token.trim() });
      setMsg({ ok: true, text: `Connected to ${r.shop.name}. Webhooks registered.` });
      setToken("");
      await refresh();
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    setBusy("");
  }
  async function sync() {
    setBusy("sync"); setMsg(null);
    try {
      const r = await adminApi("sync-products", {});
      setMsg({ ok: true, text: `Synced ${r.synced} products.` });
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    setBusy("");
  }

  const webhookUrl = `${FUNCTIONS_URL}/shopify-webhook`;
  const cronUrl = `${FUNCTIONS_URL}/send-review-requests`;
  const publicApi = `${FUNCTIONS_URL}/public-api`;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-5">Settings</h1>

      <Section
        title="Shopify connection"
        desc="Connect your store with a custom-app Admin API token (no App Store review needed)."
      >
        {shop?.access_token ? (
          <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800 mb-4">
            ✓ Connected to <b>{shop.shop_domain}</b>
          </div>
        ) : (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 mb-4">
            Not connected yet.
          </div>
        )}

        <ol className="text-sm text-gray-600 list-decimal ml-5 space-y-1 mb-4">
          <li>Shopify admin → <b>Settings → Apps and sales channels → Develop apps</b>.</li>
          <li>Create an app, then under <b>Configuration → Admin API scopes</b> grant:
            <code className="block mt-1 bg-gray-100 rounded px-2 py-1">read_orders, read_products, read_fulfillments, write_discounts, write_price_rules</code>
          </li>
          <li>Install the app, then copy the <b>Admin API access token</b> (starts with <code>shpat_</code>).</li>
        </ol>

        <Field label="Store domain">
          <input className="input" value={domain} onChange={(e) => setDomain(e.target.value)}
            placeholder="yourstore.myshopify.com" />
        </Field>
        <Field label="Admin API access token">
          <input className="input" type="password" value={token} onChange={(e) => setToken(e.target.value)}
            placeholder="shpat_••••••••••••" />
        </Field>
        {msg && (
          <div className={`rounded-lg p-3 text-sm mb-3 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
            {msg.text}
          </div>
        )}
        <div className="flex gap-2">
          <button className="btn-primary" disabled={busy === "connect" || !domain || !token} onClick={connect}>
            {busy === "connect" ? "Connecting…" : "Connect store"}
          </button>
          {shop?.access_token && (
            <button className="btn-ghost" disabled={busy === "sync"} onClick={sync}>
              {busy === "sync" ? "Syncing…" : "Sync products"}
            </button>
          )}
        </div>
      </Section>

      <Section title="Integration values" desc="Used by the storefront widget and webhooks.">
        <CopyRow label="Public shop token" value={shop?.public_token ?? ""} />
        <CopyRow label="Public API base" value={publicApi} />
        <CopyRow label="Webhook URL (auto-registered on connect)" value={webhookUrl} />
        <CopyRow label="Cron URL (schedule every ~15 min)" value={cronUrl} />
        <p className="text-xs text-gray-400 mt-3">
          Schedule the cron URL with Supabase scheduled functions / pg_cron, or any external
          cron, passing the <code>CRON_SECRET</code> as <code>?secret=</code> or the
          <code> x-cron-secret</code> header.
        </p>
      </Section>
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mb-3">
      <div className="label">{label}</div>
      <div className="flex gap-2">
        <input className="input font-mono text-xs" readOnly value={value} />
        <button className="btn-ghost text-sm shrink-0" onClick={() => {
          navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200);
        }}>{copied ? "Copied" : "Copy"}</button>
      </div>
    </div>
  );
}
