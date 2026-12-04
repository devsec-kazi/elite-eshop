import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { LogOut, User as UserIcon } from 'lucide-react';
import { db, handleFirestoreError, logoutUser, OperationType, signInWithGoogle } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { BUSINESS_CONFIG, formatBDT } from '../config/business';
import { SeoHead } from '../components/SeoHead';

interface OrderSummary {
  orderId: string;
  status: string;
  totalAmount: number;
  paymentMethod: string;
  hasRental: boolean;
}

export const AccountPage: React.FC = () => {
  const { lang, user, authReady, isAdmin } = useStore();
  const t = getCopy(lang);

  const [phone, setPhone] = useState('');
  const [division, setDivision] = useState('Dhaka');
  const [district, setDistrict] = useState('Dhaka');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [orders, setOrders] = useState<OrderSummary[]>([]);

  useEffect(() => {
    if (!authReady || !user) return;

    async function loadAccount() {
      if (!user) return;
      try {
        const privSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'profile'));
        if (privSnap.exists()) {
          const d = privSnap.data();
          setPhone((d.phone as string) || '');
          setDivision((d.division as string) || 'Dhaka');
          setDistrict((d.district as string) || 'Dhaka');
          setAddress((d.address as string) || '');
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}/private/profile`);
        } catch {
          // Ignore initial missing profile
        }
      }

      try {
        const ordSnap = await getDocs(
          query(
            collection(db, 'orders'),
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc')
          )
        );
        setOrders(ordSnap.docs.map((d) => d.data() as OrderSummary));
      } catch {
        setOrders([]);
      }
    }
    void loadAccount();
  }, [authReady, user]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSavedMsg(false);

    try {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          uid: user.uid,
          displayName: (user.displayName || 'Graduate').slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'users', user.uid, 'private', 'profile'),
        {
          email: (user.email || '').slice(0, 160),
          phone: phone.trim().slice(0, 20),
          division: division.slice(0, 60),
          district: district.trim().slice(0, 60),
          address: address.trim().slice(0, 400),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSavedMsg(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/private/profile`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SeoHead
        title={t.account.title}
        description="Manage your Elite Convocation saved delivery address and view order history."
      />

      <div className="space-y-2 border-b border-black/[0.08] pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#0B1B2B]">{t.account.title}</h1>
        <p className="text-sm text-slate-600">{t.account.subtitle}</p>
      </div>

      {!authReady ? (
        <div className="p-8 bg-white border border-black/[0.08] rounded-xl text-sm text-slate-500">
          Loading account...
        </div>
      ) : !user ? (
        <div className="bg-white border border-black/[0.08] rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#0B1B2B]">
            <UserIcon className="w-6 h-6 text-[#C59B38]" />
            <h2 className="font-serif text-xl font-semibold">Sign in to your account</h2>
          </div>
          <p className="text-sm text-slate-600 max-w-xl leading-relaxed">{t.account.subtitle}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-5 py-2.5 bg-[#0B1B2B] text-white text-sm font-medium rounded-lg hover:bg-[#132A42] transition-colors"
            >
              {t.account.signInGoogle}
            </button>
            <Link
              to="/track"
              className="px-5 py-2.5 border border-black/15 text-[#0B1B2B] text-sm font-medium rounded-lg hover:border-[#0B1B2B]"
            >
              {t.nav.track}
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="bg-white border border-black/[0.08] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-[#0B1B2B]">{user.displayName || 'Graduate'}</div>
              <div className="text-xs text-slate-500">{user.email}</div>
              {isAdmin && (
                <div className="text-xs font-medium text-[#9E7822] mt-1">Store Administrator</div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="px-4 py-2 bg-[#0B1B2B] text-white rounded-lg text-xs font-medium hover:bg-[#132A42]"
                >
                  Open Admin Panel
                </Link>
              )}
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="inline-flex items-center gap-2 px-4 py-2 border border-black/15 rounded-lg text-xs font-medium text-slate-700 hover:text-[#0B1B2B]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.account.signOut}</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSaveAddress}
            className="bg-white border border-black/[0.08] rounded-xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="font-serif text-xl font-semibold text-[#0B1B2B]">
              Saved Delivery Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Division</label>
                <select
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
                >
                  {BUSINESS_CONFIG.divisions.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
                />
              </div>
              <div className="sm:col-span-3 space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Street Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-[#0B1B2B] text-white text-sm font-medium rounded-lg hover:bg-[#132A42]"
              >
                {saving ? 'Saving...' : 'Save delivery details'}
              </button>
              {savedMsg && <span className="text-xs text-[#15803D] font-medium">Saved.</span>}
            </div>
          </form>

          <div className="bg-white border border-black/[0.08] rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#0B1B2B]">{t.account.orderHistory}</h2>
            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">{t.account.noOrders}</p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {orders.map((ord) => (
                  <div key={ord.orderId} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-mono font-semibold text-[#0B1B2B]">{ord.orderId}</span>
                      <span className="text-xs text-slate-500 ml-3 capitalize">{ord.status}</span>
                    </div>
                    <span className="font-semibold tabular-nums">{formatBDT(ord.totalAmount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
