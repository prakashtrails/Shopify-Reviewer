import { useShop } from "../lib/ShopContext";
import { Section, Field, Toggle } from "../components/ui";

// Post-review upsell: after a customer submits a review, show a thank-you with a
// nudge to keep shopping (optionally a collection link + the review discount).
export default function Upsell() {
  const { shop, updateSettings } = useShop();
  const u = shop?.settings?.upsell ?? {};

  return (
    <div>
      <h1 className="text-2xl font-bold mb-5">Upsell</h1>
      <Section
        title="Post-review upsell"
        desc="Encourage another purchase right after a customer leaves a review."
      >
        <div className="flex items-center justify-between py-2 mb-2">
          <span className="text-sm font-medium">Enable post-review upsell</span>
          <Toggle checked={u.enabled ?? false} onChange={(v) => updateSettings({ upsell: { ...u, enabled: v } })} />
        </div>

        {u.enabled && (
          <>
            <Field label="Heading shown after review">
              <input className="input" value={u.heading ?? ""}
                placeholder="Thanks! Here's 10% off your next order 🎉"
                onChange={(e) => updateSettings({ upsell: { ...u, heading: e.target.value } })} />
            </Field>
            <Field label="Collection link" hint="Where the 'Keep shopping' button sends customers.">
              <input className="input" value={u.collection_url ?? ""}
                placeholder={`https://${shop?.shop_domain?.replace(".myshopify.com", "") ?? "yourstore"}.com/collections/bestsellers`}
                onChange={(e) => updateSettings({ upsell: { ...u, collection_url: e.target.value } })} />
            </Field>
            <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 text-sm text-gray-500">
              The widget shows this upsell in the success screen after submission, alongside
              any review-reward discount code.
            </div>
          </>
        )}
      </Section>
    </div>
  );
}
