import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "./supabase";
import type { Shop, ShopSettings } from "./types";

interface Ctx {
  shop: Shop | null;
  loading: boolean;
  refresh: () => Promise<void>;
  updateSettings: (patch: Partial<ShopSettings>) => Promise<void>;
}

const ShopCtx = createContext<Ctx>(null as any);
export const useShop = () => useContext(ShopCtx);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
     // TEMP: preview mode — remove before git push
    setShop({
      id: "demo",
      shop_domain: "demo-store.myshopify.com",
      access_token: "demo",
      settings: {},
    } as any);
    setLoading(false);
    return;
    // --- original code below ---
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setShop(null);
      setLoading(false);
      return;
    }
    // Resolve the shop this user belongs to (RLS limits to their shops).
    const { data: member } = await supabase
      .from("shop_members")
      .select("shop_id")
      .eq("user_id", u.user.id)
      .maybeSingle();
    if (!member) {
      setShop(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("shops")
      .select("*")
      .eq("id", member.shop_id)
      .single();
    setShop(data as Shop);
    setLoading(false);
  }

  async function updateSettings(patch: Partial<ShopSettings>) {
    if (!shop) return;
    const merged = deepMerge(shop.settings ?? {}, patch);
    const { data } = await supabase
      .from("shops")
      .update({ settings: merged })
      .eq("id", shop.id)
      .select("*")
      .single();
    if (data) setShop(data as Shop);
  }

  useEffect(() => {
    refresh();
    const { data: sub } = supabase.auth.onAuthStateChange(() => refresh());
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <ShopCtx.Provider value={{ shop, loading, refresh, updateSettings }}>
      {children}
    </ShopCtx.Provider>
  );
}

function deepMerge(a: any, b: any): any {
  const out = { ...a };
  for (const k of Object.keys(b)) {
    out[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k])
      ? deepMerge(a[k] ?? {}, b[k])
      : b[k];
  }
  return out;
}
