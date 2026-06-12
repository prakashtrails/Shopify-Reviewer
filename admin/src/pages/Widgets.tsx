import { useState } from "react";
import { useShop } from "../lib/ShopContext";
import { Section, Field } from "../components/ui";
import { Stars } from "../components/Stars";
import { FUNCTIONS_URL } from "../lib/supabase";

export default function Widgets() {
  const { shop, updateSettings } = useShop();
  const w = shop?.settings?.widget ?? {};
  const [accent, setAccent] = useState(w.accent ?? "#111827");
  const [layout, setLayout] = useState(w.layout ?? "grid");
  const [copied, setCopied] = useState(false);

  async function save() { await updateSettings({ widget: { ...w, accent, layout } }); }

  const snippet = `<script>
  window.RevuoConfig = {
    apiBase: "${FUNCTIONS_URL}/public-api",
    shopToken: "${shop?.public_token ?? "YOUR_TOKEN"}",
    accent: "${accent}"
  };
</script>
<div id="revuo-reviews"
     data-product-id="{{ product.id }}"
     data-product-title="{{ product.title | escape }}"
     data-product-handle="{{ product.handle }}"></div>
<script src="https://YOUR-CDN/revuo-widget.js" defer></script>`;

  function copy() {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-5">Widgets</h1>

      <Section title="Appearance" desc="Style the storefront review widget."
        actions={<button className="btn-primary" onClick={save}>Save</button>}>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Accent color">
            <div className="flex items-center gap-2">
              <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)}
                className="h-9 w-12 rounded border border-gray-200" />
              <input className="input w-32" value={accent} onChange={(e) => setAccent(e.target.value)} />
            </div>
          </Field>
          <Field label="Layout">
            <select className="input" value={layout} onChange={(e) => setLayout(e.target.value as any)}>
              <option value="grid">Grid (masonry)</option>
              <option value="list">List</option>
            </select>
          </Field>
        </div>

        {/* preview */}
        <div className="mt-2 rounded-xl border border-gray-200 p-5 bg-gray-50">
          <div className="text-xs uppercase tracking-wide text-gray-400 mb-3">Preview</div>
          <div className="flex items-center gap-3 mb-4">
            <div className="text-3xl font-bold">4.6</div>
            <div><Stars value={4.6} /><div className="text-xs text-gray-500">128 reviews</div></div>
            <button className="ml-auto rounded-lg px-4 py-2 text-sm font-semibold text-white" style={{ background: accent }}>
              Write a review
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { n: "Aisha", t: "Perfect fit!", b: "Soft fabric and true to size." },
              { n: "Rahul", t: "Great quality", b: "Exceeded expectations, will buy again." },
            ].map((r) => (
              <div key={r.n} className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="font-semibold text-sm">{r.n}</div>
                <Stars value={5} size={13} />
                <div className="font-medium text-sm mt-1">{r.t}</div>
                <div className="text-sm text-gray-600">{r.b}</div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Embed on your store" desc="Paste this where you want reviews to appear (e.g. sections/main-product.liquid).">
        <pre className="bg-ink text-gray-100 rounded-lg p-4 text-xs overflow-auto">{snippet}</pre>
        <button className="btn-ghost mt-3" onClick={copy}>{copied ? "Copied ✓" : "Copy snippet"}</button>
        <p className="text-xs text-gray-400 mt-2">
          Replace <code>YOUR-CDN/revuo-widget.js</code> with the hosted widget bundle URL.
          Add <code>&lt;span class="revuo-badge" data-product-id="&#123;&#123; product.id &#125;&#125;"&gt;&lt;/span&gt;</code> near the title for a compact star badge.
        </p>
      </Section>

      <Section title="More widget placements" desc="Drop any of these anywhere in your theme (the config script above must be present once on the page).">
        <div className="space-y-3 text-sm">
          {[
            { name: "Product star badge", code: `<span class="revuo-badge" data-product-id="{{ product.id }}"></span>` },
            { name: "Store-wide rating badge (footer/home)", code: `<span class="revuo-store-badge"></span>` },
            { name: "Reviews carousel", code: `<div class="revuo-carousel" data-product-id="{{ product.id }}"></div>` },
            { name: "Photo wall (gallery)", code: `<div class="revuo-photo-wall" data-product-id="{{ product.id }}"></div>` },
            { name: "Floating 'happy customers' pop-in (home/all pages)", code: `<div class="revuo-happy"></div>` },
            { name: "Questions & Answers", code: `<div id="revuo-qa" data-product-id="{{ product.id }}" data-product-title="{{ product.title | escape }}"></div>` },
            { name: "All-reviews page (store reviews, no product id)", code: `<div id="revuo-reviews"></div>` },
          ].map((w) => (
            <div key={w.name} className="flex items-center justify-between gap-3 border border-gray-100 rounded-lg p-3">
              <div>
                <div className="font-medium">{w.name}</div>
                <code className="text-xs text-gray-500 break-all">{w.code}</code>
              </div>
              <button className="btn-ghost text-xs shrink-0" onClick={() => navigator.clipboard.writeText(w.code)}>Copy</button>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Google Shopping reviews feed" desc="Submit this URL in Google Merchant Center → Product reviews to show your star ratings on Google.">
        <div className="flex gap-2">
          <input className="input font-mono text-xs" readOnly
            value={`${FUNCTIONS_URL}/feeds/google?token=${shop?.public_token ?? ""}`} />
          <button className="btn-ghost text-sm shrink-0"
            onClick={() => navigator.clipboard.writeText(`${FUNCTIONS_URL}/feeds/google?token=${shop?.public_token ?? ""}`)}>
            Copy
          </button>
        </div>
      </Section>
    </div>
  );
}
