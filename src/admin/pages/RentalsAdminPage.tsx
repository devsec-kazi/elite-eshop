import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, List, RotateCcw, ShieldAlert } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { AdminOrder } from '../../types/store';
import { formatBDT } from '../../config/business';
import { checkRentalDateOverlap } from '../services/adminFirestore';

function daysBetween(laterIso: string, earlierIso: string): number {
  const a = new Date(laterIso).getTime();
  const b = new Date(earlierIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.floor((a - b) / (1000 * 60 * 60 * 24)));
}

export const RentalsAdminPage: React.FC = () => {
  const { products } = useStore();
  const { adminUser, notify, recordAudit } = useAdmin();

  const [rentals, setRentals] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [filter, setFilter] = useState<'all' | 'active' | 'overdue' | 'returned'>('all');
  const [extendTarget, setExtendTarget] = useState<AdminOrder | null>(null);
  const [newDueDate, setNewDueDate] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('hasRental', '==', true),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRentals(snap.docs.map((d) => d.data() as AdminOrder));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const todayIso = new Date().toISOString().slice(0, 10);

  const enriched = useMemo(() => {
    return rentals
      .filter((r) => r.status !== 'cancelled')
      .map((r) => {
        const isReturned = r.status === 'returned';
        const isOverdue = Boolean(!isReturned && r.rentalReturnDue && r.rentalReturnDue < todayIso);
        const daysLate = isOverdue && r.rentalReturnDue ? daysBetween(todayIso, r.rentalReturnDue) : 0;
        return { order: r, isReturned, isOverdue, daysLate };
      })
      .filter((row) => {
        if (filter === 'active') return !row.isReturned;
        if (filter === 'overdue') return row.isOverdue;
        if (filter === 'returned') return row.isReturned;
        return true;
      });
  }, [rentals, filter, todayIso]);

  const mutateRental = async (
    order: AdminOrder,
    updates: Partial<AdminOrder>,
    summary: string
  ) => {
    try {
      const cleanPhone = order.phone.replace(/\D/g, '');
      const trackingRef = doc(db, 'orderTracking', `${order.orderId}_${cleanPhone}`);
      const trackingSnap = await getDoc(trackingRef);

      const batch = writeBatch(db);
      const orderPatch: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.status !== undefined) orderPatch.status = updates.status;
      if (updates.depositRefundStatus !== undefined)
        orderPatch.depositRefundStatus = updates.depositRefundStatus;
      if (updates.rentalReturnDue !== undefined) orderPatch.rentalReturnDue = updates.rentalReturnDue;
      if (updates.rentalDamaged !== undefined) orderPatch.rentalDamaged = updates.rentalDamaged;
      orderPatch.timeline = [
        ...(order.timeline || []),
        {
          status: updates.status || order.status,
          at: new Date().toISOString(),
          by: adminUser?.email || 'admin',
          note: summary,
        },
      ].slice(-40);

      batch.update(doc(db, 'orders', order.orderId), orderPatch);
      if (trackingSnap.exists()) {
        const tPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.status !== undefined) tPatch.status = updates.status;
        if (updates.rentalReturnDue !== undefined) tPatch.rentalReturnDue = updates.rentalReturnDue;
        batch.update(trackingRef, tPatch);
      }
      await batch.commit();
      recordAudit('rental_action', 'order', order.orderId, summary);
      notify(summary);
    } catch {
      notify('Could not update rental record.', 'error');
    }
  };

  const handleExtendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendTarget || !newDueDate) return;

    // Double-booking prevention check across all rented line items
    for (const line of extendTarget.items.filter((i) => i.mode === 'rent')) {
      const prod = products.find((p) => p.id === line.productId);
      const totalStock = prod?.stock ?? 10;
      const start = extendTarget.rentalEventDate || todayIso;
      const { conflict, availableStock } = checkRentalDateOverlap(
        rentals,
        line.productId,
        totalStock,
        line.quantity,
        start,
        newDueDate,
        extendTarget.orderId
      );
      if (conflict) {
        notify(
          `Cannot extend: ${line.nameEn} only has ${availableStock} unreserved units through ${newDueDate}.`,
          'error'
        );
        return;
      }
    }

    await mutateRental(
      extendTarget,
      { rentalReturnDue: newDueDate },
      `Extended rental return due to ${newDueDate}`
    );
    setExtendTarget(null);
  };

  // Calendar grid dates for current month
  const calendarDays = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, idx) => {
      const dayNum = idx + 1;
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const events = rentals.filter(
        (r) =>
          r.status !== 'cancelled' &&
          (r.rentalEventDate === iso || r.rentalReturnDue === iso)
      );
      return { dayNum, iso, events };
    });
  }, [rentals]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Rentals & Deposits</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track rented gowns, overdue days, deposit refunds, and prevent overlapping date double-booking.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
                view === 'list' ? 'bg-[#0b1630] text-white' : ''
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setView('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
                view === 'calendar' ? 'bg-[#0b1630] text-white' : ''
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Calendar
            </button>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(['all', 'active', 'overdue', 'returned'] as const).map((f) => (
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
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">Loading rentals...</div>
      ) : view === 'calendar' ? (
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 text-xs">
            {calendarDays.map((day) => (
              <div
                key={day.iso}
                className={`min-h-[96px] p-2.5 rounded-xl border ${
                  day.iso === todayIso
                    ? 'border-[#d4af37] bg-[#d4af37]/5'
                    : 'border-black/[0.07] dark:border-white/10'
                }`}
              >
                <div className="font-semibold tabular-nums mb-1.5">{day.dayNum}</div>
                <div className="space-y-1">
                  {day.events.map((ev) => (
                    <div
                      key={ev.orderId}
                      className={`px-1.5 py-0.5 rounded text-[10px] truncate ${
                        ev.rentalReturnDue === day.iso && ev.status !== 'returned' && day.iso < todayIso
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#0b1630] dark:bg-white/15 text-white'
                      }`}
                    >
                      {ev.orderId} · {ev.rentalEventDate === day.iso ? 'Out' : 'Due'}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm">
          {enriched.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No rental items match.</div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/10 text-xs">
              {enriched.map(({ order, isReturned, isOverdue, daysLate }) => (
                <div
                  key={order.orderId}
                  className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isOverdue ? 'bg-rose-50/70 dark:bg-rose-950/20' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm">{order.orderId}</span>
                      <span className="font-medium">{order.customerName}</span>
                      <span className="text-slate-500 tabular-nums">{order.phone}</span>
                      {isOverdue && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold">
                          Overdue · {daysLate} days late
                        </span>
                      )}
                      {order.rentalDamaged && (
                        <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[11px]">
                          Damaged
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 tabular-nums">
                      Event: {order.rentalEventDate || '—'} · Due: {order.rentalReturnDue || '—'} ·
                      Deposit: <strong>{formatBDT(order.depositTotal)}</strong> (
                      {order.depositRefundStatus || 'held'})
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isReturned && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void mutateRental(
                              order,
                              { status: 'returned' },
                              `Marked ${order.orderId} returned`
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-medium"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark returned
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void mutateRental(
                              order,
                              { status: 'returned', rentalDamaged: true, depositRefundStatus: 'forfeited' },
                              `Marked ${order.orderId} damaged (deposit held/forfeited)`
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-medium"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" /> Mark damaged
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setExtendTarget(order);
                            setNewDueDate(order.rentalReturnDue || todayIso);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-black/15 dark:border-white/15 font-medium"
                        >
                          <Clock className="w-3.5 h-3.5" /> Extend rental
                        </button>
                      </>
                    )}
                    {order.depositRefundStatus !== 'refunded' && (
                      <button
                        type="button"
                        onClick={() =>
                          void mutateRental(
                            order,
                            { depositRefundStatus: 'refunded' },
                            `Refunded ${formatBDT(order.depositTotal)} deposit for ${order.orderId}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] font-semibold"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Refund deposit
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Extend Rental Modal */}
      {extendTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleExtendSubmit}
            className="bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-[20px] max-w-sm w-full p-6 space-y-4 text-xs"
          >
            <h2 className="font-serif text-lg font-semibold">
              Extend return date ({extendTarget.orderId})
            </h2>
            <input
              type="date"
              required
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExtendTarget(null)}
                className="px-4 py-2 rounded-xl border border-black/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] font-semibold"
              >
                Save new date
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
