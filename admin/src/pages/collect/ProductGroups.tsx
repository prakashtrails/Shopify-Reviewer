import { useEffect, useState, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { useShop } from "../../lib/ShopContext";
import { Section, Empty } from "../../components/ui";

interface Group { id: string; name: string }
interface Product { shopify_product_id: number; title: string; handle: string; group_id: string | null }

export default function ProductGroups() {
  const { shop } = useShop();
  const [groups, setGroups] = useState<Group[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [newName, setNewName] = useState("");
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!shop) return;
    const [{ data: g }, { data: p }] = await Promise.all([
      supabase.from("product_groups").select("id, name").eq("shop_id", shop.id).order("name"),
      supabase.from("products").select("shopify_product_id, title, handle, group_id").eq("shop_id", shop.id).order("title"),
    ]);
    setGroups((g ?? []) as Group[]);
    setProducts((p ?? []) as Product[]);
    if (!activeGroup && g?.length) setActiveGroup(g[0].id);
  }, [shop, activeGroup]);
  useEffect(() => { load(); }, [load]);

  async function createGroup() {
    if (!shop || !newName.trim()) return;
    const { data } = await supabase.from("product_groups")
      .insert({ shop_id: shop.id, name: newName.trim() }).select("id").single();
    setNewName("");
    if (data) setActiveGroup(data.id);
    load();
  }
  async function deleteGroup(id: string) {
    if (!confirm("Delete this group? Products will be ungrouped.")) return;
    await supabase.from("product_groups").delete().eq("id", id);
    if (activeGroup === id) setActiveGroup(null);
    load();
  }
  async function assign(productId: number, groupId: string | null) {
    await supabase.from("products").update({ group_id: groupId }).eq("shop_id", shop!.id).eq("shopify_product_id", productId);
    load();
  }

  const filtered = products.filter((p) => p.title?.toLowerCase().includes(search.toLowerCase()));

  return (
    <Section
      title="Product groups"
      desc="Pool reviews across grouped products or variants — a review on one product shows on every product in its group."
    >
      {products.length === 0 && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 mb-4">
          No products synced yet. Go to <b>Settings → Sync products</b> first.
        </div>
      )}

      <div className="flex gap-2 mb-5">
        <input className="input" placeholder="New group name (e.g. Cotton Pants)" value={newName}
          onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createGroup()} />
        <button className="btn-primary shrink-0" onClick={createGroup}>Create group</button>
      </div>

      {groups.length === 0 ? (
        <Empty>No groups yet. Create one above, then assign products to it.</Empty>
      ) : (
        <div className="grid sm:grid-cols-[200px_1fr] gap-5">
          <div className="space-y-1">
            {groups.map((g) => {
              const count = products.filter((p) => p.group_id === g.id).length;
              return (
                <div key={g.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm ${
                    activeGroup === g.id ? "bg-gray-100 font-medium" : "hover:bg-gray-50"}`}
                  onClick={() => setActiveGroup(g.id)}>
                  <span>{g.name} <span className="text-gray-400">({count})</span></span>
                  <button className="text-red-500 text-xs" onClick={(e) => { e.stopPropagation(); deleteGroup(g.id); }}>✕</button>
                </div>
              );
            })}
          </div>

          <div>
            <input className="input mb-3" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="space-y-1 max-h-[420px] overflow-auto">
              {filtered.map((p) => {
                const inActive = p.group_id === activeGroup;
                const inOther = p.group_id && p.group_id !== activeGroup;
                return (
                  <label key={p.shopify_product_id}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 text-sm cursor-pointer">
                    <input type="checkbox" checked={inActive} disabled={!activeGroup || !!inOther}
                      onChange={(e) => assign(p.shopify_product_id, e.target.checked ? activeGroup : null)} />
                    <span className="flex-1 truncate">{p.title}</span>
                    {inOther && <span className="text-xs text-gray-400">in {groups.find((g) => g.id === p.group_id)?.name}</span>}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}
