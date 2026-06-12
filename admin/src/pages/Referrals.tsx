import { useEffect, useState, useCallback } from "react";
import { supabase, adminApi } from "../lib/supabase";
import { useShop } from "../lib/ShopContext";
import { Section, Field, Empty } from "../components/ui";
import type { Referral } from "../lib/types";

export default function Referrals() {
  const { shop } = useShop();
  const [rows, setRows] = useState<Referral[]>([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ advocate_name: "", advocate_email: "", friend_discount: 10, advocate_reward: 10 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (!shop) return;
    const { data } = await supabase.from("referrals").select("*")
      .eq("shop_id", shop.id).order("created_at", { ascending: false });
    setRows((data ?? []) as Referral[]);
  }, [shop]);
  useEffect(() => { load(); }, [load]);

  async function create() {
    setBusy(true); setErr("");
    try {
      await adminApi("create-referral", form);
      setAdding(false);
      setForm({ advocate_name: "", advocate_email: "", friend_discount: 10, advocate_reward: 10 });
      await load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  const totals = rows.reduce((a, r) => ({
    visits: a.visits + r.store_visits, orders: a.orders + r.orders, revenue: a.revenue + Number(r.revenue),
  }), { visits: 0, orders: 0, revenue: 0 });

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold">Referrals</h1>
        <button className="btn-primary" onClick={() => setAdding(true)}>+ New referral</button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <Stat label="Advocates" value={rows.length} />
        <Stat label="Store visits" value={totals.visits} />
        <Stat label="Referral revenue" value={`${shop?.currency ?? "$"} ${totals.revenue.toLocaleString()}`} />
      </div>

      {adding && (
        <Section title="Create a referral advocate" desc="Generates a shareable discount code for a friend.">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Advocate name"><input className="input" value={form.advocate_name}
              onChange={(e) => setForm({ ...form, advocate_name: e.target.value })} /></Field>
            <Field label="Advocate email"><input className="input" value={form.advocate_email}
              onChange={(e) => setForm({ ...form, advocate_email: e.target.value })} /></Field>
            <Field label="Friend discount (%)"><input type="number" className="input" value={form.friend_discount}
              onChange={(e) => setForm({ ...form, friend_discount: Number(e.target.value) })} /></Field>
            <Field label="Advocate reward (%)"><input type="number" className="input" value={form.advocate_reward}
              onChange={(e) => setForm({ ...form, advocate_reward: Number(e.target.value) })} /></Field>
          </div>
          {err && <p className="text-sm text-red-600 mb-2">{err}</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy || !form.advocate_email} onClick={create}>
              {busy ? "Creating…" : "Create"}
            </button>
            <button className="btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </Section>
      )}

      {rows.length === 0 ? (
        <Empty>No referrals yet. Create one to give an advocate a shareable code.</Empty>
      ) : (
        <div className="card divide-y divide-gray-100">
          {rows.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="font-medium">{r.advocate_name || r.advocate_email}</div>
                <div className="text-sm text-gray-500">{r.advocate_email}</div>
              </div>
              <div className="flex items-center gap-6 text-sm">
                <code className="bg-gray-100 rounded px-2 py-1 font-mono">{r.referral_code}</code>
                <span className="text-gray-500">{r.store_visits} visits</span>
                <span className="text-gray-500">{r.orders} orders</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="text-sm text-gray-500">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}
