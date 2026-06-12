import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { supabase } from "../lib/supabase";
import { useShop } from "../lib/ShopContext";
import { Stars } from "../components/Stars";

interface Stats {
  emailsSent: number;
  reviewsCollected: number;
  mediaReviews: number;
  avgRating: number;
  totalReviews: number;
  pending: number;
  referralAdvocates: number;
  referralOrders: number;
  referralRevenue: number;
}

export default function Dashboard() {
  const { shop } = useShop();
  const [stats, setStats] = useState<Stats | null>(null);
  const [series, setSeries] = useState<{ date: string; reviews: number }[]>([]);

  useEffect(() => {
    if (!shop) return;
    (async () => {
      const since = new Date(Date.now() - 30 * 86400_000).toISOString();

      const [{ data: events }, { count: total }, { data: ratings }, { count: pending },
        { data: referrals }] = await Promise.all([
        supabase.from("analytics_events").select("type, value, created_at")
          .eq("shop_id", shop.id).gte("created_at", since),
        supabase.from("reviews").select("id", { count: "exact", head: true })
          .eq("shop_id", shop.id),
        supabase.from("reviews").select("rating, media, created_at")
          .eq("shop_id", shop.id).eq("status", "published"),
        supabase.from("reviews").select("id", { count: "exact", head: true })
          .eq("shop_id", shop.id).eq("status", "pending"),
        supabase.from("referrals").select("orders, revenue").eq("shop_id", shop.id),
      ]);

      const ev = events ?? [];
      const sum = (t: string) => ev.filter((e) => e.type === t).reduce((a, e) => a + Number(e.value), 0);
      const rs = ratings ?? [];
      const avg = rs.length ? rs.reduce((a, r) => a + r.rating, 0) / rs.length : 0;
      const refs = referrals ?? [];

      setStats({
        emailsSent: sum("email_sent"),
        reviewsCollected: sum("review_collected"),
        mediaReviews: rs.filter((r) => (r.media?.length ?? 0) > 0).length,
        avgRating: Math.round(avg * 10) / 10,
        totalReviews: total ?? 0,
        pending: pending ?? 0,
        referralAdvocates: refs.length,
        referralOrders: refs.reduce((a, r) => a + (r.orders ?? 0), 0),
        referralRevenue: refs.reduce((a, r) => a + Number(r.revenue ?? 0), 0),
      });

      // 30-day reviews-per-day series
      const byDay = new Map<string, number>();
      for (let i = 29; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
        byDay.set(d, 0);
      }
      rs.forEach((r) => {
        const d = r.created_at.slice(0, 10);
        if (byDay.has(d)) byDay.set(d, (byDay.get(d) ?? 0) + 1);
      });
      setSeries([...byDay].map(([date, reviews]) => ({ date: date.slice(5), reviews })));
    })();
  }, [shop]);

  if (!stats) return <div className="text-gray-400">Loading…</div>;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Performance Overview</h1>
      <p className="text-gray-500 mb-6">Last 30 days</p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Review emails sent" value={stats.emailsSent.toLocaleString()} />
        <Stat label="Reviews collected" value={stats.reviewsCollected.toLocaleString()} />
        <Stat label="Photo / video reviews" value={stats.mediaReviews.toLocaleString()} />
        <Stat
          label="Average rating"
          value={
            <span className="flex items-center gap-2">
              {stats.avgRating.toFixed(1)} <Stars value={stats.avgRating} />
            </span>
          }
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card p-6 lg:col-span-2">
          <h3 className="font-semibold mb-4">⭐ Reviews collected</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <defs>
                  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#16a34a" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#16a34a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={4} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={24} />
                <Tooltip />
                <Area type="monotone" dataKey="reviews" stroke="#16a34a" fill="url(#g)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-semibold mb-4">🎁 Referrals</h3>
          <div className="space-y-4">
            <Mini label="Advocates" value={stats.referralAdvocates} />
            <Mini label="Orders from referrals" value={stats.referralOrders} />
            <Mini
              label="Referral revenue"
              value={`${shop?.currency ?? "$"} ${stats.referralRevenue.toLocaleString()}`}
            />
          </div>
        </div>
      </div>

      {stats.pending > 0 && (
        <div className="card p-4 mt-6 flex items-center justify-between bg-amber-50 border-amber-200">
          <span className="text-sm text-amber-800">
            You have <b>{stats.pending}</b> review{stats.pending === 1 ? "" : "s"} awaiting moderation.
          </span>
          <a href="/reviews" className="btn-ghost text-sm">Review now</a>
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
function Mini({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
