import { useState } from "react";
import { useShop } from "../../lib/ShopContext";
import { Section, Field, Toggle } from "../../components/ui";

export default function Preferences() {
  const { shop, updateSettings } = useShop();
  const pub = shop?.settings?.publishing ?? {};
  const [reviewUrl, setReviewUrl] = useState(shop?.settings?.review_page_url ?? "");
  const [saved, setSaved] = useState(false);

  async function saveUrl() {
    await updateSettings({ review_page_url: reviewUrl.trim() });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <>
      <Section
        title="Publishing reviews"
        desc="Control how new reviews are handled before they appear on your store."
      >
        <div className="flex items-center justify-between py-2">
          <div>
            <div className="text-sm font-medium">Auto-publish new reviews</div>
            <div className="text-xs text-gray-400">When off, every review waits for your approval.</div>
          </div>
          <Toggle checked={pub.auto_publish ?? false}
            onChange={(v) => updateSettings({ publishing: { ...pub, auto_publish: v } })} />
        </div>
        {pub.auto_publish && (
          <Field label="Only auto-publish reviews rated at least">
            <select className="input w-40"
              value={pub.auto_publish_min_rating ?? 4}
              onChange={(e) => updateSettings({ publishing: { ...pub, auto_publish_min_rating: Number(e.target.value) } })}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} stars</option>)}
            </select>
          </Field>
        )}
      </Section>

      <Section
        title="Review link & QR code"
        desc="The public page customers land on from emails or a scanned QR code."
        actions={<button className="btn-primary" onClick={saveUrl}>{saved ? "Saved ✓" : "Save"}</button>}
      >
        <Field
          label="Review page URL"
          hint="Where the widget is embedded (e.g. a page on your store rendering the snippet). The ?token= is appended automatically."
        >
          <input className="input" value={reviewUrl}
            onChange={(e) => setReviewUrl(e.target.value)}
            placeholder={`https://${shop?.shop_domain?.replace(".myshopify.com", "") ?? "yourstore"}.com/pages/reviews`} />
        </Field>
        {reviewUrl && (
          <div className="flex items-center gap-4 mt-2">
            <img
              alt="QR code"
              className="rounded-lg border border-gray-200"
              width={120}
              height={120}
              src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(reviewUrl)}`}
            />
            <div className="text-sm text-gray-500">
              Print this QR on packaging inserts so customers can review without an email.
              <br />
              <a className="text-ink underline" href={reviewUrl} target="_blank" rel="noreferrer">{reviewUrl}</a>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
