import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { AdminOrder, Product } from '../../types/store';
import { formatBDT } from '../../config/business';
import { downloadCsv } from '../utils/csvExport';

function toDateMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const t = new Date(val).getTime();
    return Number.isNaN(t) ? Date.now() : t;
  }
  return Date.now();
}

export const ReportsAdminPage: React.FC = () => {
  const { universities } = useStore();
  const { notify } = useAdmin();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [oSnap, pSnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(250))),
          getDocs(query(collection(db, 'products'), limit(200))),
        ]);
        setOrders(oSnap.docs.map((d) => d.data() as AdminOrder));
        setProducts(pSnap.docs.map((d) => d.data() as Product));
      } catch {
        notify('Failed to load report data.', 'error');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [notify]);

  const productCostMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const filteredOrders = useMemo(() => {
    const startMs = new Date(`${startDate}T00:00:00`).getTime();
    const endMs = new Date(`${endDate}T23:59:59`).getTime();
    return orders.filter((o) => {
      const ms = toDateMs(o.createdAt);
      return ms >= startMs && ms <= endMs;
    });
  }, [orders, startDate, endDate]);

  const summary = useMemo(() => {
    let grossSales = 0;
    let rentRevenue = 0;
    let buyRevenue = 0;
    let estProfit = 0;
    let depositsHeld = 0;
    let validOrders = 0;

    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      validOrders += 1;
      grossSales += Number(o.totalAmount || 0);
      if (o.depositRefundStatus === 'held') depositsHeld += Number(o.depositTotal || 0);

      for (const line of o.items) {
        const lineRev = line.unitPrice * line.quantity;
        if (line.mode === 'rent') {
          rentRevenue += lineRev;
          estProfit += lineRev * 0.8;
        } else {
          buyRevenue += lineRev;
          const prod = productCostMap.get(line.productId);
          const unitCost = prod?.costPrice ?? line.unitPrice * 0.58;
          estProfit += Math.max(0, lineRev - unitCost * line.quantity);
        }
      }
    }

    return {
      grossSales,
      rentRevenue,
      buyRevenue,
      estProfit: Math.round(estProfit),
      depositsHeld,
      validOrders,
      avgOrder: validOrders > 0 ? Math.round(grossSales / validOrders) : 0,
    };
  }, [filteredOrders, productCostMap]);

  const dailyTrend = useMemo(() => {
    const map = new Map<string, { day: string; sales: number; orders: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      const key = new Date(toDateMs(o.createdAt)).toISOString().slice(0, 10);
      const curr = map.get(key) || { day: key.slice(5), sales: 0, orders: 0 };
      curr.sales += Number(o.totalAmount || 0);
      curr.orders += 1;
      map.set(key, curr);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [filteredOrders]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; units: number; revenue: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      for (const line of o.items) {
        const curr = map.get(line.productId) || { name: line.nameEn, units: 0, revenue: 0 };
        curr.units += line.quantity;
        curr.revenue += line.unitPrice * line.quantity;
        map.set(line.productId, curr);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [filteredOrders]);

  const topUniversities = useMemo(() => {
    const counts = new Map<string, { name: string; revenue: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      for (const line of o.items) {
        const prod = productCostMap.get(line.productId);
        const uniIds = prod?.universityIds?.length ? prod.universityIds : ['general'];
        const share = (line.unitPrice * line.quantity) / uniIds.length;
        for (const uid of uniIds) {
          const uni = universities.find((u) => u.id === uid);
          const label = uni ? uni.shortCode : 'General';
          const curr = counts.get(label) || { name: label, revenue: 0 };
          curr.revenue += Math.round(share);
          counts.set(label, curr);
        }
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [filteredOrders, productCostMap, universities]);

  const topCustomers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; orders: number; total: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      const key = o.phone;
      const curr = map.get(key) || { name: o.customerName, phone: o.phone, orders: 0, total: 0 };
      curr.orders += 1;
      curr.total += Number(o.totalAmount || 0);
      map.set(key, curr);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [filteredOrders]);

  const handleExportCsv = () => {
    downloadCsv(
      `elite-convocation-report-${startDate}-to-${endDate}.csv`,
      ['Order ID', 'Date', 'Customer', 'Phone', 'District', 'Mode', 'Status', 'Total (BDT)'],
      filteredOrders.map((o) => [
        o.orderId,
        new Date(toDateMs(o.createdAt)).toISOString().slice(0, 10),
        o.customerName,
        o.phone,
        o.district,
        o.hasRental ? 'Rental' : 'Buy',
        o.status,
        o.totalAmount,
      ])
    );
    notify('CSV report downloaded');
  };

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            Sales & Financial Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analyze net profit, rental deposits, top universities, and export statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#0b1630]/80 border border-slate-200 dark:border-white/10 text-sm"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#0b1630]/80 border border-slate-200 dark:border-white/10 text-sm"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-xs font-bold"
          >
            <Printer className="w-4 h-4" />
            Print PDF
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b pb-4 mb-4">
        <h2 className="font-serif text-2xl font-bold">Elite Convocation — Financial Report</h2>
        <p className="text-sm text-slate-600">
          Period: {startDate} to {endDate}
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Gross Sales', val: formatBDT(summary.grossSales) },
          { label: 'Estimated Net Profit', val: formatBDT(summary.estProfit) },
          { label: 'Buy vs Rent', val: `${formatBDT(summary.buyRevenue)} / ${formatBDT(summary.rentRevenue)}` },
          { label: 'Deposits Held', val: formatBDT(summary.depositsHeld) },
          { label: 'Orders / Avg Value', val: `${summary.validOrders} / ${formatBDT(summary.avgOrder)}` },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-4 border border-slate-200/80 dark:border-white/10 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
            <p className="font-serif text-lg sm:text-xl font-bold text-[#0b1630] dark:text-white mt-1">
              {card.val}
            </p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="h-72 rounded-[20px] bg-white dark:bg-white/5 animate-pulse" />
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 border border-slate-200/80 dark:border-white/10 shadow-sm">
              <h2 className="font-semibold text-sm text-[#0b1630] dark:text-white mb-4">
                Daily Revenue Trend (৳)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrend}>
                    <defs>
                      <linearGradient id="reportGold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#d4af37" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#d4af37" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#d4af37"
                      strokeWidth={2.5}
                      fill="url(#reportGold)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 border border-slate-200/80 dark:border-white/10 shadow-sm">
              <h2 className="font-semibold text-sm text-[#0b1630] dark:text-white mb-4">
                Revenue by University (৳)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topUniversities}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#0b1630" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Tables Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 border border-slate-200/80 dark:border-white/10 shadow-sm">
              <h2 className="font-semibold text-sm text-[#0b1630] dark:text-white mb-4">
                Top Selling & Rented Products
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-100 dark:border-white/10">
                      <th className="pb-2">Product</th>
                      <th className="pb-2 text-right">Units</th>
                      <th className="pb-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {topProducts.map((p) => (
                      <tr key={p.name}>
                        <td className="py-2.5 font-medium truncate max-w-[200px]">{p.name}</td>
                        <td className="py-2.5 text-right">{p.units}</td>
                        <td className="py-2.5 text-right font-semibold">{formatBDT(p.revenue)}</td>
                      </tr>
                    ))}
                    {topProducts.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                          No sales in selected period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 border border-slate-200/80 dark:border-white/10 shadow-sm">
              <h2 className="font-semibold text-sm text-[#0b1630] dark:text-white mb-4">
                Top Customers in Period
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-100 dark:border-white/10">
                      <th className="pb-2">Customer</th>
                      <th className="pb-2 text-right">Orders</th>
                      <th className="pb-2 text-right">Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {topCustomers.map((c) => (
                      <tr key={c.phone}>
                        <td className="py-2.5">
                          <p className="font-medium">{c.name}</p>
                          <p className="text-xs text-slate-400">{c.phone}</p>
                        </td>
                        <td className="py-2.5 text-right">{c.orders}</td>
                        <td className="py-2.5 text-right font-semibold">{formatBDT(c.total)}</td>
                      </tr>
                    ))}
                    {topCustomers.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                          No orders in selected period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
