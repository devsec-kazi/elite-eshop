import React, { useEffect, useMemo, useState } from 'react';
import { Boxes, History, Save } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { AdminOrder, InventoryLog, Product } from '../../types/store';

export const InventoryAdminPage: React.FC = () => {
  const { reloadCatalog } = useStore();
  const { adminUser, notify, recordAudit } = useAdmin();

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [tab, setTab] = useState<'stock' | 'history'>('stock');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [editDrafts, setEditDrafts] = useState<Record<string, { stock: number; reason: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [pSnap, oSnap, lSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), orderBy('nameEn', 'asc'), limit(200))),
        getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150))),
        getDocs(query(collection(db, 'inventoryLogs'), orderBy('createdAt', 'desc'), limit(50))),
      ]);
      setProducts(pSnap.docs.map((d) => d.data() as Product));
      setOrders(oSnap.docs.map((d) => d.data() as AdminOrder));
      setLogs(lSnap.docs.map((d) => d.data() as InventoryLog));
    } catch {
      notify('Could not load inventory records.', 'error');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const reservedByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (!o.hasRental || o.status === 'returned' || o.status === 'cancelled') continue;
      for (const line of o.items) {
        if (line.mode === 'rent') {
          map.set(line.productId, (map.get(line.productId) || 0) + line.quantity);
        }
      }
    }
    return map;
  }, [orders]);

  const rows = useMemo(() => {
    return products
      .map((p) => {
        const reserved = reservedByProduct.get(p.id) || 0;
        const available = Math.max(0, p.stock - reserved);
        return { product: p, reserved, available };
      })
      .filter(({ product, available }) => {
        if (filter === 'low') return available <= (product.lowStockThreshold ?? 5) && available > 0;
        if (filter === 'out') return available <= 0;
        return true;
      });
  }, [products, reservedByProduct, filter]);

  const handleSaveStock = async (p: Product) => {
    const draft = editDrafts[p.id];
    if (!draft) return;
    const newStock = Math.max(0, Number(draft.stock) || 0);
    const delta = newStock - p.stock;
    if (delta === 0) return;

    setSavingId(p.id);
    try {
      const logId = `INV-${Date.now()}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'products', p.id), {
        ...p,
        stock: newStock,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'inventoryLogs', logId), {
        id: logId,
        productId: p.id,
        productName: p.nameEn,
        delta,
        previousStock: p.stock,
        newStock,
        reason: (draft.reason || 'Manual stock adjustment').slice(0, 200),
        actorEmail: adminUser?.email || 'admin',
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      await Promise.all([loadData(), reloadCatalog()]);
      recordAudit('adjust_stock', 'product', p.id, `Stock ${p.stock} -> ${newStock}`);
      notify(`Updated stock for ${p.nameEn}`);
    } catch {
      notify('Could not update stock.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Inventory</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track total stock, actively rented units, available stock, and manual adjustments.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs">
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium ${
              tab === 'stock' ? 'bg-[#0b1630] text-white' : ''
            }`}
          >
            <Boxes className="w-3.5 h-3.5" /> Stock table
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium ${
              tab === 'history' ? 'bg-[#0b1630] text-white' : ''
            }`}
          >
            <History className="w-3.5 h-3.5" /> Adjustment history
          </button>
        </div>
      </div>

      {tab === 'stock' ? (
        <>
          <div className="flex gap-2 text-xs">
            {(['all', 'low', 'out'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3.5 py-2 rounded-xl capitalize font-medium border ${
                  filter === f
                    ? 'bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] border-transparent'
                    : 'bg-white dark:bg-white/5 border-black/10 dark:border-white/10'
                }`}
              >
                {f === 'low' ? 'Low stock' : f === 'out' ? 'Out of stock' : 'All items'}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-black/[0.07] dark:border-white/10 text-slate-500">
                  <th className="py-3.5 px-4 font-semibold">Product</th>
                  <th className="py-3.5 px-4 font-semibold">In stock</th>
                  <th className="py-3.5 px-4 font-semibold">Rented out</th>
                  <th className="py-3.5 px-4 font-semibold">Available</th>
                  <th className="py-3.5 px-4 font-semibold">Quick adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                {rows.map(({ product, reserved, available }) => {
                  const draft = editDrafts[product.id] ?? {
                    stock: product.stock,
                    reason: 'Restock',
                  };
                  return (
                    <tr key={product.id}>
                      <td className="py-3 px-4 font-medium">{product.nameEn}</td>
                      <td className="py-3 px-4 tabular-nums">{product.stock}</td>
                      <td className="py-3 px-4 tabular-nums text-amber-600">{reserved}</td>
                      <td
                        className={`py-3 px-4 tabular-nums font-semibold ${
                          available <= 0
                            ? 'text-rose-600'
                            : available <= (product.lowStockThreshold ?? 5)
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {available}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={draft.stock}
                            onChange={(e) =>
                              setEditDrafts((prev) => ({
                                ...prev,
                                [product.id]: {
                                  stock: Number(e.target.value),
                                  reason: draft.reason,
                                },
                              }))
                            }
                            className="w-20 px-2.5 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/5 border border-black/10 tabular-nums"
                          />
                          <input
                            type="text"
                            value={draft.reason}
                            onChange={(e) =>
                              setEditDrafts((prev) => ({
                                ...prev,
                                [product.id]: {
                                  stock: draft.stock,
                                  reason: e.target.value,
                                },
                              }))
                            }
                            placeholder="Reason"
                            className="w-32 px-2.5 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                          />
                          <button
                            type="button"
                            disabled={savingId === product.id}
                            onClick={() => void handleSaveStock(product)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] font-semibold"
                          >
                            <Save className="w-3.5 h-3.5" /> Save
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No stock adjustments logged yet.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.05] dark:divide-white/10 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold">{l.productName}</div>
                    <div className="text-slate-500">
                      {l.reason} · by {l.actorEmail}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className={l.delta >= 0 ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                      {l.delta >= 0 ? `+${l.delta}` : l.delta}
                    </div>
                    <div className="text-slate-500">
                      {l.previousStock} -&gt; {l.newStock}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
