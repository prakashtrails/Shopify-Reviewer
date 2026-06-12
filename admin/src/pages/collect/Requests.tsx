import { useEffect, useState, useCallback } from "react";
import { supabase, adminApi } from "../../lib/supabase";
import { useShop } from "../../lib/ShopContext";
import { StatusPill, Empty } from "../../components/ui";
import type { ReviewRequest } from "../../lib/types";

export default function Requests() {
  const { shop } = useShop();
  const [rows, setRows] = useState<ReviewRequest[]>([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!shop) return;
    let q = supabase.from("review_requests").select("*")
      .eq("shop_id", shop.id).order("created_at", { ascending: false }).limit(100);
    if (filter !== "all") q = q.eq("status", filter);
    if (search.trim()) q = q.ilike("customer_email", `%${search}%`);
    const { data } = await q;
    setRows((data ?? []) as ReviewRequest[]);
  }, [shop, filter, search]);

  useEffect(() => { load(); }, [load]);

  async function sendNow(id: string) {
    setBusy(id);
    try {
      await adminApi("send-request-now", { request_id: id });
      await load();
    } catch (e: any) { setMsg(e.message); }
    setBusy(null);
  }
  async function cancel(id: string) {
    await supabase.from("review_requests").update({ status: "cancelled" }).eq("id", id);
    load();
  }
  async function collectPast() {
    setBusy("past");
    try {
      const r = await adminApi("collect-past-orders", { days: 60 });
      setMsg(`Queued ${r.created} request(s) from the last 60 days.`);
      await load();
    } catch (e: any) { setMsg(e.message); }
    setBusy(null);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="flex gap-2 flex-1">
          <input className="input max-w-xs" placeholder="Search by email…"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="scheduled">Scheduled</option>
            <option value="sent">Sent</option>
            <option value="opened">Opened</option>
            <option value="reviewed">Reviewed</option>
            <option value="cancelled">Cancelled</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <button className="btn-ghost" disabled={busy === "past"} onClick={collectPast}>
          {busy === "past" ? "Collecting…" : "Collect from past orders"}
        </button>
      </div>

      {msg && <div className="mb-4 rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">{msg}</div>}

      {rows.length === 0 ? (
        <Empty>No review requests yet. They appear here as orders come in.</Empty>
      ) : (
        <div className="card divide-y divide-gray-100">
          {rows.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {r.customer_name} <span className="text-gray-400 font-normal">· {r.customer_email}</span>
                </div>
                <div className="text-sm text-gray-500 truncate">
                  {r.order_name ? `${r.order_name} · ` : ""}
                  {(r.line_items ?? []).map((l) => l.title).slice(0, 2).join(", ")}
                  {(r.line_items?.length ?? 0) > 2 ? ` +${r.line_items.length - 2}` : ""}
                </div>
                <div className="text-xs text-gray-400 mt-0.5">
                  {r.status === "scheduled"
                    ? `Scheduled ${new Date(r.scheduled_at).toLocaleDateString()}`
                    : r.sent_at ? `Sent ${new Date(r.sent_at).toLocaleDateString()}` : ""}
                  {r.reminders_sent > 0 && ` · ${r.reminders_sent} reminder(s)`}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusPill status={r.status} />
                {["scheduled", "sent", "opened", "failed"].includes(r.status) && (
                  <button className="btn-ghost text-sm" disabled={busy === r.id} onClick={() => sendNow(r.id)}>
                    {busy === r.id ? "Sending…" : "Send now"}
                  </button>
                )}
                {r.status === "scheduled" && (
                  <button className="btn-ghost text-sm text-gray-500" onClick={() => cancel(r.id)}>Cancel</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
