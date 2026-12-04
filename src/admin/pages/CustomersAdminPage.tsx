import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Search, Users, X } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAdmin } from '../context/AdminContext';
import { AdminOrder, CustomerRecord } from '../../types/store';
import { formatBDT } from '../../config/business';
import { downloadCsv } from '../utils/csvExport';

export const CustomersAdminPage: React.FC = () => {
  const { notify } = useAdmin();
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [crmMap, setCrmMap] = useState<Record<string, CustomerRecord>>({});
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [tagsDraft, setTagsDraft] = useState<string[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const [oSnap, cSnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(250))),
          getDocs(query(collection(db, 'customers'), limit(250))),
        ]);
        setOrders(oSnap.docs.map((d) => d.data() as AdminOrder));
        const map: Record<string, CustomerRecord> = {};
        cSnap.docs.forEach((d) => {
          map[d.id] = d.data() as CustomerRecord;
        });
        setCrmMap(map);
      } catch {
        notify('Failed to load customers.', 'error');
      }
    }
    void load();
  }, [notify]);

  const customers = useMemo(() => {
    const map = new Map<string, CustomerRecord & { orderList: AdminOrder[] }>();
    for (const o of orders) {
      const id = o.phone.replace(/\D/g, '') || o.orderId;
      const existing = map.get(id);
      const crm = crmMap[id];
      if (!existing) {
        map.set(id, {
          id,
          name: crm?.name || o.customerName,
          phone: o.phone,
          division: o.division,
          district: o.district,
          address: o.address,
          tags: crm?.tags || [],
          notes: crm?.notes || '',
          ordersCount: 1,
          totalSpent: o.status === 'cancelled' ? 0 : Number(o.totalAmount || 0),
          lastOrderAt: o.createdAt,
          orderList: [o],
        });
      } else {
        existing.ordersCount += 1;
        if (o.status !== 'cancelled') existing.totalSpent += Number(o.totalAmount || 0);
        existing.orderList.push(o);
      }
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values()).filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [orders, crmMap, search]);

  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === activeCustomerId) || null,
    [customers, activeCustomerId]
  );

  const openCustomer = (c: CustomerRecord) => {
    setActiveCustomerId(c.id);
    setNotesDraft(c.notes || '');
    setTagsDraft(c.tags || []);
  };

  const handleSaveCustomer = async () => {
    if (!activeCustomer) return;
    try {
      const payload: CustomerRecord = {
        id: activeCustomer.id,
        name: activeCustomer.name,
        phone: activeCustomer.phone,
        division: activeCustomer.division,
        district: activeCustomer.district,
        address: activeCustomer.address,
        tags: tagsDraft,
        notes: notesDraft.slice(0, 1000),
        ordersCount: activeCustomer.ordersCount,
        totalSpent: activeCustomer.totalSpent,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'customers', activeCustomer.id), payload);
      setCrmMap((prev) => ({ ...prev, [activeCustomer.id]: payload }));
      notify('Customer profile updated');
    } catch {
      notify('Could not save customer notes.', 'error');
    }
  };

  const toggleTag = (tag: string) => {
    setTagsDraft((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Customers</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Order frequency, lifetime spend, VIP / Institution tags, and staff notes.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadCsv(
              'elite-convocation-customers.csv',
              ['Name', 'Phone', 'District', 'Orders', 'Total Spent (BDT)', 'Tags'],
              customers.map((c) => [
                c.name,
                c.phone,
                c.district || '',
                c.ordersCount,
                c.totalSpent,
                c.tags.join('; '),
              ])
            )
          }
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, or VIP / Institution tag..."
          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
        />
      </div>

      <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm">
        {customers.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-xs text-slate-500">
            <Users className="w-7 h-7 mx-auto text-[#d4af37]" />
            <div>No customers yet.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[640px]">
              <thead>
                <tr className="border-b border-black/[0.07] dark:border-white/10 text-slate-500">
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Phone</th>
                  <th className="py-3.5 px-4 font-semibold">District</th>
                  <th className="py-3.5 px-4 font-semibold">Orders</th>
                  <th className="py-3.5 px-4 font-semibold">Total spent</th>
                  <th className="py-3.5 px-4 font-semibold">Tags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openCustomer(c)}
                    className="cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3 px-4 font-semibold">{c.name}</td>
                    <td className="py-3 px-4 tabular-nums">{c.phone}</td>
                    <td className="py-3 px-4 text-slate-500">{c.district || '—'}</td>
                    <td className="py-3 px-4 tabular-nums">{c.ordersCount}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold">
                      {formatBDT(c.totalSpent)}
                    </td>
                    <td className="py-3 px-4">{c.tags.join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Detail Drawer */}
      {activeCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setActiveCustomerId(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <div className="relative w-full max-w-lg bg-white dark:bg-[#0b1630] h-full overflow-y-auto p-6 space-y-5 shadow-2xl border-l border-black/10 dark:border-white/15 text-xs">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold">{activeCustomer.name}</h2>
                <div className="text-slate-500 tabular-nums">{activeCustomer.phone}</div>
              </div>
              <button type="button" onClick={() => setActiveCustomerId(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="font-semibold">Tags</div>
              <div className="flex flex-wrap gap-2">
                {['VIP', 'Institution', 'Repeat Renter'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTag(t)}
                    className={`px-3 py-1.5 rounded-xl border font-medium ${
                      tagsDraft.includes(t)
                        ? 'bg-[#d4af37] text-[#0b1630] border-transparent'
                        : 'border-black/15 dark:border-white/15'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-semibold">Customer notes</label>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
              />
              <button
                type="button"
                onClick={() => void handleSaveCustomer()}
                className="px-4 py-2 rounded-xl bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] font-semibold"
              >
                Save customer details
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
              <div className="font-semibold">Order history ({activeCustomer.orderList.length})</div>
              <div className="space-y-2">
                {activeCustomer.orderList.map((ord) => (
                  <div
                    key={ord.orderId}
                    className="p-3 rounded-xl border border-black/[0.07] dark:border-white/10 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono font-semibold">{ord.orderId}</div>
                      <div className="text-slate-500 capitalize">{ord.status}</div>
                    </div>
                    <div className="font-semibold tabular-nums">{formatBDT(ord.totalAmount)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
