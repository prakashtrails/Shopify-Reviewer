import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useShop } from "../lib/ShopContext";
import { Stars } from "../components/Stars";
import { StatusPill, Empty } from "../components/ui";
import { exportReviewsCsv } from "../lib/csv";
import type { Review, ReviewStatus } from "../lib/types";

const PER_PAGE = 20;

export default function Reviews() {
  const { shop } = useShop();
  const [tab, setTab] = useState<"product" | "store">("product");
  const [status, setStatus] = useState<ReviewStatus | "all">("all");
  const [rating, setRating] = useState<number | "all">("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Review[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [summary, setSummary] = useState({ avg: 0, count: 0 });
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!shop) return;
    let q = supabase
      .from("reviews")
      .select("*", { count: "exact" })
      .eq("shop_id", shop.id)
      .eq("type", tab)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .range(page * PER_PAGE, page * PER_PAGE + PER_PAGE - 1);
    if (status !== "all") q = q.eq("status", status);
    if (rating !== "all") q = q.eq("rating", rating);
    if (search.trim()) q = q.or(`author_name.ilike.%${search}%,body.ilike.%${search}%,author_email.ilike.%${search}%`);
    const { data, count } = await q;
    setRows((data ?? []) as Review[]);
    setTotal(count ?? 0);

    const { data: all } = await supabase
      .from("reviews").select("rating").eq("shop_id", shop.id).eq("type", tab).eq("status", "published");
    const rs = all ?? [];
    setSummary({
      count: rs.length,
      avg: rs.length ? rs.reduce((a, r) => a + r.rating, 0) / rs.length : 0,
    });
  }, [shop, tab, status, rating, search, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(0); setSelected(new Set()); }, [tab, status, rating, search]);

  async function act(id: string, patch: Partial<Review>) {
    if (patch.status === "published") (patch as any).published_at = new Date().toISOString();
    await supabase.from("reviews").update(patch).eq("id", id);
    load();
  }
  async function remove(id: string) {
    if (!confirm("Delete this review permanently?")) return;
    await supabase.from("reviews").delete().eq("id", id);
    load();
  }

  // --- bulk actions ---------------------------------------------------------
  function toggleSel(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }
  function toggleAll() {
    setSelected((s) => (s.size === rows.length ? new Set() : new Set(rows.map((r) => r.id))));
  }
  async function bulk(patch: Partial<Review> | "delete") {
    const ids = [...selected];
    if (!ids.length) return;
    if (patch === "delete") {
      if (!confirm(`Delete ${ids.length} review(s) permanently?`)) return;
      await supabase.from("reviews").delete().in("id", ids);
    } else {
      if (patch.status === "published") (patch as any).published_at = new Date().toISOString();
      await supabase.from("reviews").update(patch).in("id", ids);
    }
    setSelected(new Set());
    load();
  }

  async function exportAll() {
    if (!shop) return;
    let q = supabase.from("reviews").select("*").eq("shop_id", shop.id).eq("type", tab)
      .order("created_at", { ascending: false });
    if (status !== "all") q = q.eq("status", status);
    if (rating !== "all") q = q.eq("rating", rating);
    const { data } = await q;
    exportReviewsCsv(data ?? [], `revuo-${tab}-reviews.csv`);
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-1">
        <h1 className="text-2xl font-bold">Manage reviews</h1>
        <div className="flex gap-2">
          <button className="btn-ghost text-sm" onClick={exportAll}>Export CSV</button>
          <Link to="/import" className="btn-primary text-sm">Import reviews</Link>
        </div>
      </div>
      <div className="flex items-center gap-2 text-gray-500 mb-5">
        <span className="font-semibold text-ink">{summary.count}</span> published
        <Stars value={summary.avg} /> {summary.avg.toFixed(1)}
      </div>

      {/* tabs */}
      <div className="flex gap-2 mb-4">
        <button className={`tab ${tab === "product" ? "tab-active" : "tab-idle"}`} onClick={() => setTab("product")}>
          Product reviews
        </button>
        <button className={`tab ${tab === "store" ? "tab-active" : "tab-idle"}`} onClick={() => setTab("store")}>
          Store reviews
        </button>
      </div>

      {/* filters */}
      <div className="card p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          className="input flex-1 min-w-[200px]"
          placeholder="Search by name, email or text…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as any)}>
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="published">Published</option>
          <option value="hidden">Hidden</option>
          <option value="spam">Spam</option>
        </select>
        <select className="input w-auto" value={rating} onChange={(e) => setRating(e.target.value === "all" ? "all" : Number(e.target.value))}>
          <option value="all">All ratings</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}
        </select>
      </div>

      {rows.length === 0 ? (
        <Empty>No reviews found.</Empty>
      ) : (
        <>
          <div className="flex items-center gap-3 mb-3 text-sm">
            <label className="flex items-center gap-2 text-gray-500 cursor-pointer">
              <input type="checkbox" checked={selected.size === rows.length && rows.length > 0} onChange={toggleAll} />
              Select all
            </label>
            {selected.size > 0 && (
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-gray-500">{selected.size} selected</span>
                <button className="btn-ghost text-xs" onClick={() => bulk({ status: "published" })}>Publish</button>
                <button className="btn-ghost text-xs" onClick={() => bulk({ status: "hidden" })}>Hide</button>
                <button className="btn-ghost text-xs" onClick={() => bulk({ status: "spam" })}>Spam</button>
                <button className="btn-ghost text-xs text-red-600" onClick={() => bulk("delete")}>Delete</button>
              </div>
            )}
          </div>
          <div className="space-y-3">
            {rows.map((r) => (
              <ReviewRow key={r.id} r={r} onAct={act} onRemove={remove} onReply={load}
                selected={selected.has(r.id)} onToggleSelect={() => toggleSel(r.id)} />
            ))}
          </div>
        </>
      )}

      {total > PER_PAGE && (
        <div className="flex items-center justify-between mt-5 text-sm">
          <button className="btn-ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-gray-500">
            {page * PER_PAGE + 1}–{Math.min((page + 1) * PER_PAGE, total)} of {total}
          </span>
          <button className="btn-ghost" disabled={(page + 1) * PER_PAGE >= total} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

function ReviewRow({
  r, onAct, onRemove, onReply, selected, onToggleSelect,
}: {
  r: Review;
  onAct: (id: string, patch: Partial<Review>) => void;
  onRemove: (id: string) => void;
  onReply: () => void;
  selected: boolean;
  onToggleSelect: () => void;
}) {
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(r.reply?.body ?? "");

  async function saveReply() {
    await supabase.from("reviews").update({
      reply: reply.trim() ? { body: reply.trim(), at: new Date().toISOString() } : null,
    }).eq("id", r.id);
    setReplying(false);
    onReply();
  }

  return (
    <div
      className="card p-4"
      style={{ borderLeft: `3px solid ${
        r.status === "published" ? "#16a34a" : r.status === "pending" ? "#f59e0b" :
        r.status === "spam" ? "#dc2626" : "#9ca3af"}` }}
    >
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={selected} onChange={onToggleSelect} className="mr-1" />
            <span className="font-semibold">{r.author_name}</span>
            {r.is_verified && <span className="pill bg-green-50 text-green-700">✓ Verified</span>}
            {r.featured && <span className="pill bg-ink text-white">Pinned</span>}
            {r.flagged_reason && <span className="pill bg-red-50 text-red-700">⚑ {r.flagged_reason}</span>}
          </div>
          {r.product_title && <a className="text-sm text-gray-500 hover:underline">{r.product_title}</a>}
        </div>
        <div className="text-right">
          <StatusPill status={r.status} />
          <div className="text-xs text-gray-400 mt-1">{new Date(r.created_at).toLocaleString()}</div>
        </div>
      </div>

      <div className="mt-2"><Stars value={r.rating} /></div>
      {r.title && <div className="font-medium mt-1">{r.title}</div>}
      {r.body && <p className="text-sm text-gray-700 mt-1">{r.body}</p>}

      {r.media?.length > 0 && (
        <div className="flex gap-2 mt-2">
          {r.media.map((m, i) =>
            m.type === "video" ? (
              <video key={i} src={m.url} className="h-16 w-16 rounded object-cover" muted />
            ) : (
              <a key={i} href={m.url} target="_blank" rel="noreferrer">
                <img src={m.url} className="h-16 w-16 rounded object-cover" />
              </a>
            ),
          )}
        </div>
      )}

      {r.custom_answers?.length > 0 && (
        <div className="mt-2 text-sm text-gray-600">
          {r.custom_answers.map((a, i) => (
            <div key={i}><b>{a.question}:</b> {a.answer}</div>
          ))}
        </div>
      )}

      {r.reply?.body && !replying && (
        <div className="mt-2 bg-gray-50 rounded-lg p-3 text-sm">
          <b className="block text-xs text-gray-500 mb-0.5">Your response</b>
          {r.reply.body}
        </div>
      )}

      {replying && (
        <div className="mt-3">
          <textarea className="input" rows={3} value={reply} onChange={(e) => setReply(e.target.value)}
            placeholder="Write a public response…" />
          <div className="flex gap-2 mt-2">
            <button className="btn-primary text-sm" onClick={saveReply}>Save reply</button>
            <button className="btn-ghost text-sm" onClick={() => setReplying(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* actions */}
      <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
        {r.status !== "published" && (
          <button className="btn-ghost text-sm" onClick={() => onAct(r.id, { status: "published" })}>Publish</button>
        )}
        {r.status === "published" && (
          <button className="btn-ghost text-sm" onClick={() => onAct(r.id, { status: "hidden" })}>Unpublish</button>
        )}
        <button className="btn-ghost text-sm" onClick={() => onAct(r.id, { featured: !r.featured })}>
          {r.featured ? "Unpin" : "Pin"}
        </button>
        <button className="btn-ghost text-sm" onClick={() => setReplying((v) => !v)}>
          {r.reply?.body ? "Edit reply" : "Reply"}
        </button>
        {r.status !== "spam" && (
          <button className="btn-ghost text-sm" onClick={() => onAct(r.id, { status: "spam" })}>Mark spam</button>
        )}
        <button className="btn-ghost text-sm text-red-600 ml-auto" onClick={() => onRemove(r.id)}>Delete</button>
      </div>
    </div>
  );
}
