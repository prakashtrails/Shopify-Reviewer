import { useEffect, useState, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { useShop } from "../../lib/ShopContext";
import { Section, Field, Toggle, Empty } from "../../components/ui";
import type { CustomQuestion } from "../../lib/types";

export default function ReviewForm() {
  const { shop, updateSettings } = useShop();
  const [questions, setQuestions] = useState<CustomQuestion[]>([]);
  const [adding, setAdding] = useState(false);
  const form = shop?.settings?.form ?? {};

  const load = useCallback(async () => {
    if (!shop) return;
    const { data } = await supabase.from("custom_questions").select("*")
      .eq("shop_id", shop.id).order("position");
    setQuestions((data ?? []) as CustomQuestion[]);
  }, [shop]);
  useEffect(() => { load(); }, [load]);

  async function addQuestion(q: { question: string; type: string; options: string[] }) {
    await supabase.from("custom_questions").insert({
      shop_id: shop!.id, question: q.question, type: q.type, options: q.options,
      position: questions.length,
    });
    setAdding(false);
    load();
  }
  async function toggle(id: string, active: boolean) {
    await supabase.from("custom_questions").update({ active }).eq("id", id);
    load();
  }
  async function remove(id: string) {
    await supabase.from("custom_questions").delete().eq("id", id);
    load();
  }

  return (
    <>
      <Section title="Form customization" desc="Choose what the review form asks for.">
        <Row label="Ask for customer email">
          <Toggle checked={form.ask_email ?? true} onChange={(v) => updateSettings({ form: { ...form, ask_email: v } })} />
        </Row>
        <Row label="Require a photo or video">
          <Toggle checked={form.require_media ?? false} onChange={(v) => updateSettings({ form: { ...form, require_media: v } })} />
        </Row>
      </Section>

      <Section
        title="Custom questions"
        desc="Ask custom questions to collect richer reviews (e.g. fit, quality)."
        actions={<button className="btn-primary" onClick={() => setAdding(true)}>+ Add question</button>}
      >
        {adding && <QuestionEditor onSave={addQuestion} onCancel={() => setAdding(false)} />}
        {questions.length === 0 && !adding ? (
          <Empty>No custom questions yet.</Empty>
        ) : (
          <div className="space-y-2">
            {questions.map((q) => (
              <div key={q.id} className="flex items-center justify-between border border-gray-100 rounded-lg p-3">
                <div>
                  <div className="font-medium text-sm">{q.question}</div>
                  <div className="text-xs text-gray-400">
                    {q.type}{q.type === "choice" ? ` · ${q.options.join(", ")}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Toggle checked={q.active} onChange={(v) => toggle(q.id, v)} />
                  <button className="text-sm text-red-600" onClick={() => remove(q.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  );
}

function QuestionEditor({ onSave, onCancel }: { onSave: (q: any) => void; onCancel: () => void }) {
  const [question, setQuestion] = useState("");
  const [type, setType] = useState("text");
  const [options, setOptions] = useState("");
  return (
    <div className="border border-gray-200 rounded-lg p-4 mb-3 bg-gray-50">
      <Field label="Question">
        <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. How was the fit?" />
      </Field>
      <Field label="Answer type">
        <select className="input w-48" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="text">Text</option>
          <option value="rating">Rating (1–5)</option>
          <option value="choice">Multiple choice</option>
        </select>
      </Field>
      {type === "choice" && (
        <Field label="Options (comma separated)">
          <input className="input" value={options} onChange={(e) => setOptions(e.target.value)}
            placeholder="Runs small, True to size, Runs large" />
        </Field>
      )}
      <div className="flex gap-2">
        <button className="btn-primary text-sm" disabled={!question.trim()}
          onClick={() => onSave({ question: question.trim(), type, options: options.split(",").map((s) => s.trim()).filter(Boolean) })}>
          Save question
        </button>
        <button className="btn-ghost text-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
