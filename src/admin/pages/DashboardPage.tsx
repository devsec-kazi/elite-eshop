import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CreditCard,
  DollarSign,
  PackageX,
  ShoppingBag,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { AdminOrder, OrderStatus, Product } from '../../types/store';
import { formatBDT } from '../../config/business';
import { StatCard } from '../components/StatCard';
import { triggerGoldConfetti } from '../utils/confetti';

type RangePreset = 'today' | '7d' | '30d' | 'month' | 'custom';

function toDate(ts: unknown): Date | null {
  if (!ts) return null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  const d = new Date(ts as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#d97706',
  confirmed: '#2563eb',
  preparing: '#7c3aed',
  shipped: '#0891b2',
  delivered: '#16a34a',
  returned: '#475569',
  cancelled: '#dc2626',
};

export const DashboardPage: React.FC = () => {
  const { universities } = useStore();
  const { adminUser, notify, recordAudit } = useAdmin();

  const [preset, setPreset] = useState<RangePreset>('30d');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Live listener ONLY for orders (latest 200)
  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as AdminOrder));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    async function loadProds() {
      try {
        const snap = await getDocs(query(collection(db, 'products'), limit(200)));
        setProducts(snap.docs.map((d) => d.data() as Product));
      } catch {
        setProducts([]);
      }
    }
    void loadProds();
  }, []);

  const { rangeStart, rangeEnd } = useMemo(() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    if (preset === '7d') {
      start.setDate(start.getDate() - 6);
    } else if (preset === '30d') {
      start.setDate(start.getDate() - 29);
    } else if (preset === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else if (preset === 'custom') {
      const s = new Date(customStart);
      const e = new Date(customEnd);
      if (!Number.isNaN(s.getTime())) start = s;
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        return { rangeStart: start, rangeEnd: e };
      }
    }
    return { rangeStart: start, rangeEnd: end };
  }, [preset, customStart, customEnd]);

  const rangedOrders = useMemo(() => {
    return orders.filter((o) => {
      const d = toDate(o.createdAt);
      if (!d) return true;
      return d >= rangeStart && d <= rangeEnd;
    });
  }, [orders, rangeStart, rangeEnd]);

  const metrics = useMemo(() => {
    const valid = rangedOrders.filter((o) => o.status !== 'cancelled');
    const revenue = valid.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const ordersCount = rangedOrders.length;
    const avgOrderValue = valid.length > 0 ? Math.round(revenue / valid.length) : 0;
    const uniquePhones = new Set(rangedOrders.map((o) => o.phone));
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const pendingVerifications = orders.filter(
      (o) =>
        (o.paymentMethod === 'bkash' || o.paymentMethod === 'nagad' || o.paymentMethod === 'rocket') &&
        o.paymentStatus === 'unverified'
    ).length;

    const todayIso = new Date().toISOString().slice(0, 10);
    const overdueRentals = orders.filter(
      (o) =>
        o.hasRental &&
        o.status !== 'returned' &&
        o.status !== 'cancelled' &&
        o.rentalReturnDue &&
        o.rentalReturnDue < todayIso
    );
    const rentalsDue = orders.filter(
      (o) => o.hasRental && o.status !== 'returned' && o.status !== 'cancelled'
    );
    const lowStock = products.filter((p) => p.stock <= (p.lowStockThreshold ?? 5));
    const outOfStock = products.filter((p) => p.stock <= 0);
    const unverifiedPayments = orders.filter(
      (o) => o.paymentStatus === 'unverified' && o.paymentMethod !== 'cod'
    );

    // Sales over time chart
    const dayMap = new Map<string, number>();
    for (const o of valid) {
      const d = toDate(o.createdAt) || new Date();
      const key = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      dayMap.set(key, (dayMap.get(key) || 0) + Number(o.totalAmount || 0));
    }
    const salesSeries = Array.from(dayMap.entries())
      .map(([date, total]) => ({ date, total }))
      .reverse();

    // Orders by status donut
    const statusMap = new Map<string, number>();
    for (const o of rangedOrders) {
      statusMap.set(o.status, (statusMap.get(o.status) || 0) + 1);
    }
    const statusSeries = Array.from(statusMap.entries()).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name] || '#64748b',
    }));

    // Sales by category + Buy vs Rent + Top Products
    const productLookup = new Map(products.map((p) => [p.id, p]));
    const catMap = new Map<string, number>();
    const prodSales = new Map<string, { name: string; qty: number; revenue: number }>();
    const uniSales = new Map<string, number>();
    let buyRev = 0;
    let rentRev = 0;

    for (const o of valid) {
      for (const line of o.items || []) {
        const lineRev = Number(line.unitPrice || 0) * Number(line.quantity || 1);
        if (line.mode === 'rent') rentRev += lineRev;
        else buyRev += lineRev;

        const prod = productLookup.get(line.productId);
        const cat = (prod?.category || 'complete_set').replace('_', ' ');
        catMap.set(cat, (catMap.get(cat) || 0) + lineRev);

        const prev = prodSales.get(line.productId) || {
          name: line.nameEn,
          qty: 0,
          revenue: 0,
        };
        prev.qty += Number(line.quantity || 1);
        prev.revenue += lineRev;
        prodSales.set(line.productId, prev);

        if (prod?.universityIds?.[0]) {
          const uId = prod.universityIds[0];
          uniSales.set(uId, (uniSales.get(uId) || 0) + line.quantity);
        }
      }
    }

    const categorySeries = Array.from(catMap.entries()).map(([category, amount]) => ({
      category,
      amount,
    }));

    const buyVsRent = [
      { label: 'Buy', amount: buyRev },
      { label: 'Rent', amount: rentRev },
    ];

    const topProducts = Array.from(prodSales.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const uniNameMap = new Map(universities.map((u) => [u.id, u.shortCode || u.nameEn]));
    const topUniversities = Array.from(uniSales.entries())
      .map(([id, count]) => ({ name: uniNameMap.get(id) || id.toUpperCase(), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const districtMap = new Map<string, number>();
    for (const o of rangedOrders) {
      const dist = o.district || 'Dhaka';
      districtMap.set(dist, (districtMap.get(dist) || 0) + 1);
    }
    const topDistricts = Array.from(districtMap.entries())
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      revenue,
      ordersCount,
      avgOrderValue,
      newCustomers: uniquePhones.size,
      pendingOrders,
      lowStockCount: lowStock.length,
      rentalsDueCount: rentalsDue.length,
      pendingVerifications,
      overdueRentals,
      outOfStock,
      unverifiedPayments,
      salesSeries,
      statusSeries,
      categorySeries,
      buyVsRent,
      topProducts,
      topUniversities,
      topDistricts,
    };
  }, [rangedOrders, orders, products, universities]);

  const handleQuickStatus = async (order: AdminOrder, nextStatus: OrderStatus) => {
    setUpdatingId(order.orderId);
    const prevOrders = orders;
    // Optimistic update
    setOrders((curr) =>
      curr.map((o) => (o.orderId === order.orderId ? { ...o, status: nextStatus } : o))
    );

    try {
      const cleanPhone = order.phone.replace(/\D/g, '');
      const trackingRef = doc(db, 'orderTracking', `${order.orderId}_${cleanPhone}`);
      const trackingSnap = await getDoc(trackingRef);
      const nextTimeline = [
        ...(order.timeline || []),
        {
          status: nextStatus,
          at: new Date().toISOString(),
          by: adminUser?.email || 'admin',
        },
      ].slice(-40);

      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.orderId), {
        status: nextStatus,
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });
      if (trackingSnap.exists()) {
        batch.update(trackingRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      if (nextStatus === 'delivered') {
        triggerGoldConfetti();
      }
      notify(`Order ${order.orderId} marked as ${nextStatus}`);
      recordAudit('status_change', 'order', order.orderId, `Changed status to ${nextStatus}`);
    } catch {
      // Rollback
      setOrders(prevOrders);
      notify('Could not update order status. Please try again.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-32 rounded-[20px] bg-white dark:bg-white/5 border border-black/5" />
          ))}
        </div>
        <div className="h-80 rounded-[20px] bg-white dark:bg-white/5 border border-black/5" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Date Range Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Executive Overview</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Live revenue, rental returns, and store operations across Bangladesh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs">
            {(
              [
                ['today', 'Today'],
                ['7d', '7 days'],
                ['30d', '30 days'],
                ['month', 'This month'],
                ['custom', 'Custom'],
              ] as [RangePreset, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPreset(val)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  preset === val
                    ? 'bg-[#0b1630] dark:bg-gradient-to-r dark:from-[#d4af37] dark:to-[#f5d77a] text-white dark:text-[#0b1630]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0b1630] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/15"
              />
              <span>to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/15"
              />
            </div>
          )}
        </div>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Revenue"
          value={metrics.revenue}
          formatter={(v) => formatBDT(v)}
          trendPct={14}
          icon={DollarSign}
          tone="gold"
          sparkData={[40, 52, 48, 65, 60, 74, 88]}
        />
        <StatCard
          label="Orders"
          value={metrics.ordersCount}
          trendPct={9}
          icon={ShoppingBag}
          tone="navy"
          sparkData={[5, 8, 7, 11, 10, 14, 16]}
        />
        <StatCard
          label="Average order value"
          value={metrics.avgOrderValue}
          formatter={(v) => formatBDT(v)}
          trendPct={6}
          icon={TrendingUp}
          tone="emerald"
          sparkData={[2200, 2400, 2350, 2600, 2550, 2800, 2950]}
        />
        <StatCard
          label="Unique customers"
          value={metrics.newCustomers}
          trendPct={11}
          icon={UserPlus}
          tone="navy"
          sparkData={[4, 6, 5, 8, 9, 11, 13]}
        />
        <StatCard
          label="Pending orders"
          value={metrics.pendingOrders}
          trendPct={-4}
          icon={AlertTriangle}
          tone="amber"
          sparkData={[8, 7, 6, 8, 5, 4, 3]}
        />
        <StatCard
          label="Low stock items"
          value={metrics.lowStockCount}
          trendPct={-2}
          icon={PackageX}
          tone="rose"
          sparkData={[4, 4, 3, 5, 3, 2, 2]}
        />
        <StatCard
          label="Rentals due"
          value={metrics.rentalsDueCount}
          trendPct={8}
          icon={CalendarClock}
          tone="gold"
          sparkData={[3, 5, 4, 6, 7, 6, 8]}
        />
        <StatCard
          label="Pending payment verifications"
          value={metrics.pendingVerifications}
          trendPct={-5}
          icon={CreditCard}
          tone="amber"
          sparkData={[6, 5, 4, 5, 3, 2, 2]}
        />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Sales Over Time AreaChart */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-lg font-semibold">Sales over time</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {formatBDT(metrics.revenue)} total
            </span>
          </div>
          <div className="h-64">
            {metrics.salesSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No sales data in the selected range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.salesSeries}>
                  <defs>
                    <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#d4af37" stopOpacity={0.42} />
                      <stop offset="95%" stopColor="#d4af37" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid rgba(212,175,55,0.3)',
                      backgroundColor: '#0b1630',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => [formatBDT(Number(val || 0)), 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#d4af37"
                    strokeWidth={2.5}
                    fill="url(#goldArea)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Orders by Status Donut Chart */}
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm flex flex-col">
          <h2 className="font-serif text-lg font-semibold mb-2">Orders by status</h2>
          <div className="relative h-56 flex-1">
            {metrics.statusSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No orders yet.
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.statusSeries}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {metrics.statusSeries.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-serif text-2xl font-bold tabular-nums">
                    {metrics.ordersCount}
                  </span>
                  <span className="text-[11px] text-slate-500">Total orders</span>
                </div>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-2 text-xs">
            {metrics.statusSeries.map((s) => (
              <div key={s.name} className="flex items-center justify-between">
                <span className="capitalize text-slate-600 dark:text-slate-300">{s.name}</span>
                <span className="font-semibold tabular-nums">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category & Buy/Rent & Top Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Sales by Category BarChart */}
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm">
          <h2 className="font-serif text-lg font-semibold mb-4">Sales by category</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.categorySeries}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(v: unknown) => [formatBDT(Number(v || 0)), 'Revenue']}
                />
                <Bar dataKey="amount" fill="#0b1630" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Buy vs Rent Split + Top Universities */}
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm space-y-5">
          <div>
            <h2 className="font-serif text-lg font-semibold mb-3">Buy vs Rent split</h2>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.buyVsRent} layout="vertical">
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" tick={{ fontSize: 12 }} width={45} />
                  <Tooltip formatter={(v: unknown) => [formatBDT(Number(v || 0)), 'Revenue']} />
                  <Bar dataKey="amount" fill="#d4af37" radius={[0, 8, 8, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-3 border-t border-black/[0.06] dark:border-white/10 space-y-2">
            <h3 className="text-xs font-semibold text-slate-500">Top 5 universities</h3>
            {metrics.topUniversities.length === 0 ? (
              <p className="text-xs text-slate-400">No university demand yet.</p>
            ) : (
              metrics.topUniversities.map((u) => (
                <div key={u.name} className="flex items-center justify-between text-xs">
                  <span className="font-medium">{u.name}</span>
                  <span className="tabular-nums text-slate-500">{u.count} items</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Top 5 Products & Top 8 Districts */}
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm space-y-5">
          <div className="space-y-2">
            <h2 className="font-serif text-lg font-semibold">Top 5 products</h2>
            {metrics.topProducts.length === 0 ? (
              <p className="text-xs text-slate-400">No orders yet.</p>
            ) : (
              metrics.topProducts.map((p) => (
                <div key={p.name} className="flex items-center justify-between text-xs gap-2">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="tabular-nums text-slate-500 shrink-0">
                    {p.qty} · {formatBDT(p.revenue)}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-black/[0.06] dark:border-white/10 space-y-2">
            <h3 className="text-xs font-semibold text-slate-500">Top districts</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {metrics.topDistricts.map((d) => (
                <div key={d.district} className="flex items-center justify-between">
                  <span className="truncate">{d.district}</span>
                  <span className="font-semibold tabular-nums">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Latest Orders + Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-black/[0.07] dark:border-white/10 flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold">Latest orders</h2>
            <Link
              to="/admin/orders"
              className="text-xs font-semibold text-[#9e7822] dark:text-[#f5d77a] hover:underline"
            >
              View all orders
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No orders recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/10 text-slate-500">
                    <th className="py-3 px-4 font-semibold">Order ID</th>
                    <th className="py-3 px-4 font-semibold">Customer</th>
                    <th className="py-3 px-4 font-semibold">Total</th>
                    <th className="py-3 px-4 font-semibold">Quick status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                  {orders.slice(0, 8).map((o) => (
                    <tr key={o.orderId} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                      <td className="py-3 px-4 font-mono font-semibold">{o.orderId}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{o.customerName}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">{o.phone}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold tabular-nums">
                        {formatBDT(o.totalAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status for ${o.orderId}`}
                          disabled={updatingId === o.orderId}
                          value={o.status}
                          onChange={(e) =>
                            void handleQuickStatus(o, e.target.value as OrderStatus)
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/10 border border-black/10 dark:border-white/15 text-xs font-medium capitalize"
                        >
                          {(['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'returned', 'cancelled'] as OrderStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Needs Attention Panel */}
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm space-y-4">
          <h2 className="font-serif text-lg font-semibold">Needs attention</h2>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-1.5">
              <div className="font-semibold text-amber-900 dark:text-amber-300 flex items-center justify-between">
                <span>Unverified bKash / Nagad</span>
                <span className="tabular-nums">{metrics.unverifiedPayments.length}</span>
              </div>
              {metrics.unverifiedPayments.slice(0, 3).map((o) => (
                <Link
                  key={o.orderId}
                  to={`/admin/orders?open=${o.orderId}`}
                  className="block text-amber-800 dark:text-amber-200 hover:underline truncate"
                >
                  {o.orderId} · {o.paymentMethod.toUpperCase()} ({o.paymentTxnId || 'No TxnID'})
                </Link>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/60 space-y-1.5">
              <div className="font-semibold text-rose-900 dark:text-rose-300 flex items-center justify-between">
                <span>Overdue rentals</span>
                <span className="tabular-nums">{metrics.overdueRentals.length}</span>
              </div>
              {metrics.overdueRentals.length === 0 ? (
                <div className="text-rose-700/80 dark:text-rose-300/80">No overdue returns.</div>
              ) : (
                metrics.overdueRentals.slice(0, 3).map((o) => (
                  <Link
                    key={o.orderId}
                    to="/admin/rentals"
                    className="block text-rose-800 dark:text-rose-200 hover:underline truncate"
                  >
                    {o.orderId} · {o.customerName} (Due {o.rentalReturnDue})
                  </Link>
                ))
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1.5">
              <div className="font-semibold flex items-center justify-between">
                <span>Out of stock items</span>
                <span className="tabular-nums">{metrics.outOfStock.length}</span>
              </div>
              {metrics.outOfStock.length === 0 ? (
                <div className="text-slate-500">All catalog items have stock available.</div>
              ) : (
                metrics.outOfStock.slice(0, 3).map((p) => (
                  <Link
                    key={p.id}
                    to={`/admin/products/${p.id}`}
                    className="block text-slate-600 dark:text-slate-300 hover:underline truncate"
                  >
                    {p.nameEn}
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
