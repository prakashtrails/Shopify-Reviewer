import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useShop } from "../../lib/ShopContext";
import { Section, Field, Toggle } from "../../components/ui";
import type { DiscountSettings } from "../../lib/types";

const DEFAULTS: Omit<DiscountSettings, "shop_id"> = {
  enabled: false,
  discount_type: "same",
  value_type: "fixed",
  text_amount: 0,
  photo_amount: 0,
  video_amount: 0,
  generation_type: "shared",
  shared_code: "",
  offer_timing: "on_submit",
  collection_id: null,
};

export default function Discounts() {
  const { shop } = useShop();
  const [d, setD] = useState<DiscountSettings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!shop) return;
    (async () => {
      const { data } = await supabase.from("discount_settings").select("*").eq("shop_id", shop.id).maybeSingle();
      setD((data as DiscountSettings) ?? { shop_id: shop.id, ...DEFAULTS });
    })();
  }, [shop]);

  if (!d) return <div className="text-gray-400">Loading…</div>;
  const set = (p: Partial<DiscountSettings>) => setD({ ...d, ...p });

  async function save() {
    if (!d) return;
    await supabase.from("discount_settings").upsert(d, { onConflict: "shop_id" });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const unit = d.value_type === "percentage" ? "%" : shop?.currency ?? "$";

  return (
    <Section
      title="Discount for photo and video reviews"
      desc="Reward customers who leave a review (with media) by offering a discount on their next purchase."
      actions={<button className="btn-primary" onClick={save}>{saved ? "Saved ✓" : "Save"}</button>}
    >
      <div className="flex items-center justify-between py-2 mb-2">
        <span className="font-medium text-sm">Enable discount for reviews</span>
        <Toggle checked={d.enabled} onChange={(v) => set({ enabled: v })} />
      </div>

      {d.enabled && (
        <>
          <Field label="Discount type">
            <div className="flex gap-4">
              <Radio name="dtype" label="Same discount" checked={d.discount_type === "same"} onChange={() => set({ discount_type: "same" })} />
              <Radio name="dtype" label="Different per media type" checked={d.discount_type === "different"} onChange={() => set({ discount_type: "different" })} />
            </div>
          </Field>

          <Field label="Value type">
            <select className="input w-48" value={d.value_type} onChange={(e) => set({ value_type: e.target.value as any })}>
              <option value="fixed">Fixed amount</option>
              <option value="percentage">Percentage</option>
            </select>
          </Field>

          {d.discount_type === "same" ? (
            <Field label={`Discount amount (${unit})`}>
              <input type="number" className="input w-40" value={d.photo_amount}
                onChange={(e) => set({ photo_amount: Number(e.target.value), text_amount: Number(e.target.value) })} />
            </Field>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              <Field label={`Text review (${unit})`}>
                <input type="number" className="input" value={d.text_amount} onChange={(e) => set({ text_amount: Number(e.target.value) })} />
              </Field>
              <Field label={`Photo review (${unit})`}>
                <input type="number" className="input" value={d.photo_amount} onChange={(e) => set({ photo_amount: Number(e.target.value) })} />
              </Field>
              <Field label={`Video review (${unit})`}>
                <input type="number" className="input" value={d.video_amount} onChange={(e) => set({ video_amount: Number(e.target.value) })} />
              </Field>
            </div>
          )}

          <Field label="Discount generation">
            <div className="space-y-2">
              <Radio name="gen" label="Auto-generate a one-time code for each review" checked={d.generation_type === "auto"} onChange={() => set({ generation_type: "auto" })} />
              <Radio name="gen" label="Use the same Shopify discount code for all customers" checked={d.generation_type === "shared"} onChange={() => set({ generation_type: "shared" })} />
            </div>
          </Field>

          {d.generation_type === "shared" && (
            <Field label="Shopify discount code" hint="Create this code in Shopify first, then paste it here.">
              <input className="input w-60" placeholder="e.g. 200OFF" value={d.shared_code ?? ""} onChange={(e) => set({ shared_code: e.target.value })} />
            </Field>
          )}

          <Field label="When to offer the discount">
            <select className="input w-72" value={d.offer_timing} onChange={(e) => set({ offer_timing: e.target.value as any })}>
              <option value="on_submit">Immediately after review is submitted</option>
              <option value="via_reminder">Only in reminder emails</option>
            </select>
          </Field>
        </>
      )}
    </Section>
  );
}

function Radio({ name, label, checked, onChange }: { name: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}
