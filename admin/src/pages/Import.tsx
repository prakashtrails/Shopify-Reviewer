import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useShop } from "../lib/ShopContext";
import { Section, Empty } from "../components/ui";
import { Stars } from "../components/Stars";
import { parseCsv, type ParsedReview, type SourceFormat } from "../lib/csv";

const FORMAT_LABEL: Record<SourceFormat, string> = {
  loox: "Loox", judgeme: "Judge.me", amazon: "Amazon", aliexpress: "AliExpress", generic: "Generic CSV",
};

export default function Import() {
  const { shop } = useShop();
  const navigate = useNavigate();
  const [rows, setRows] = useState<ParsedReview[]>([]);
  const [format, setFormat] = useState<SourceFormat>("generic");
  const [skipped, setSkipped] = useState(0);
  const [status, setStatus] = useState<"published" | "pending">("published");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult("");
    const parsed = await parseCsv(file);
    setRows(parsed.rows);
    setFormat(parsed.format);
    setSkipped(parsed.skipped);
  }

  async function doImport() {
    if (!shop || !rows.length) return;
    setBusy(true);
    setResult("");

    // Build product lookup from the synced products cache (by handle + id).
    const { data: products } = await supabase
      .from("products").select("shopify_product_id, title, handle").eq("shop_id", shop.id);
    const byHandle = new Map((products ?? []).map((p) => [p.handle, p]));
    const byId = new Map((products ?? []).map((p) => [String(p.shopify_product_id), p]));

    const records = rows.map((r) => {
      const prod =
        (r.product_id_raw && byId.get(r.product_id_raw)) ||
        (r.product_handle && byHandle.get(r.product_handle)) ||
        null;
      const productId = prod?.shopify_product_id ?? (r.product_id_raw && /^\d+$/.test(r.product_id_raw) ? Number(r.product_id_raw) : null);
      return {
        shop_id: shop.id,
        type: productId ? "product" : "store",
        shopify_product_id: productId,
        product_title: prod?.title ?? r.product_title,
        product_handle: prod?.handle ?? r.product_handle,
        rating: r.rating,
        title: r.title || null,
        body: r.body || null,
        author_name: r.author_name,
        author_email: r.author_email,
        status,
        is_verified: false,
        source: "import",
        media: r.media,
        created_at: r.created_at ?? new Date().toISOString(),
        published_at: status === "published" ? r.created_at ?? new Date().toISOString() : null,
      };
    });

    // Insert in chunks to stay within request limits.
    let inserted = 0;
    for (let i = 0; i < records.length; i += 200) {
      const chunk = records.slice(i, i + 200);
      const { error } = await supabase.from("reviews").insert(chunk);
      if (error) { setResult(`Error after ${inserted}: ${error.message}`); setBusy(false); return; }
      inserted += chunk.length;
    }
    setBusy(false);
    setResult(`Imported ${inserted} reviews.`);
    setRows([]);
    setTimeout(() => navigate("/reviews"), 1200);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Import reviews</h1>
      <p className="text-gray-500 mb-5">Upload a CSV exported from Loox, Judge.me, Amazon or AliExpress.</p>

      <Section title="Upload CSV" desc="We auto-detect the format and map columns for you.">
        <label className="block border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:bg-gray-50">
          <input type="file" accept=".csv,text/csv" hidden onChange={onFile} />
          <div className="text-gray-500">Click to choose a CSV file</div>
        </label>
        {!shop?.access_token && (
          <p className="text-xs text-amber-700 mt-3">
            Tip: connect Shopify and run <b>Sync products</b> first so imported reviews link to the right products (by handle or id).
          </p>
        )}
      </Section>

      {rows.length > 0 && (
        <Section
          title={`Preview — ${FORMAT_LABEL[format]}`}
          desc={`${rows.length} reviews ready${skipped ? `, ${skipped} rows skipped (no rating)` : ""}.`}
          actions={
            <div className="flex items-center gap-2">
              <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as any)}>
                <option value="published">Import as published</option>
                <option value="pending">Import as pending</option>
              </select>
              <button className="btn-primary" disabled={busy} onClick={doImport}>
                {busy ? "Importing…" : `Import ${rows.length}`}
              </button>
            </div>
          }
        >
          <div className="space-y-2 max-h-[420px] overflow-auto">
            {rows.slice(0, 50).map((r, i) => (
              <div key={i} className="flex items-start gap-3 border border-gray-100 rounded-lg p-3 text-sm">
                <Stars value={r.rating} size={13} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{r.author_name} {r.title && <span className="text-gray-400 font-normal">· {r.title}</span>}</div>
                  <div className="text-gray-600 truncate">{r.body}</div>
                  <div className="text-xs text-gray-400">{r.product_title ?? r.product_handle ?? "store review"}{r.media.length ? ` · ${r.media.length} media` : ""}</div>
                </div>
              </div>
            ))}
            {rows.length > 50 && <div className="text-xs text-gray-400 text-center">…and {rows.length - 50} more</div>}
          </div>
        </Section>
      )}

      {result && (
        <div className="card p-4 text-sm">{result}</div>
      )}
      {rows.length === 0 && !result && <Empty>No file selected yet.</Empty>}
    </div>
  );
}
