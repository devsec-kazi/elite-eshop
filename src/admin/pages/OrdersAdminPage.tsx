import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { AdminOrder, OrderStatus, PaymentMethod, PaymentStatus } from '../../types/store';
import { BUSINESS_CONFIG, formatBDT } from '../../config/business';
import { downloadCsv } from '../utils/csvExport';
import { triggerGoldConfetti } from '../utils/confetti';
import { checkRentalDateOverlap } from '../services/adminFirestore';

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
];

function formatDate(ts: unknown): string {
  if (!ts) return '—';
  const d =
    typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : new Date(ts as string | number);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const OrdersAdminPage: React.FC = () => {
  const { products, settings } = useStore();
  const { adminUser, notify, recordAudit } = useAdmin();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastDoc, setLastDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);

  // Filters
  const [statusTab, setStatusTab] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Selection & Drawers
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('confirmed');
  const [drawerOrder, setDrawerOrder] = useState<AdminOrder | null>(null);
  const [internalNoteDraft, setInternalNoteDraft] = useState('');
  const [printOrders, setPrintOrders] = useState<AdminOrder[] | null>(null);
  const [printLayout, setPrintLayout] = useState<'a4' | 'thermal' | 'packing'>('a4');

  // Manual Order Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mDistrict, setMDistrict] = useState('Dhaka');
  const [mAddress, setMAddress] = useState('');
  const [mProductId, setMProductId] = useState('');
  const [mMode, setMMode] = useState<'buy' | 'rent'>('buy');
  const [mSize, setMSize] = useState('M');
  const [mQty, setMQty] = useState(1);
  const [mRentalDate, setMRentalDate] = useState('');
  const [mMethod, setMMethod] = useState<PaymentMethod>('cod');
  const [mTxnId, setMTxnId] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim().toLowerCase()), 220);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (products.length > 0 && !mProductId) {
      setMProductId(products[0].id);
    }
  }, [products, mProductId]);

  // Live snapshot for first 25 orders
  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(26));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const more = snap.docs.length > 25;
        const pageDocs = more ? snap.docs.slice(0, 25) : snap.docs;
        setOrders(pageDocs.map((d) => d.data() as AdminOrder));
        setLastDoc(pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null);
        setHasMore(more);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const loadMoreOrders = async () => {
    if (!lastDoc) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'orders'), orderBy('createdAt', 'desc'), startAfter(lastDoc), limit(26))
      );
      const more = snap.docs.length > 25;
      const pageDocs = more ? snap.docs.slice(0, 25) : snap.docs;
      setOrders((prev) => [...prev, ...pageDocs.map((d) => d.data() as AdminOrder)]);
      setLastDoc(pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null);
      setHasMore(more);
    } catch {
      notify('Could not load more orders.', 'error');
    }
  };

  // Open drawer if ?open=ORDER_ID
  useEffect(() => {
    const openId = searchParams.get('open');
    if (openId && orders.length > 0) {
      const found = orders.find((o) => o.orderId === openId);
      if (found) {
        setDrawerOrder(found);
        setInternalNoteDraft(found.internalNotes || '');
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, orders, setSearchParams]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    ORDER_STATUSES.forEach((s) => (counts[s] = 0));
    orders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, [orders]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusTab !== 'all' && o.status !== statusTab) return false;
      if (methodFilter !== 'all' && o.paymentMethod !== methodFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (districtFilter !== 'all' && o.district !== districtFilter) return false;

      if (dateFrom || dateTo) {
        const d =
          typeof o.createdAt === 'object' &&
          o.createdAt !== null &&
          'toDate' in o.createdAt &&
          typeof (o.createdAt as { toDate: () => Date }).toDate === 'function'
            ? (o.createdAt as { toDate: () => Date }).toDate()
            : null;
        if (d) {
          const iso = d.toISOString().slice(0, 10);
          if (dateFrom && iso < dateFrom) return false;
          if (dateTo && iso > dateTo) return false;
        }
      }

      if (debouncedSearch) {
        const hay = `${o.orderId} ${o.customerName} ${o.phone} ${o.paymentTxnId || ''}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });
  }, [orders, statusTab, methodFilter, paymentFilter, districtFilter, dateFrom, dateTo, debouncedSearch]);

  const updateOrder = async (
    order: AdminOrder,
    patch: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      internalNotes?: string;
    },
    noteText?: string
  ) => {
    const prevOrders = orders;
    const nextStatus = patch.status ?? order.status;
    const nextPayment = patch.paymentStatus ?? order.paymentStatus;
    const timelineEntry =
      patch.status || noteText
        ? [
            ...(order.timeline || []),
            {
              status: nextStatus,
              at: new Date().toISOString(),
              by: adminUser?.email || 'admin',
              ...(noteText ? { note: noteText } : {}),
            },
          ].slice(-40)
        : order.timeline;

    // Optimistic update
    const updatedOrder: AdminOrder = {
      ...order,
      status: nextStatus,
      paymentStatus: nextPayment,
      internalNotes: patch.internalNotes !== undefined ? patch.internalNotes : order.internalNotes,
      timeline: timelineEntry,
    };
    setOrders((prev) => prev.map((o) => (o.orderId === order.orderId ? updatedOrder : o)));
    if (drawerOrder?.orderId === order.orderId) setDrawerOrder(updatedOrder);

    try {
      const cleanPhone = order.phone.replace(/\D/g, '');
      const trackingRef = doc(db, 'orderTracking', `${order.orderId}_${cleanPhone}`);
      const trackingSnap = await getDoc(trackingRef);

      const batch = writeBatch(db);
      const orderPayload: Record<string, unknown> = {
        status: nextStatus,
        paymentStatus: nextPayment,
        updatedAt: serverTimestamp(),
      };
      if (timelineEntry) orderPayload.timeline = timelineEntry;
      if (patch.internalNotes !== undefined) {
        orderPayload.internalNotes = patch.internalNotes.slice(0, 1000);
      }

      batch.update(doc(db, 'orders', order.orderId), orderPayload);
      if (trackingSnap.exists()) {
        batch.update(trackingRef, {
          status: nextStatus,
          paymentStatus: nextPayment,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      if (patch.status === 'delivered') triggerGoldConfetti();
      recordAudit('update_order', 'order', order.orderId, `Updated order ${order.orderId} (${nextStatus}, ${nextPayment})`);
      notify(`Order ${order.orderId} updated`);
    } catch {
      setOrders(prevOrders);
      if (drawerOrder?.orderId === order.orderId) setDrawerOrder(order);
      notify('Could not update order. Check connection and try again.', 'error');
    }
  };

  const handleBulkStatusUpdate = async () => {
    if (selectedIds.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const id of selectedIds) {
        const ord = orders.find((o) => o.orderId === id);
        if (!ord) continue;
        batch.update(doc(db, 'orders', id), {
          status: bulkStatus,
          timeline: [
            ...(ord.timeline || []),
            { status: bulkStatus, at: new Date().toISOString(), by: adminUser?.email || 'admin' },
          ].slice(-40),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      if (bulkStatus === 'delivered') triggerGoldConfetti();
      recordAudit('bulk_order_status', 'order', 'batch', `Moved ${selectedIds.length} orders to ${bulkStatus}`);
      setSelectedIds([]);
      notify(`Updated ${selectedIds.length} orders to ${bulkStatus}`);
    } catch {
      notify('Bulk update failed.', 'error');
    }
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = products.find((p) => p.id === mProductId);
    if (!product) {
      notify('Select a valid product.', 'error');
      return;
    }
    const cleanPhone = mPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      notify('Enter a valid 11-digit Bangladeshi mobile number.', 'error');
      return;
    }

    if (mMode === 'rent') {
      if (!mRentalDate) {
        notify('Select an event date for rental orders.', 'error');
        return;
      }
      const end = new Date(mRentalDate);
      end.setDate(end.getDate() + (product.rentDays || 4));
      const { conflict, availableStock } = checkRentalDateOverlap(
        orders,
        product.id,
        product.stock,
        mQty,
        mRentalDate,
        end.toISOString().slice(0, 10)
      );
      if (conflict) {
        notify(`Only ${availableStock} units free on that date.`, 'error');
        return;
      }
    }

    setSavingManual(true);
    try {
      const orderId = `EC${Date.now().toString().slice(-6)}`;
      const unitPrice = mMode === 'rent' ? product.rentPrice : product.buyPrice;
      const depositPerUnit = mMode === 'rent' ? product.rentDeposit : 0;
      const subtotal = unitPrice * mQty;
      const depositTotal = depositPerUnit * mQty;
      const districtObj =
        BUSINESS_CONFIG.districts.find((d) => d.name === mDistrict) || BUSINESS_CONFIG.districts[0];
      const deliveryFee =
        subtotal >= settings.freeDeliveryThreshold
          ? 0
          : districtObj.isDhakaMetro
          ? settings.dhakaDeliveryFee
          : settings.outsideDhakaDeliveryFee;
      const totalAmount = subtotal + depositTotal + deliveryFee;
      const paymentStatus: PaymentStatus =
        mMethod === 'cod' ? 'cod_due' : mTxnId.trim() ? 'verified' : 'unverified';

      let rentalReturnDue = '';
      if (mMode === 'rent' && mRentalDate) {
        const d = new Date(mRentalDate);
        d.setDate(d.getDate() + (product.rentDays || 4));
        rentalReturnDue = d.toISOString().slice(0, 10);
      }

      const orderDoc: Record<string, unknown> = {
        orderId,
        userId: null,
        customerName: mName.trim(),
        phone: cleanPhone,
        division: districtObj.division,
        district: districtObj.name,
        address: mAddress.trim(),
        items: [
          {
            productId: product.id,
            nameEn: product.nameEn,
            image: product.images[0],
            mode: mMode,
            color: product.colors[0]?.nameEn || 'Classic',
            size: mSize,
            quantity: mQty,
            unitPrice,
            depositPerUnit,
          },
        ],
        subtotal,
        deliveryFee,
        depositTotal,
        discountAmount: 0,
        totalAmount,
        paymentMethod: mMethod,
        paymentStatus,
        status: 'confirmed',
        hasRental: mMode === 'rent',
        depositRefundStatus: mMode === 'rent' ? 'held' : 'none',
        source: 'manual',
        timeline: [
          {
            status: 'confirmed',
            at: new Date().toISOString(),
            by: adminUser?.email || 'admin',
            note: 'Created manually from phone/WhatsApp',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (mTxnId.trim()) orderDoc.paymentTxnId = mTxnId.trim();
      if (mMode === 'rent' && mRentalDate) orderDoc.rentalEventDate = mRentalDate;
      if (rentalReturnDue) orderDoc.rentalReturnDue = rentalReturnDue;

      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderDoc);
      batch.set(doc(db, 'orderTracking', `${orderId}_${cleanPhone}`), {
        orderId,
        status: 'confirmed',
        paymentMethod: mMethod,
        paymentStatus,
        totalAmount,
        hasRental: mMode === 'rent',
        ...(rentalReturnDue ? { rentalReturnDue } : {}),
        itemsSummary: `${product.nameEn} (${mSize}) x${mQty}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      recordAudit('create_manual_order', 'order', orderId, `Manual order for ${mName.trim()}`);
      notify(`Manual order ${orderId} created`);
      setManualOpen(false);
      setMName('');
      setMPhone('');
      setMAddress('');
      setMTxnId('');
    } catch {
      notify('Could not create manual order.', 'error');
    } finally {
      setSavingManual(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `elite-convocation-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order ID', 'Customer', 'Phone', 'District', 'Total (BDT)', 'Payment', 'Payment Status', 'Order Status'],
      filtered.map((o) => [
        o.orderId,
        o.customerName,
        o.phone,
        o.district,
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.status,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Orders</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Verify bKash/Nagad payments, print A4 or thermal invoices, and dispatch deliveries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-xs sm:text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create manual order</span>
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['all', ...ORDER_STATUSES].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusTab(tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium capitalize whitespace-nowrap border transition-colors ${
              statusTab === tab
                ? 'bg-[#0b1630] dark:bg-gradient-to-r dark:from-[#d4af37] dark:to-[#f5d77a] text-white dark:text-[#0b1630] border-transparent'
                : 'bg-white dark:bg-white/5 border-black/10 dark:border-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab} ({statusCounts[tab] ?? 0})
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-4 space-y-3 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search order ID, phone, name, TxnID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-xs"
            />
          </div>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
          >
            <option value="all">All payment methods</option>
            <option value="cod">Cash on Delivery</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
            <option value="rocket">Rocket</option>
          </select>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
          >
            <option value="all">All payment states</option>
            <option value="unverified">Unverified</option>
            <option value="verified">Verified</option>
            <option value="cod_due">COD Due</option>
            <option value="failed">Rejected</option>
          </select>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
          >
            <option value="all">All districts</option>
            {BUSINESS_CONFIG.districts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="w-full px-2 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="w-full px-2 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
            />
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/10 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold tabular-nums">{selectedIds.length} selected</span>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
              className="px-2.5 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/5 border border-black/15"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleBulkStatusUpdate()}
              className="px-3 py-1.5 rounded-lg bg-[#0b1630] text-white font-medium"
            >
              Update selected status
            </button>
            <button
              type="button"
              onClick={() => {
                setPrintLayout('a4');
                setPrintOrders(orders.filter((o) => selectedIds.includes(o.orderId)));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-white/15 font-medium"
            >
              <Printer className="w-3.5 h-3.5" /> Print selected invoices
            </button>
          </div>
        )}
      </div>

      {/* Table + Mobile Cards */}
      <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading orders...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShoppingBag className="w-8 h-8 text-[#d4af37] mx-auto" />
            <div className="font-serif text-lg font-semibold">No orders found</div>
            <p className="text-xs text-slate-500">
              Try adjusting your filters or create a manual phone/WhatsApp order.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.07] dark:border-white/10 text-slate-500">
                    <th className="py-3.5 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === filtered.length && filtered.length > 0}
                        onChange={(e) =>
                          setSelectedIds(e.target.checked ? filtered.map((o) => o.orderId) : [])
                        }
                        aria-label="Select all orders"
                      />
                    </th>
                    <th className="py-3.5 px-4 font-semibold">Order</th>
                    <th className="py-3.5 px-4 font-semibold">Customer</th>
                    <th className="py-3.5 px-4 font-semibold">Total</th>
                    <th className="py-3.5 px-4 font-semibold">Payment</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                  {filtered.map((ord) => (
                    <tr
                      key={ord.orderId}
                      onClick={() => {
                        setDrawerOrder(ord);
                        setInternalNoteDraft(ord.internalNotes || '');
                      }}
                      className="cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    >
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(ord.orderId)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(ord.orderId)
                                ? prev.filter((x) => x !== ord.orderId)
                                : [...prev, ord.orderId]
                            )
                          }
                          aria-label={`Select ${ord.orderId}`}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold">{ord.orderId}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatDate(ord.createdAt)} {ord.hasRental ? '· Rental' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{ord.customerName}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {ord.phone} · {ord.district}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold tabular-nums">
                        {formatBDT(ord.totalAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="uppercase font-medium">
                          {ord.paymentMethod} ·{' '}
                          <span
                            className={
                              ord.paymentStatus === 'verified'
                                ? 'text-emerald-600'
                                : ord.paymentStatus === 'unverified'
                                ? 'text-amber-600'
                                : ord.paymentStatus === 'failed'
                                ? 'text-rose-600'
                                : 'text-slate-500'
                            }
                          >
                            {ord.paymentStatus}
                          </span>
                        </div>
                        {ord.paymentTxnId && (
                          <div className="font-mono text-[11px] text-slate-500">
                            {ord.paymentTxnId}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 capitalize font-medium">{ord.status}</td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setPrintLayout('a4');
                            setPrintOrders([ord]);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-black/[0.06] dark:divide-white/10">
              {filtered.map((ord) => (
                <button
                  key={ord.orderId}
                  type="button"
                  onClick={() => {
                    setDrawerOrder(ord);
                    setInternalNoteDraft(ord.internalNotes || '');
                  }}
                  className="w-full text-left p-4 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-sm">{ord.orderId}</span>
                    <span className="font-semibold tabular-nums">{formatBDT(ord.totalAmount)}</span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    {ord.customerName} · {ord.phone}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 capitalize">
                    <span>
                      {ord.paymentMethod} ({ord.paymentStatus})
                    </span>
                    <span className="font-semibold text-[#0b1630] dark:text-[#f5d77a]">
                      {ord.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void loadMoreOrders()}
            className="px-5 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold"
          >
            Load next 25 orders
          </button>
        </div>
      )}

      {/* ORDER DETAIL DRAWER */}
      {drawerOrder && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <div
            onClick={() => setDrawerOrder(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <div className="relative w-full max-w-xl bg-white dark:bg-[#0b1630] h-full overflow-y-auto p-6 space-y-6 shadow-2xl border-l border-black/10 dark:border-white/15">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-4">
              <div>
                <div className="font-mono text-xl font-bold">{drawerOrder.orderId}</div>
                <div className="text-xs text-slate-500">{formatDate(drawerOrder.createdAt)}</div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOrder(null)}
                className="p-2 rounded-xl border border-black/10 dark:border-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setPrintLayout('a4');
                  setPrintOrders([drawerOrder]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-black/15 dark:border-white/15 font-medium"
              >
                <Printer className="w-3.5 h-3.5" /> A4 Invoice
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintLayout('thermal');
                  setPrintOrders([drawerOrder]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-black/15 dark:border-white/15 font-medium"
              >
                <Receipt className="w-3.5 h-3.5" /> Thermal Receipt
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintLayout('packing');
                  setPrintOrders([drawerOrder]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-black/15 dark:border-white/15 font-medium"
              >
                <FileText className="w-3.5 h-3.5" /> Packing Slip
              </button>
              <a
                href={`https://wa.me/${drawerOrder.phone.startsWith('88') ? drawerOrder.phone : `88${drawerOrder.phone}`}?text=${encodeURIComponent(
                  `Assalamu Alaikum ${drawerOrder.customerName}, your Elite Convocation order ${drawerOrder.orderId} status is now: ${drawerOrder.status.toUpperCase()}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white font-medium"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp update
              </a>
              <a
                href={`tel:${drawerOrder.phone}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-black/15 dark:border-white/15 font-medium"
              >
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
            </div>

            {/* Status Selector */}
            <div className="space-y-2 text-xs">
              <label className="font-semibold">Order status</label>
              <div className="flex flex-wrap gap-1.5">
                {ORDER_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void updateOrder(drawerOrder, { status: st })}
                    className={`px-3 py-1.5 rounded-xl capitalize font-medium border ${
                      drawerOrder.status === st
                        ? 'bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] border-transparent'
                        : 'border-black/10 dark:border-white/15'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* bKash / Nagad Payment Verification */}
            <div className="p-4 rounded-2xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold uppercase">
                  Payment: {drawerOrder.paymentMethod}
                </span>
                <span className="font-mono">{drawerOrder.paymentTxnId || 'No TxnID'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void updateOrder(
                      drawerOrder,
                      { paymentStatus: 'verified' },
                      'Payment verified'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-medium"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verify payment
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void updateOrder(
                      drawerOrder,
                      { paymentStatus: 'failed' },
                      'Payment rejected'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-medium"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject payment
                </button>
              </div>
            </div>

            {/* Customer & Address */}
            <div className="text-xs space-y-1">
              <div className="font-semibold text-sm">{drawerOrder.customerName}</div>
              <div className="tabular-nums text-slate-500">{drawerOrder.phone}</div>
              <div>{drawerOrder.address}</div>
              <div className="text-slate-500">
                {drawerOrder.district}, {drawerOrder.division}
              </div>
              {drawerOrder.notes && (
                <div className="pt-2 text-amber-700 dark:text-amber-300">
                  Customer note: {drawerOrder.notes}
                </div>
              )}
            </div>

            {/* Items */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold">Items</div>
              {drawerOrder.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-3 rounded-xl border border-black/[0.07] dark:border-white/10 text-xs"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.nameEn}
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{item.nameEn}</div>
                    <div className="text-slate-500 capitalize">
                      {item.mode} · {item.size} · {item.color} · x{item.quantity}
                    </div>
                  </div>
                  <div className="font-semibold tabular-nums">
                    {formatBDT(item.unitPrice * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Internal Notes */}
            <div className="space-y-2 text-xs">
              <label className="font-semibold">Internal staff notes</label>
              <textarea
                rows={2}
                value={internalNoteDraft}
                onChange={(e) => setInternalNoteDraft(e.target.value)}
                placeholder="Tailoring instructions, courier tracking code..."
                className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
              />
              <button
                type="button"
                onClick={() =>
                  void updateOrder(drawerOrder, { internalNotes: internalNoteDraft })
                }
                className="px-4 py-2 rounded-xl bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] font-semibold"
              >
                Save note
              </button>
            </div>

            {/* Timeline */}
            {drawerOrder.timeline && drawerOrder.timeline.length > 0 && (
              <div className="space-y-2 text-xs">
                <div className="font-semibold">Status timeline</div>
                <div className="space-y-2 border-l border-black/15 dark:border-white/15 pl-3">
                  {drawerOrder.timeline.map((ev, i) => (
                    <div key={i} className="space-y-0.5">
                      <div className="font-medium capitalize">
                        {ev.status} · <span className="text-slate-400">{formatDate(ev.at)}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        By {ev.by} {ev.note ? `— ${ev.note}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MANUAL ORDER MODAL */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-[20px] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <h2 className="font-serif text-xl font-semibold">Create manual order</h2>
              <button type="button" onClick={() => setManualOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateManualOrder} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium">Customer name *</label>
                  <input
                    required
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium">Phone *</label>
                  <input
                    required
                    value={mPhone}
                    onChange={(e) => setMPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium">District</label>
                  <select
                    value={mDistrict}
                    onChange={(e) => setMDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                  >
                    {BUSINESS_CONFIG.districts.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-medium">Address *</label>
                  <input
                    required
                    value={mAddress}
                    onChange={(e) => setMAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-medium">Product</label>
                <select
                  value={mProductId}
                  onChange={(e) => setMProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameEn} ({formatBDT(p.buyPrice)} / Rent {formatBDT(p.rentPrice)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select
                  value={mMode}
                  onChange={(e) => setMMode(e.target.value as 'buy' | 'rent')}
                  className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                >
                  <option value="buy">Buy</option>
                  <option value="rent">Rent</option>
                </select>
                <input
                  value={mSize}
                  onChange={(e) => setMSize(e.target.value)}
                  placeholder="Size"
                  className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                />
                <input
                  type="number"
                  min={1}
                  value={mQty}
                  onChange={(e) => setMQty(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                />
              </div>
              {mMode === 'rent' && (
                <div className="space-y-1">
                  <label className="font-medium">Convocation event date *</label>
                  <input
                    type="date"
                    required
                    value={mRentalDate}
                    onChange={(e) => setMRentalDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={mMethod}
                  onChange={(e) => setMMethod(e.target.value as PaymentMethod)}
                  className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                >
                  <option value="cod">Cash on Delivery</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                </select>
                <input
                  value={mTxnId}
                  onChange={(e) => setMTxnId(e.target.value)}
                  placeholder="TxnID (optional)"
                  className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10"
                />
              </div>
              <button
                type="submit"
                disabled={savingManual}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] font-semibold"
              >
                {savingManual ? 'Creating...' : 'Create order'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRINT MODAL (A4 / 80mm Thermal / Packing Slip) */}
      {printOrders && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white text-[#111827] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 print:max-h-none print:rounded-none print:p-0">
            <div className="flex items-center justify-between border-b border-black/10 pb-3 no-print">
              <div className="flex items-center gap-2 text-xs">
                {(['a4', 'thermal', 'packing'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPrintLayout(mode)}
                    className={`px-3 py-1.5 rounded-lg capitalize font-medium ${
                      printLayout === mode ? 'bg-[#0b1630] text-white' : 'bg-slate-100'
                    }`}
                  >
                    {mode} layout
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-lg bg-[#0b1630] text-white text-xs font-semibold"
                >
                  Print now
                </button>
                <button type="button" onClick={() => setPrintOrders(null)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {printOrders.map((ord) => (
              <div
                key={ord.orderId}
                className={`border border-black/10 p-6 rounded-xl space-y-4 print:border-none print:break-after-page ${
                  printLayout === 'thermal' ? 'max-w-[320px] mx-auto font-mono text-xs' : 'text-xs'
                }`}
              >
                <div className="flex justify-between items-start border-b border-black/15 pb-3">
                  <div>
                    <div className="font-serif text-xl font-bold">
                      {settings.shopName || BUSINESS_CONFIG.brandName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {settings.invoiceHeader || BUSINESS_CONFIG.parentGroup}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {settings.phone || BUSINESS_CONFIG.phone}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold uppercase">
                      {printLayout === 'packing' ? 'Packing Slip' : 'Invoice'}
                    </div>
                    <div className="font-mono font-bold">{ord.orderId}</div>
                    <div className="text-[11px] text-slate-500">{formatDate(ord.createdAt)}</div>
                  </div>
                </div>

                <div>
                  <div className="font-semibold">{ord.customerName}</div>
                  <div>{ord.phone}</div>
                  <div>
                    {ord.address}, {ord.district}
                  </div>
                </div>

                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-black/15">
                      <th className="py-1.5">Item</th>
                      <th className="py-1.5">Variant</th>
                      <th className="py-1.5 text-right">Qty</th>
                      {printLayout !== 'packing' && <th className="py-1.5 text-right">Amount</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {ord.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5">{it.nameEn}</td>
                        <td className="py-1.5 capitalize">
                          {it.size} · {it.color} ({it.mode})
                        </td>
                        <td className="py-1.5 text-right tabular-nums">{it.quantity}</td>
                        {printLayout !== 'packing' && (
                          <td className="py-1.5 text-right tabular-nums">
                            {formatBDT(it.unitPrice * it.quantity)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>

                {printLayout !== 'packing' && (
                  <div className="border-t border-black/15 pt-2 space-y-1 text-right tabular-nums">
                    <div>Subtotal: {formatBDT(ord.subtotal)}</div>
                    {ord.depositTotal > 0 && <div>Deposit: {formatBDT(ord.depositTotal)}</div>}
                    <div>Delivery: {formatBDT(ord.deliveryFee)}</div>
                    <div className="font-bold text-sm">Total: {formatBDT(ord.totalAmount)}</div>
                  </div>
                )}

                <div className="pt-2 border-t border-black/10 text-[11px] text-slate-500">
                  {settings.invoiceFooter || 'Thank you for celebrating your convocation with us.'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
