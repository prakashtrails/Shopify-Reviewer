import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useShop } from "../../lib/ShopContext";
import { Field, Toggle } from "../../components/ui";
import { TEMPLATE_DEFS, SAMPLE_VARS, renderTemplate, type TemplateDef } from "../../lib/emailDefaults";

interface StoredTemplate {
  key: string;
  enabled: boolean;
  subject: string | null;
  heading: string | null;
  body: string | null;
  button_text: string | null;
}

export default function EmailTemplates() {
  const { shop } = useShop();
  const [stored, setStored] = useState<Record<string, StoredTemplate>>({});
  const [active, setActive] = useState<string>(TEMPLATE_DEFS[0].key);
  const [draft, setDraft] = useState<StoredTemplate | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!shop) return;
    (async () => {
      const { data } = await supabase.from("email_templates").select("*").eq("shop_id", shop.id);
      const map: Record<string, StoredTemplate> = {};
      (data ?? []).forEach((t: any) => (map[t.key] = t));
      setStored(map);
    })();
  }, [shop]);

  // Build the working draft for the active template (stored value or default).
  useEffect(() => {
    const def = TEMPLATE_DEFS.find((t) => t.key === active)!;
    const s = stored[active];
    setDraft({
      key: active,
      enabled: s?.enabled ?? true,
      subject: s?.subject ?? def.subject,
      heading: s?.heading ?? def.heading,
      body: s?.body ?? def.body,
      button_text: s?.button_text ?? def.button_text,
    });
  }, [active, stored]);

  const def: TemplateDef = TEMPLATE_DEFS.find((t) => t.key === active)!;

  async function save() {
    if (!shop || !draft) return;
    await supabase.from("email_templates").upsert(
      { shop_id: shop.id, ...draft },
      { onConflict: "shop_id,key" },
    );
    setStored({ ...stored, [active]: draft });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  function resetToDefault() {
    setDraft({
      key: active, enabled: true,
      subject: def.subject, heading: def.heading, body: def.body, button_text: def.button_text,
    });
  }

  if (!draft) return null;

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* left: list + editor */}
      <div>
        <div className="card p-2 mb-4">
          {TEMPLATE_DEFS.map((t) => (
            <button
              key={t.key}
              onClick={() => setActive(t.key)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm ${
                active === t.key ? "bg-gray-100 font-medium" : "hover:bg-gray-50 text-gray-600"
              }`}
            >
              {t.label}
              {stored[t.key]?.enabled === false && <span className="text-xs text-gray-400"> · off</span>}
            </button>
          ))}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="font-semibold">{def.label}</div>
              <div className="text-xs text-gray-400">{def.description}</div>
            </div>
            <Toggle checked={draft.enabled} onChange={(v) => setDraft({ ...draft, enabled: v })} />
          </div>

          <Field label="Subject"><input className="input" value={draft.subject ?? ""} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></Field>
          <Field label="Heading"><input className="input" value={draft.heading ?? ""} onChange={(e) => setDraft({ ...draft, heading: e.target.value })} /></Field>
          <Field label="Body (HTML allowed)"><textarea className="input" rows={4} value={draft.body ?? ""} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></Field>
          <Field label="Button text"><input className="input w-52" value={draft.button_text ?? ""} onChange={(e) => setDraft({ ...draft, button_text: e.target.value })} /></Field>

          <div className="text-xs text-gray-400 mb-3">
            Placeholders: <code>{"{{customer_name}}"}</code>, <code>{"{{product_title}}"}</code>, <code>{"{{discount_code}}"}</code>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save}>{saved ? "Saved ✓" : "Save"}</button>
            <button className="btn-ghost" onClick={resetToDefault}>Reset to default</button>
          </div>
        </div>
      </div>

      {/* right: live preview */}
      <div>
        <div className="text-sm font-medium text-gray-500 mb-2">Live preview</div>
        <div className="rounded-xl border border-gray-200 overflow-hidden bg-gray-100 p-5">
          <div className="text-xs text-gray-400 mb-2">Subject: {renderTemplate(draft.subject ?? "", SAMPLE_VARS)}</div>
          <div className="bg-white rounded-xl max-w-md mx-auto overflow-hidden">
            <div className="px-7 pt-6 font-bold" style={{ color: shop?.settings?.widget?.accent ?? "#111827" }}>
              {shop?.name ?? shop?.shop_domain}
            </div>
            <div className="px-7 pt-2">
              <h2 className="text-xl font-bold mb-2">{renderTemplate(draft.heading ?? "", SAMPLE_VARS)}</h2>
              <div className="text-sm text-gray-700 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderTemplate(draft.body ?? "", SAMPLE_VARS) }} />
            </div>
            <div className="text-center py-6">
              <span className="inline-block text-white text-sm font-semibold rounded-lg px-6 py-3"
                style={{ background: shop?.settings?.widget?.accent ?? "#111827" }}>
                {draft.button_text}
              </span>
            </div>
          </div>
        </div>
        {draft.enabled === false && (
          <p className="text-xs text-amber-600 mt-2">This email is turned off and won't be sent.</p>
        )}
      </div>
    </div>
  );
}
