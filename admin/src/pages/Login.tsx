import { useState } from "react";
import { supabase } from "../lib/supabase";

// Email + password auth. On first sign-up we create a shop and membership so a
// single merchant can get going immediately; the shop is then connected to
// Shopify on the Settings page.
export default function Login() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shopDomain, setShopDomain] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (mode === "signup") {
        // Remember the intended domain so we can finish setup after email
        // confirmation (when the session only arrives on first sign-in).
        localStorage.setItem("revuo_pending_domain", shopDomain.trim());
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) await ensureShop(email);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await ensureShop(email);
      }
    } catch (e: any) {
      setErr(e.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  // Create the shop + owner membership exactly once for this user (idempotent:
  // skips if they already belong to a shop). Uses a SECURITY DEFINER RPC.
  async function ensureShop(userEmail: string) {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return; // email confirmation pending — no session yet
    const { data: existing } = await supabase
      .from("shop_members")
      .select("shop_id")
      .eq("user_id", u.user.id)
      .maybeSingle();
    if (existing) return;
    const pending = localStorage.getItem("revuo_pending_domain") || "";
    const domain = (shopDomain.trim() || pending || `${userEmail.split("@")[0]}.myshopify.com`).trim();
    const { error } = await supabase.rpc("create_shop_for_current_user", {
      p_domain: domain,
      p_email: userEmail,
    });
    if (error && !/duplicate|unique/i.test(error.message)) throw error;
    localStorage.removeItem("revuo_pending_domain");
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="card p-8 w-full max-w-sm">
        <div className="text-2xl font-bold mb-1">Revuo</div>
        <p className="text-sm text-gray-500 mb-6">
          {mode === "signin" ? "Sign in to your dashboard" : "Create your account"}
        </p>

        {mode === "signup" && (
          <div className="mb-4">
            <label className="label">Shopify store domain</label>
            <input
              className="input"
              placeholder="yourstore.myshopify.com"
              value={shopDomain}
              onChange={(e) => setShopDomain(e.target.value)}
            />
          </div>
        )}
        <div className="mb-4">
          <label className="label">Email</label>
          <input
            className="input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="mb-4">
          <label className="label">Password</label>
          <input
            className="input"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {err && <p className="text-sm text-red-600 mb-3">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
        <button
          type="button"
          className="text-sm text-gray-500 mt-4 w-full text-center"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin"
            ? "Need an account? Sign up"
            : "Already have an account? Sign in"}
        </button>
      </form>
    </div>
  );
}
