import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useShop } from "./lib/ShopContext";
import { supabase } from "./lib/supabase";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Reviews from "./pages/Reviews";
import Collect from "./pages/Collect";
import Widgets from "./pages/Widgets";
import Referrals from "./pages/Referrals";
import Upsell from "./pages/Upsell";
import Settings from "./pages/Settings";
import QA from "./pages/QA";
import Import from "./pages/Import";

const NAV = [
  { to: "/", label: "Dashboard", end: true, icon: "📊" },
  { to: "/reviews", label: "Manage Reviews", icon: "⭐" },
  { to: "/qa", label: "Questions & Answers", icon: "❓" },
  { to: "/collect", label: "Collect Reviews", icon: "✉️" },
  { to: "/widgets", label: "Widgets", icon: "🧩" },
  { to: "/referrals", label: "Referrals", icon: "🎁" },
  { to: "/upsell", label: "Upsell", icon: "🛍️" },
  { to: "/settings", label: "Settings", icon: "⚙️" },
];

export default function App() {
  const { shop, loading } = useShop();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading…</div>;
  }
  if (!shop) return <Login />;

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-gray-200 bg-white flex flex-col">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="text-lg font-bold">Revuo</div>
          <div className="text-xs text-gray-400 truncate">{shop.shop_domain}</div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${
                  isActive ? "bg-gray-100 text-ink" : "text-gray-500 hover:bg-gray-50"
                }`
              }
            >
              <span>{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        {!shop.access_token && (
          <div className="m-3 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            Connect your Shopify store in <b>Settings</b> to start collecting reviews.
          </div>
        )}
        <button
          onClick={() => supabase.auth.signOut()}
          className="m-3 text-sm text-gray-500 hover:text-ink text-left px-3"
        >
          Sign out
        </button>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto px-8 py-7">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/reviews" element={<Reviews />} />
            <Route path="/qa" element={<QA />} />
            <Route path="/import" element={<Import />} />
            <Route path="/collect" element={<Collect />} />
            <Route path="/widgets" element={<Widgets />} />
            <Route path="/referrals" element={<Referrals />} />
            <Route path="/upsell" element={<Upsell />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
