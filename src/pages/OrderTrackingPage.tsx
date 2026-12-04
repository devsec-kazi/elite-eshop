import React, { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Check, Search } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { buildWhatsAppLink, formatBDT } from '../config/business';
import { OrderStatus, OrderTrackingRecord } from '../types/store';
import { SeoHead } from '../components/SeoHead';

const STATUS_STEPS: { key: OrderStatus; en: string; bn: string }[] = [
  { key: 'pending', en: 'Pending', bn: 'অপেক্ষমাণ' },
  { key: 'confirmed', en: 'Confirmed', bn: 'নিশ্চিত' },
  { key: 'preparing', en: 'Preparing', bn: 'প্রস্তুত হচ্ছে' },
  { key: 'shipped', en: 'Shipped', bn: 'পাঠানো হয়েছে' },
  { key: 'delivered', en: 'Delivered', bn: 'ডেলিভারি সম্পন্ন' },
  { key: 'returned', en: 'Returned (Rentals)', bn: 'ফেরত গৃহীত (ভাড়া)' },
];

export const OrderTrackingPage: React.FC = () => {
  const { lang } = useStore();
  const t = getCopy(lang);

  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [record, setRecord] = useState<OrderTrackingRecord | null>(null);
  const [searched, setSearched] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOrder = orderId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanOrder || cleanPhone.length < 10) return;

    const trackingKey = `${cleanOrder}_${cleanPhone}`;
    setLoading(true);
    setSearched(true);
    setRecord(null);

    try {
      const snap = await getDoc(doc(db, 'orderTracking', trackingKey));
      if (snap.exists()) {
        setRecord(snap.data() as OrderTrackingRecord);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, `orderTracking/${trackingKey}`);
      } catch {
        setRecord(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = record
    ? STATUS_STEPS.findIndex((s) => s.key === record.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SeoHead
        title={t.track.title}
        description="Track your Elite Convocation buy or rental order status in real time using your Order ID and phone number."
      />

      <div className="space-y-2 border-b border-black/[0.08] pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#0B1B2B]">{t.track.title}</h1>
        <p className="text-sm text-slate-600">{t.track.subtitle}</p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white border border-black/[0.08] rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="track-order" className="block text-xs font-medium text-slate-700">
              {t.track.orderIdLabel}
            </label>
            <input
              id="track-order"
              type="text"
              required
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder={t.track.orderIdPlaceholder}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm font-mono uppercase"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="track-phone" className="block text-xs font-medium text-slate-700">
              {t.track.phoneLabel}
            </label>
            <input
              id="track-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.track.phonePlaceholder}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0B1B2B] text-white text-sm font-medium rounded-lg hover:bg-[#132A42] disabled:opacity-60"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? 'Checking...' : t.track.submit}</span>
        </button>
      </form>

      {searched && !loading && !record && (
        <div className="bg-white border border-black/[0.08] rounded-xl p-6 space-y-4">
          <p className="text-sm text-slate-700">{t.track.notFound}</p>
          <a
            href={buildWhatsAppLink(`Hello Elite Convocation, I want to check order ${orderId} for phone ${phone}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-4 py-2 bg-[#15803D] text-white text-xs font-medium rounded-lg"
          >
            {t.footer.whatsapp}
          </a>
        </div>
      )}

      {record && (
        <div className="bg-white border border-black/[0.08] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] pb-4">
            <div>
              <div className="text-xs text-slate-500">{t.track.orderIdLabel}</div>
              <div className="font-mono text-lg font-semibold text-[#0B1B2B]">{record.orderId}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">{t.track.paymentLabel}</div>
              <div className="text-sm font-medium text-[#0B1B2B] uppercase">
                {record.paymentMethod} · {record.paymentStatus.replace('_', ' ')}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {STATUS_STEPS.filter((s) => (record.hasRental ? true : s.key !== 'returned')).map(
              (step, idx) => {
                const done = activeIdx >= idx;
                return (
                  <div key={step.key} className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${
                        done
                          ? 'bg-[#0B1B2B] border-[#0B1B2B] text-white'
                          : 'bg-white border-black/15 text-slate-400'
                      }`}
                    >
                      {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </span>
                    <span className={`text-sm ${done ? 'font-semibold text-[#0B1B2B]' : 'text-slate-400'}`}>
                      {lang === 'bn' ? step.bn : step.en}
                    </span>
                  </div>
                );
              }
            )}
          </div>

          <div className="pt-4 border-t border-black/[0.06] space-y-2 text-sm text-slate-700">
            <div>
              <span className="font-medium text-[#0B1B2B]">Items:</span> {record.itemsSummary}
            </div>
            <div className="tabular-nums">
              <span className="font-medium text-[#0B1B2B]">Total:</span> {formatBDT(record.totalAmount)}
            </div>
            {record.rentalReturnDue && (
              <div>
                <span className="font-medium text-[#0B1B2B]">{t.track.returnDueLabel}:</span>{' '}
                {record.rentalReturnDue}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
