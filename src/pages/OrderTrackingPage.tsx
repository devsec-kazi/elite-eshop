import React, { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { BadgeCheck, Check, Clock3, PackageCheck, PackageOpen, Search, Truck, XCircle } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { buildWhatsAppLink, formatBDT } from '../config/business';
import { OrderStatus, OrderTrackingRecord } from '../types/store';
import { SeoHead } from '../components/SeoHead';

const STATUS_STEPS: { key: OrderStatus; en: string; bn: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'pending', en: 'Pending', bn: 'অপেক্ষমাণ', icon: Clock3 },
  { key: 'confirmed', en: 'Confirmed', bn: 'নিশ্চিত', icon: BadgeCheck },
  { key: 'preparing', en: 'Preparing', bn: 'প্রস্তুত হচ্ছে', icon: PackageOpen },
  { key: 'shipped', en: 'Shipped', bn: 'পাঠানো হয়েছে', icon: Truck },
  { key: 'delivered', en: 'Delivered', bn: 'ডেলিভারি সম্পন্ন', icon: PackageCheck },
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
      if (snap.exists()) setRecord(snap.data() as OrderTrackingRecord);
    } catch (err) {
      try { handleFirestoreError(err, OperationType.GET, `orderTracking/${trackingKey}`); } catch { setRecord(null); }
    } finally { setLoading(false); }
  };

  const stepIndex = record ? STATUS_STEPS.findIndex((step) => step.key === record.status) : -1;
  const isCancelled = record?.status === 'cancelled';
  const isReturned = record?.status === 'returned';
  const visibleSteps = STATUS_STEPS;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <SeoHead title={t.track.title} description="Track your Elite Convocation order status using your Order ID and phone number." />
      <div className="space-y-2 border-b border-[#eadde0] pb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7b1e2b]">Delivery updates</p>
        <h1 className="font-serif text-3xl font-semibold text-[#54131e]">{t.track.title}</h1>
        <p className="text-sm text-slate-600">{t.track.subtitle}</p>
      </div>

      <form onSubmit={handleTrack} className="space-y-5 rounded-2xl border border-[#eadde0] bg-white p-5 shadow-sm sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="track-order" className="block text-xs font-medium text-slate-700">{t.track.orderIdLabel}</label>
            <input id="track-order" type="text" required value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder={t.track.orderIdPlaceholder} className="w-full rounded-xl border border-[#eadde0] bg-[#fffafa] px-3.5 py-3 font-mono text-sm uppercase focus:border-[#7b1e2b]" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="track-phone" className="block text-xs font-medium text-slate-700">{t.track.phoneLabel}</label>
            <input id="track-phone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t.track.phonePlaceholder} className="w-full rounded-xl border border-[#eadde0] bg-[#fffafa] px-3.5 py-3 text-sm tabular-nums focus:border-[#7b1e2b]" />
          </div>
        </div>
        <button type="submit" disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-[#6f1725] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#54131e] disabled:opacity-60">
          <Search className="h-4 w-4" /><span>{loading ? 'Checking...' : t.track.submit}</span>
        </button>
      </form>

      {searched && !loading && !record && (
        <div className="space-y-4 rounded-2xl border border-[#eadde0] bg-white p-6">
          <p className="text-sm text-slate-700">{t.track.notFound}</p>
          <a href={buildWhatsAppLink(`Hello Elite Convocation, I want to check order ${orderId} for phone ${phone}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-[#6f1725] px-4 py-2.5 text-xs font-semibold text-white">Need help? Contact us</a>
        </div>
      )}

      {record && (
        <section className="space-y-6 rounded-2xl border border-[#eadde0] bg-white p-5 shadow-sm sm:p-8" aria-label="Order status details">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f1e7e9] pb-4">
            <div><div className="text-xs text-slate-500">{t.track.orderIdLabel}</div><div className="font-mono text-lg font-semibold text-[#54131e]">{record.orderId}</div></div>
            <div className="text-left sm:text-right"><div className="text-xs text-slate-500">{t.track.paymentLabel}</div><div className="text-sm font-medium uppercase text-[#54131e]">{record.paymentMethod} · {record.paymentStatus.replace('_', ' ')}</div></div>
          </div>

          {isCancelled ? (
            <div className="flex items-start gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
              <XCircle className="mt-0.5 h-6 w-6 shrink-0" />
              <div><p className="font-semibold">{lang === 'bn' ? 'অর্ডারটি বাতিল হয়েছে' : 'This order was cancelled'}</p><p className="mt-1 text-sm">{lang === 'bn' ? 'আরও তথ্যের জন্য আমাদের সাথে যোগাযোগ করুন।' : 'Contact our team if you need more information.'}</p></div>
            </div>
          ) : (
            <div>
              <h2 className="mb-5 font-semibold text-[#54131e]">{lang === 'bn' ? 'অর্ডারের অগ্রগতি' : 'Order progress'}</h2>
              <ol className="grid grid-cols-5 gap-1 sm:gap-2">
                {visibleSteps.map((step, index) => {
                  const done = isReturned || stepIndex >= index;
                  const current = !isReturned && stepIndex === index;
                  const Icon = step.icon;
                  return (
                    <li key={step.key} className="relative flex flex-col items-center text-center">
                      {index < visibleSteps.length - 1 && <span aria-hidden="true" className={`absolute left-1/2 top-5 h-0.5 w-full ${done && (isReturned || stepIndex > index) ? 'bg-[#7b1e2b]' : 'bg-[#eadde0]'}`} />}
                      <span className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 ${done ? 'border-[#7b1e2b] bg-[#7b1e2b] text-white' : 'border-[#eadde0] bg-white text-slate-400'} ${current ? 'ring-4 ring-[#f8ecee]' : ''}`}>
                        {done && !current ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                      </span>
                      <span className={`mt-2 text-[10px] leading-tight sm:text-xs ${done ? 'font-semibold text-[#54131e]' : 'text-slate-400'}`}>{lang === 'bn' ? step.bn : step.en}</span>
                    </li>
                  );
                })}
              </ol>
              {isReturned && record.hasRental && <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#eadde0] bg-[#fffafa] p-3 text-sm text-[#54131e]"><PackageCheck className="h-5 w-5 shrink-0 text-[#7b1e2b]" /><span>{lang === 'bn' ? 'ভাড়ার পণ্য ফেরত গৃহীত হয়েছে' : 'Rental item returned and received'}</span></div>}
            </div>
          )}

          <div className="space-y-2 border-t border-[#f1e7e9] pt-4 text-sm text-slate-700">
            <div><span className="font-medium text-[#54131e]">Items:</span> {record.itemsSummary}</div>
            <div className="tabular-nums"><span className="font-medium text-[#54131e]">Total:</span> {formatBDT(record.totalAmount)}</div>
            {record.rentalReturnDue && <div><span className="font-medium text-[#54131e]">{t.track.returnDueLabel}:</span> {record.rentalReturnDue}</div>}
          </div>
        </section>
      )}
    </div>
  );
};
