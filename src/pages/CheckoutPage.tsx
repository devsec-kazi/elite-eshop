import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Copy, Search, Tag } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { BUSINESS_CONFIG, formatBDT } from '../config/business';
import { SEED_COUPONS } from '../data/seedCatalog';
import { Coupon, PaymentMethod } from '../types/store';
import { OrderDispatchAnimation } from '../components/OrderDispatchAnimation';
import { ProductImage } from '../components/ProductImage';
import { SeoHead } from '../components/SeoHead';

const CHECKOUT_PREFS_KEY = 'elite_convocation_checkout_v1';

interface SavedPrefs {
  customerName: string;
  phone: string;
  district: string;
  address: string;
}

export const CheckoutPage: React.FC = () => {
  const { lang, cart, settings, user, clearCart, showToast } = useStore();

  const savedPrefs = useMemo<SavedPrefs>(() => {
    try {
      const raw = localStorage.getItem(CHECKOUT_PREFS_KEY);
      return raw
        ? (JSON.parse(raw) as SavedPrefs)
        : { customerName: '', phone: '', district: 'Dhaka', address: '' };
    } catch {
      return { customerName: '', phone: '', district: 'Dhaka', address: '' };
    }
  }, []);

  const [customerName, setCustomerName] = useState(savedPrefs.customerName || '');
  const [phone, setPhone] = useState(savedPrefs.phone || '');
  const [district, setDistrict] = useState(savedPrefs.district || 'Dhaka');
  const [districtOpen, setDistrictOpen] = useState(false);
  const [districtQuery, setDistrictQuery] = useState('');
  const [address, setAddress] = useState(savedPrefs.address || '');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentTxnId, setPaymentTxnId] = useState('');
  const [copiedWallet, setCopiedWallet] = useState(false);

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMsg, setCouponMsg] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<'form' | 'dispatching' | 'success'>('form');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [saveError, setSaveError] = useState('');
  const [placedOrderId, setPlacedOrderId] = useState('');
  const [placedTotal, setPlacedTotal] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        CHECKOUT_PREFS_KEY,
        JSON.stringify({ customerName, phone, district, address })
      );
    } catch {
      // Ignore storage errors
    }
  }, [customerName, phone, district, address]);

  const selectedDistrictObj = useMemo(
    () =>
      BUSINESS_CONFIG.districts.find((d) => d.name === district) ||
      BUSINESS_CONFIG.districts[0],
    [district]
  );

  const filteredDistricts = useMemo(() => {
    const q = districtQuery.trim().toLowerCase();
    if (!q) return BUSINESS_CONFIG.districts;
    return BUSINESS_CONFIG.districts.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.bn.includes(q) ||
        d.division.toLowerCase().includes(q)
    );
  }, [districtQuery]);

  const subtotal = useMemo(
    () => cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
    [cart]
  );
  const depositTotal = useMemo(
    () => cart.reduce((s, i) => s + (i.mode === 'rent' ? i.depositPerUnit * i.quantity : 0), 0),
    [cart]
  );

  const deliveryFee = useMemo(() => {
    if (cart.length === 0) return 0;
    if (subtotal >= settings.freeDeliveryThreshold) return 0;
    return selectedDistrictObj.isDhakaMetro
      ? settings.dhakaDeliveryFee
      : settings.outsideDhakaDeliveryFee;
  }, [cart.length, subtotal, settings, selectedDistrictObj]);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.minSubtotal && subtotal < appliedCoupon.minSubtotal) return 0;
    if (appliedCoupon.discountType === 'percent') {
      return Math.round((subtotal * appliedCoupon.value) / 100);
    }
    return Math.min(subtotal, appliedCoupon.value);
  }, [appliedCoupon, subtotal]);

  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryFee + depositTotal);
  const hasRental = cart.some((c) => c.mode === 'rent');

  const merchantNumber =
    paymentMethod === 'bkash' ? settings.bkashNumber : settings.nagadNumber;

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(merchantNumber);
      setCopiedWallet(true);
      setTimeout(() => setCopiedWallet(false), 1600);
    } catch {
      // Fallback ignored
    }
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    setCouponMsg('');
    if (!code) return;

    try {
      const snap = await getDoc(doc(db, 'coupons', code));
      if (snap.exists()) {
        const c = snap.data() as Coupon;
        if (c.active) {
          setAppliedCoupon(c);
          setCouponMsg(lang === 'bn' ? 'কুপন প্রয়োগ হয়েছে' : 'Coupon applied.');
          return;
        }
      }
    } catch {
      // Fallback to seeded coupons
    }

    const fallback = SEED_COUPONS.find((c) => c.code === code && c.active);
    if (fallback) {
      if (fallback.minSubtotal && subtotal < fallback.minSubtotal) {
        setCouponMsg(
          lang === 'bn'
            ? `সর্বনিম্ন ${formatBDT(fallback.minSubtotal)} অর্ডারে প্রযোজ্য।`
            : `Minimum subtotal ${formatBDT(fallback.minSubtotal)} required.`
        );
        return;
      }
      setAppliedCoupon(fallback);
      setCouponMsg(lang === 'bn' ? 'কুপন প্রয়োগ হয়েছে' : 'Coupon applied.');
    } else {
      setAppliedCoupon(null);
      setCouponMsg(lang === 'bn' ? 'সঠিক কুপন কোড নয়।' : 'Invalid coupon code.');
    }
  };

  const validate = () => {
    const next: Record<string, string> = {};
    const cleanPhone = phone.replace(/\D/g, '');

    if (customerName.trim().length < 2) {
      next.customerName = lang === 'bn' ? 'পূর্ণ নাম লিখুন।' : 'Enter your full name.';
    }
    if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
      next.phone =
        lang === 'bn'
          ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।'
          : 'Enter a valid 11-digit BD number (01XXXXXXXXX).';
    }
    if (address.trim().length < 5) {
      next.address = lang === 'bn' ? 'সম্পূর্ণ ঠিকানা লিখুন।' : 'Enter your full delivery address.';
    }
    if ((paymentMethod === 'bkash' || paymentMethod === 'nagad') && paymentTxnId.trim().length < 4) {
      next.paymentTxnId =
        lang === 'bn' ? 'ট্রানজেকশন আইডি লিখুন।' : 'Enter your transaction ID.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePlaceOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitLockRef.current || phase !== 'form') return;
    setSaveError('');
    if (!validate() || cart.length === 0) return;

    submitLockRef.current = true;
    setIsSubmitting(true);

    const cleanPhone = phone.replace(/\D/g, '');
    const orderId = `EC${Math.floor(100000 + Math.random() * 900000)}`;
    const trackingKey = `${orderId}_${cleanPhone}`;

    const rentalItem = cart.find((c) => c.mode === 'rent' && c.rentalEventDate);
    let rentalReturnDue = '';
    if (rentalItem?.rentalEventDate) {
      const dt = new Date(rentalItem.rentalEventDate);
      dt.setDate(dt.getDate() + (rentalItem.rentDays || 4));
      rentalReturnDue = dt.toISOString().split('T')[0];
    }

    const itemsSummary = cart
      .map((i) => `${i.nameEn} (${i.size}) x${i.quantity}`)
      .join(', ')
      .slice(0, 480);

    const paymentStatus = paymentMethod === 'cod' ? 'cod_due' : 'unverified';

    const orderDoc: Record<string, unknown> = {
      orderId,
      userId: user ? user.uid : null,
      customerName: customerName.trim().slice(0, 120),
      phone: cleanPhone.slice(0, 20),
      division: selectedDistrictObj.division,
      district: selectedDistrictObj.name,
      address: address.trim().slice(0, 400),
      items: cart.map((i) => ({
        productId: i.productId,
        nameEn: i.nameEn,
        mode: i.mode,
        color: i.colorNameEn,
        size: i.size,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        depositPerUnit: i.depositPerUnit,
      })),
      subtotal,
      deliveryFee,
      depositTotal,
      discountAmount,
      totalAmount,
      paymentMethod,
      paymentStatus,
      status: 'pending',
      hasRental,
      depositRefundStatus: hasRental ? 'held' : 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (notes.trim()) orderDoc.notes = notes.trim().slice(0, 500);
    if (appliedCoupon) orderDoc.couponCode = appliedCoupon.code;
    if (paymentTxnId.trim()) orderDoc.paymentTxnId = paymentTxnId.trim().slice(0, 80);
    if (rentalItem?.rentalEventDate) orderDoc.rentalEventDate = rentalItem.rentalEventDate;
    if (rentalReturnDue) orderDoc.rentalReturnDue = rentalReturnDue;

    const trackingDoc: Record<string, unknown> = {
      orderId,
      status: 'pending',
      paymentMethod,
      paymentStatus,
      totalAmount,
      hasRental,
      itemsSummary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (rentalReturnDue) trackingDoc.rentalReturnDue = rentalReturnDue;

    setPhase('dispatching');

    const savePromise = (async () => {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderDoc);
      batch.set(doc(db, 'orderTracking', trackingKey), trackingDoc);
      await batch.commit();
    })();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animWait = new Promise((res) => setTimeout(res, prefersReduced ? 500 : 5000));

    try {
      await Promise.all([savePromise, animWait]);
      setPlacedOrderId(orderId);
      setPlacedTotal(totalAmount);
      clearCart();
      setPhase('success');
      showToast(lang === 'bn' ? 'অর্ডার সফলভাবে সম্পন্ন হয়েছে' : 'Order placed successfully');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([40, 30, 60]);
      }
    } catch (err) {
      setPhase('form');
      try {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      } catch {
        setSaveError(
          lang === 'bn'
            ? 'অর্ডার সংরক্ষণ করা যায়নি। আপনার কার্ট অক্ষত আছে—আবার চেষ্টা করুন।'
            : 'Could not save your order. Your cart is safe—please tap Try again.'
        );
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (phase === 'dispatching') {
    return <OrderDispatchAnimation />;
  }

  if (phase === 'success') {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 text-center space-y-6">
        <SeoHead title="Order placed" description="Your Elite Convocation order has been placed." />
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="w-16 h-16 mx-auto rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-md"
        >
          <CheckCircle2 className="w-9 h-9" />
        </motion.div>

        <div className="space-y-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">
            {lang === 'bn' ? 'অর্ডার সফলভাবে সম্পন্ন হয়েছে' : 'Order placed successfully'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'bn' ? 'অর্ডার আইডি:' : 'Order ID:'}{' '}
            <strong className="font-mono text-[#0B1B2B]">{placedOrderId}</strong> ·{' '}
            {lang === 'bn' ? 'মোট:' : 'Total:'}{' '}
            <strong className="tabular-nums text-[#0B1B2B]">{formatBDT(placedTotal)}</strong>
          </p>
          <p className="text-xs text-slate-500">
            {selectedDistrictObj.isDhakaMetro
              ? lang === 'bn'
                ? 'সম্ভাব্য ডেলিভারি: ২৪ ঘণ্টা (ঢাকা)'
                : 'Estimated delivery: 24 hours (Dhaka)'
              : lang === 'bn'
                ? 'সম্ভাব্য ডেলিভারি: ৪৮–৭২ ঘণ্টা (ঢাকার বাইরে)'
                : 'Estimated delivery: 48–72 hours (Outside Dhaka)'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            to="/track"
            className="min-h-[44px] px-6 py-3 bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center active:scale-95 transition-transform"
          >
            {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track order'}
          </Link>
          <Link
            to="/shop"
            className="min-h-[44px] px-6 py-3 border border-black/15 text-[#0B1B2B] text-sm font-semibold rounded-lg inline-flex items-center justify-center active:scale-95 transition-transform"
          >
            {lang === 'bn' ? 'আরও পণ্য দেখুন' : 'Continue shopping'}
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <SeoHead title="Checkout" description="Checkout at Elite Convocation." />
        <h1 className="font-serif text-2xl font-semibold text-[#0B1B2B]">
          {lang === 'bn' ? 'আপনার কার্ট খালি' : 'Your cart is empty'}
        </h1>
        <Link
          to="/shop"
          className="inline-flex min-h-[44px] items-center px-6 py-2.5 bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg"
        >
          {lang === 'bn' ? 'শপ দেখুন' : 'Shop now'}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-32 md:pb-12">
      <SeoHead title="Checkout" description="Fast single-page guest checkout at Elite Convocation." />

      <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B] mb-6">
        {lang === 'bn' ? 'চেকআউট' : 'Checkout'}
      </h1>

      {saveError && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-red-800">{saveError}</p>
          <button
            type="button"
            onClick={() => void handlePlaceOrder()}
            className="min-h-[44px] px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg"
          >
            Try again
          </button>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Customer & Delivery Details */}
          <div className="bg-white border border-black/10 rounded-lg p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#0B1B2B]">
              {lang === 'bn' ? 'ডেলিভারির তথ্য' : 'Delivery details'}
            </h2>

            <div className="space-y-1">
              <label htmlFor="chk-name" className="block text-xs font-medium text-slate-700">
                {lang === 'bn' ? 'পূর্ণ নাম' : 'Full name'} *
              </label>
              <input
                id="chk-name"
                type="text"
                autoComplete="name"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setErrors((p) => ({ ...p, customerName: '' }));
                }}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-[#F4F4F5] border rounded-lg text-base sm:text-sm ${
                  errors.customerName ? 'border-red-600' : 'border-black/10'
                }`}
              />
              {errors.customerName && (
                <p className="text-xs text-red-700">{errors.customerName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="chk-phone" className="block text-xs font-medium text-slate-700">
                  {lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone number'} *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setErrors((p) => ({ ...p, phone: '' }));
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 bg-[#F4F4F5] border rounded-lg text-base sm:text-sm tabular-nums ${
                    errors.phone ? 'border-red-600' : 'border-black/10'
                  }`}
                />
                {errors.phone && <p className="text-xs text-red-700">{errors.phone}</p>}
              </div>

              {/* Searchable District Dropdown */}
              <div className="space-y-1 relative">
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'bn' ? 'জেলা' : 'District'} *
                </label>
                <button
                  type="button"
                  onClick={() => setDistrictOpen((v) => !v)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F4F4F5] border border-black/10 rounded-lg text-left text-base sm:text-sm flex items-center justify-between"
                >
                  <span>
                    {lang === 'bn' ? selectedDistrictObj.bn : selectedDistrictObj.name}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {selectedDistrictObj.isDhakaMetro
                      ? formatBDT(settings.dhakaDeliveryFee)
                      : formatBDT(settings.outsideDhakaDeliveryFee)}
                  </span>
                </button>

                {districtOpen && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-black/15 rounded-lg shadow-xl p-2 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoFocus
                        value={districtQuery}
                        onChange={(e) => setDistrictQuery(e.target.value)}
                        placeholder="Search district..."
                        className="w-full pl-8 pr-3 py-2 bg-[#F4F4F5] rounded-lg text-sm"
                      />
                    </div>
                    <div className="max-h-52 overflow-y-auto divide-y divide-black/[0.05]">
                      {filteredDistricts.map((d) => (
                        <button
                          key={d.name}
                          type="button"
                          onClick={() => {
                            setDistrict(d.name);
                            setDistrictOpen(false);
                            setDistrictQuery('');
                          }}
                          className="w-full min-h-[44px] px-3 py-2 text-left text-sm flex items-center justify-between hover:bg-[#F4F4F5]"
                        >
                          <span>{lang === 'bn' ? d.bn : d.name}</span>
                          <span className="text-xs text-slate-500">
                            {d.isDhakaMetro ? 'Dhaka' : d.division}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="chk-address" className="block text-xs font-medium text-slate-700">
                {lang === 'bn' ? 'সম্পূর্ণ ঠিকানা' : 'Full address'} *
              </label>
              <input
                id="chk-address"
                type="text"
                autoComplete="street-address"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setErrors((p) => ({ ...p, address: '' }));
                }}
                className={`w-full min-h-[44px] px-3.5 py-2.5 bg-[#F4F4F5] border rounded-lg text-base sm:text-sm ${
                  errors.address ? 'border-red-600' : 'border-black/10'
                }`}
              />
              {errors.address && <p className="text-xs text-red-700">{errors.address}</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="chk-note" className="block text-xs font-medium text-slate-700">
                {lang === 'bn' ? 'অতিরিক্ত নোট (ঐচ্ছিক)' : 'Note (optional)'}
              </label>
              <input
                id="chk-note"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F4F4F5] border border-black/10 rounded-lg text-base sm:text-sm"
              />
            </div>
          </div>

          {/* Large Tappable Payment Cards */}
          <div className="bg-white border border-black/10 rounded-lg p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#0B1B2B]">
              {lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { id: 'cod', label: lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on delivery' },
                  { id: 'bkash', label: 'bKash' },
                  { id: 'nagad', label: 'Nagad' },
                ] as const
              ).map((opt) => {
                const selected = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`min-h-[56px] p-4 rounded-lg border text-left transition-all active:scale-[0.97] flex items-center justify-between ${
                      selected
                        ? 'border-[#0B1B2B] bg-[#0B1B2B] text-white'
                        : 'border-black/15 bg-white text-[#0B1B2B] hover:border-[#0B1B2B]'
                    }`}
                  >
                    <span className="text-sm font-semibold">{opt.label}</span>
                    {selected && <Check className="w-4 h-4 text-[#C59B38]" />}
                  </button>
                );
              })}
            </div>

            {(paymentMethod === 'bkash' || paymentMethod === 'nagad') && (
              <div className="bg-[#F4F4F5] rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-700">
                    Send Money / Payment ({paymentMethod.toUpperCase()}):{' '}
                    <strong className="text-sm font-semibold tabular-nums text-[#0B1B2B] ml-1">
                      {merchantNumber}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber()}
                    className="min-h-[44px] px-3 py-1.5 bg-white border border-black/10 rounded-lg text-xs font-semibold text-[#0B1B2B] inline-flex items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedWallet ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="space-y-1">
                  <label htmlFor="chk-txn" className="block text-xs font-medium text-slate-700">
                    Transaction ID *
                  </label>
                  <input
                    id="chk-txn"
                    type="text"
                    value={paymentTxnId}
                    onChange={(e) => {
                      setPaymentTxnId(e.target.value);
                      setErrors((p) => ({ ...p, paymentTxnId: '' }));
                    }}
                    placeholder="e.g. 9K2A8X12PQ"
                    className={`w-full min-h-[44px] px-3.5 py-2.5 bg-white border rounded-lg text-base sm:text-sm ${
                      errors.paymentTxnId ? 'border-red-600' : 'border-black/15'
                    }`}
                  />
                  {errors.paymentTxnId && (
                    <p className="text-xs text-red-700">{errors.paymentTxnId}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Summary (Desktop) */}
        <div className="lg:col-span-5 bg-[#F4F4F5] rounded-lg p-5 sm:p-6 space-y-4">
          <h2 className="font-serif text-lg font-semibold text-[#0B1B2B]">
            {lang === 'bn' ? 'অর্ডার সারসংক্ষেপ' : 'Order summary'}
          </h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.cartKey} className="flex items-center gap-3 text-sm">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-white shrink-0">
                  <ProductImage src={item.image} alt={item.nameEn} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-[#0B1B2B] truncate">
                    {lang === 'bn' ? item.nameBn : item.nameEn}
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.mode === 'rent' ? 'Rent' : 'Buy'} · {item.size} × {item.quantity}
                  </div>
                </div>
                <span className="font-semibold tabular-nums text-[#0B1B2B]">
                  {formatBDT(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Collapsed "Have a coupon?" link */}
          <div className="pt-2 border-t border-black/10">
            {!couponOpen ? (
              <button
                type="button"
                onClick={() => setCouponOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E7822] hover:underline py-1"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'কুপন কোড আছে?' : 'Have a coupon?'}</span>
              </button>
            ) : (
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="CONVO2026"
                    className="flex-1 min-h-[44px] px-3 bg-white border border-black/15 rounded-lg text-sm uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyCoupon()}
                    className="min-h-[44px] px-4 bg-[#0B1B2B] text-white text-xs font-semibold rounded-lg"
                  >
                    {lang === 'bn' ? 'প্রয়োগ করুন' : 'Apply'}
                  </button>
                </div>
                {couponMsg && <p className="text-xs text-slate-700">{couponMsg}</p>}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-black/10 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
              <span className="font-semibold tabular-nums text-[#0B1B2B]">{formatBDT(subtotal)}</span>
            </div>
            {depositTotal > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>{lang === 'bn' ? 'ফেরতযোগ্য জামানত' : 'Refundable deposit'}</span>
                <span className="font-semibold tabular-nums text-[#0B1B2B]">
                  {formatBDT(depositTotal)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>
                {lang === 'bn' ? 'ডেলিভারি' : 'Delivery'} (
                {selectedDistrictObj.isDhakaMetro
                  ? lang === 'bn'
                    ? 'ঢাকা'
                    : 'Dhaka'
                  : lang === 'bn'
                    ? 'ঢাকার বাইরে'
                    : 'Outside Dhaka'}
                )
              </span>
              <span className="font-semibold tabular-nums text-[#0B1B2B]">
                {deliveryFee === 0 ? (lang === 'bn' ? 'ফ্রি' : 'Free') : formatBDT(deliveryFee)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span>{lang === 'bn' ? 'ছাড়' : 'Discount'}</span>
                <span className="font-semibold tabular-nums">-{formatBDT(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-black/10 text-base font-semibold text-[#0B1B2B]">
              <span>{lang === 'bn' ? 'সর্বমোট' : 'Total'}</span>
              <span className="tabular-nums">{formatBDT(totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="hidden md:flex w-full min-h-[48px] items-center justify-center bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg hover:bg-[#132A42] active:scale-[0.97] transition-transform disabled:opacity-60 disabled:pointer-events-none"
          >
            {lang === 'bn' ? 'অর্ডার সম্পন্ন করুন' : 'Place order'}
          </button>
        </div>

        {/* Sticky Mobile Bottom Order Summary Bar */}
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-black/10 px-4 py-3 pb-safe flex items-center justify-between gap-4 shadow-lg">
          <div>
            <div className="text-xs text-slate-500">{lang === 'bn' ? 'সর্বমোট' : 'Total'}</div>
            <div className="text-lg font-semibold tabular-nums text-[#0B1B2B]">
              {formatBDT(totalAmount)}
            </div>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[48px] flex-1 max-w-[200px] bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg active:scale-95 transition-transform disabled:opacity-60 disabled:pointer-events-none"
          >
            {lang === 'bn' ? 'অর্ডার সম্পন্ন করুন' : 'Place order'}
          </button>
        </div>
      </form>
    </div>
  );
};
