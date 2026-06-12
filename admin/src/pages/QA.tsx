import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useShop } from "../lib/ShopContext";
import { StatusPill, Empty } from "../components/ui";

interface QA {
  id: string;
  shopify_product_id: number | null;
  product_title: string | null;
  question: string;
  asker_name: string | null;
  asker_email: string | null;
  answer: string | null;
  status: string;
  created_at: string;
}

export default function QA() {
  const { shop } = useShop();
  const [rows, setRows] = useState<QA[]>([]);
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    if (!shop) return;
    let q = supabase.from("questions_answers").select("*")
      .eq("shop_id", shop.id).order("created_at", { ascending: false });
    if (filter !== "all") q = q.eq("status", filter);
    const { data } = await q;
    setRows((data ?? []) as QA[]);
  }, [shop, filter]);
  useEffect(() => { load(); }, [load]);

  async function remove(id: string) {
    if (!confirm("Delete this question?")) return;
    await supabase.from("questions_answers").delete().eq("id", id);
    load();
  }

  const pending = rows.filter((r) => r.status === "pending").length;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Questions & Answers</h1>
      <p className="text-gray-500 mb-5">
        Answer customer questions; published Q&A appears in the storefront Q&A widget.
        {pending > 0 && <span className="text-amber-600"> · {pending} awaiting an answer</span>}
      </p>

      <div className="flex gap-2 mb-4">
        {["all", "pending", "published", "hidden"].map((f) => (
          <button key={f} className={`tab ${filter === f ? "tab-active" : "tab-idle"}`} onClick={() => setFilter(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <Empty>No questions yet.</Empty>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => <QARow key={r.id} r={r} onChange={load} onRemove={remove} />)}
        </div>
      )}
    </div>
  );
}

function QARow({ r, onChange, onRemove }: { r: QA; onChange: () => void; onRemove: (id: string) => void }) {
  const [answer, setAnswer] = useState(r.answer ?? "");
  const [editing, setEditing] = useState(!r.answer);

  async function saveAnswer(publish: boolean) {
    await supabase.from("questions_answers").update({
      answer: answer.trim() || null,
      answered_at: answer.trim() ? new Date().toISOString() : null,
      status: publish ? "published" : r.status,
    }).eq("id", r.id);
    setEditing(false);
    onChange();
  }
  async function setStatus(status: string) {
    await supabase.from("questions_answers").update({ status }).eq("id", r.id);
    onChange();
  }

  return (
    <div className="card p-4">
      <div className="flex justify-between items-start">
        <div className="flex gap-2">
          <span className="w-6 h-6 rounded bg-gray-100 text-gray-700 font-bold text-sm flex items-center justify-center">Q</span>
          <div>
            <div className="font-medium">{r.question}</div>
            <div className="text-xs text-gray-400">
              {r.asker_name ?? "Customer"}{r.product_title ? ` · ${r.product_title}` : ""} · {new Date(r.created_at).toLocaleDateString()}
            </div>
          </div>
        </div>
        <StatusPill status={r.status} />
      </div>

      <div className="mt-3 pl-8">
        {editing ? (
          <>
            <textarea className="input" rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)}
              placeholder="Write your answer…" />
            <div className="flex gap-2 mt-2">
              <button className="btn-primary text-sm" disabled={!answer.trim()} onClick={() => saveAnswer(true)}>Answer & publish</button>
              <button className="btn-ghost text-sm" onClick={() => saveAnswer(false)}>Save draft</button>
              {r.answer && <button className="btn-ghost text-sm" onClick={() => { setAnswer(r.answer ?? ""); setEditing(false); }}>Cancel</button>}
            </div>
          </>
        ) : (
          <div className="bg-gray-50 rounded-lg p-3 text-sm flex justify-between items-start gap-3">
            <div><b className="text-xs text-gray-500 block mb-0.5">Answer</b>{r.answer}</div>
            <button className="text-sm text-gray-500 shrink-0" onClick={() => setEditing(true)}>Edit</button>
          </div>
        )}
      </div>

      <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
        {r.status !== "published" && r.answer && (
          <button className="btn-ghost text-sm" onClick={() => setStatus("published")}>Publish</button>
        )}
        {r.status === "published" && (
          <button className="btn-ghost text-sm" onClick={() => setStatus("hidden")}>Unpublish</button>
        )}
        <button className="btn-ghost text-sm text-red-600 ml-auto" onClick={() => onRemove(r.id)}>Delete</button>
      </div>
    </div>
  );
}
