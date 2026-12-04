import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAdmin } from '../context/AdminContext';
import { Coupon } from '../../types/store';
import { SEED_COUPONS } from '../../data/seedCatalog';
import { formatBDT } from '../../config/business';

const CATEGORY_OPTIONS = [
  { id: 'complete_set', label: 'Complete Sets' },
  { id: 'gown', label: 'Gowns' },
  { id: 'cap', label: 'Caps & Tams' },
  { id: 'hood_stole', label: 'Hoods & Stoles' },
  { id: 'custom', label: 'Custom Crest' },
  { id: 'accessory', label: 'Accessories' },
];

export const CouponsAdminPage: React.FC = () => {
  const { notify, recordAudit } = useAdmin();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    discountType: 'percent' as 'percent' | 'fixed',
    value: '10',
    minSubtotal: '1500',
    expiresAt: '',
    usageLimit: '100',
    perCustomerLimit: '1',
    allowedCategories: [] as string[],
    descriptionEn: '',
    active: true,
  });

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'coupons'));
      const list = snap.empty
        ? SEED_COUPONS
        : snap.docs.map((d) => d.data() as Coupon);
      setCoupons(list);
    } catch {
      notify('Failed to load coupons.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCoupons();
  }, []);

  const openCreate = () => {
    setEditingCode(null);
    setForm({
      code: '',
      discountType: 'percent',
      value: '10',
      minSubtotal: '1500',
      expiresAt: '',
      usageLimit: '100',
      perCustomerLimit: '1',
      allowedCategories: [],
      descriptionEn: '',
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditingCode(c.code);
    setForm({
      code: c.code,
      discountType: c.discountType,
      value: String(c.value),
      minSubtotal: c.minSubtotal !== undefined ? String(c.minSubtotal) : '',
      expiresAt: c.expiresAt || '',
      usageLimit: c.usageLimit !== undefined ? String(c.usageLimit) : '',
      perCustomerLimit: c.perCustomerLimit !== undefined ? String(c.perCustomerLimit) : '',
      allowedCategories: c.allowedCategories || [],
      descriptionEn: c.descriptionEn || '',
      active: c.active,
    });
    setModalOpen(true);
  };

  const toggleCategory = (catId: string) => {
    setForm((f) => ({
      ...f,
      allowedCategories: f.allowedCategories.includes(catId)
        ? f.allowedCategories.filter((c) => c !== catId)
        : [...f.allowedCategories, catId],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = (editingCode || form.code)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const numericVal = Number(form.value);
    if (!code || code.length < 2 || Number.isNaN(numericVal) || numericVal <= 0) {
      notify('Enter a valid code (letters/numbers) and positive value.', 'error');
      return;
    }

    setSaving(true);
    try {
      const existing = coupons.find((c) => c.code === code);
      const payload: Record<string, unknown> = {
        code,
        discountType: form.discountType,
        value: numericVal,
        usedCount: existing?.usedCount ?? 0,
        active: form.active,
        updatedAt: serverTimestamp(),
      };
      if (form.minSubtotal && Number(form.minSubtotal) >= 0) {
        payload.minSubtotal = Number(form.minSubtotal);
      }
      if (form.expiresAt) payload.expiresAt = form.expiresAt;
      if (form.usageLimit && Number(form.usageLimit) >= 0) {
        payload.usageLimit = Number(form.usageLimit);
      }
      if (form.perCustomerLimit && Number(form.perCustomerLimit) >= 0) {
        payload.perCustomerLimit = Number(form.perCustomerLimit);
      }
      if (form.allowedCategories.length > 0) {
        payload.allowedCategories = form.allowedCategories;
      }
      if (form.descriptionEn.trim()) {
        payload.descriptionEn = form.descriptionEn.trim().slice(0, 160);
      }

      await setDoc(doc(db, 'coupons', code), payload);
      recordAudit(
        editingCode ? 'coupon_update' : 'coupon_create',
        'coupon',
        code,
        `${editingCode ? 'Updated' : 'Created'} coupon ${code}`
      );
      setModalOpen(false);
      await loadCoupons();
      notify(`Coupon ${code} saved`);
    } catch {
      notify('Could not save coupon.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: Coupon) => {
    try {
      const nextActive = !c.active;
      const payload: Record<string, unknown> = {
        code: c.code,
        discountType: c.discountType,
        value: c.value,
        usedCount: c.usedCount ?? 0,
        active: nextActive,
        updatedAt: serverTimestamp(),
      };
      if (c.minSubtotal !== undefined) payload.minSubtotal = c.minSubtotal;
      if (c.expiresAt) payload.expiresAt = c.expiresAt;
      if (c.usageLimit !== undefined) payload.usageLimit = c.usageLimit;
      if (c.perCustomerLimit !== undefined) payload.perCustomerLimit = c.perCustomerLimit;
      if (c.allowedCategories?.length) payload.allowedCategories = c.allowedCategories;
      if (c.descriptionEn) payload.descriptionEn = c.descriptionEn;

      await setDoc(doc(db, 'coupons', c.code), payload);
      setCoupons((prev) => prev.map((x) => (x.code === c.code ? { ...x, active: nextActive } : x)));
      notify(`${c.code} ${nextActive ? 'enabled' : 'disabled'}`);
    } catch {
      notify('Could not toggle coupon.', 'error');
    }
  };

  const handleDelete = async (c: Coupon) => {
    try {
      await deleteDoc(doc(db, 'coupons', c.code));
      setCoupons((prev) => prev.filter((x) => x.code !== c.code));
      recordAudit('coupon_delete', 'coupon', c.code, `Deleted coupon ${c.code}`);
      notify(`Deleted ${c.code}`);
    } catch {
      notify('Could not delete coupon.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            Coupons & Promo Codes
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure percentage or flat ৳ discounts, minimum order caps, and usage limits.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold shadow-md hover:brightness-105 transition"
        >
          <Plus className="w-4 h-4" />
          Create Coupon
        </button>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 rounded-[20px] bg-white dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {coupons.map((c) => (
            <div
              key={c.code}
              className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 border border-slate-200/80 dark:border-white/10 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0b1630] text-[#f5d77a] font-mono text-sm font-bold tracking-wider">
                    <Tag className="w-3.5 h-3.5" />
                    {c.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleActive(c)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      c.active
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                    }`}
                  >
                    {c.active ? 'Active' : 'Paused'}
                  </button>
                </div>

                <p className="text-xl font-bold text-[#0b1630] dark:text-white">
                  {c.discountType === 'percent' ? `${c.value}% OFF` : `${formatBDT(c.value)} OFF`}
                </p>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                  <p>
                    Min order: {c.minSubtotal ? formatBDT(c.minSubtotal) : 'None'} • Used:{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {c.usedCount ?? 0}
                    </span>
                    {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                  </p>
                  {c.expiresAt && <p>Expires: {c.expiresAt}</p>}
                  {c.allowedCategories && c.allowedCategories.length > 0 && (
                    <p>Categories: {c.allowedCategories.join(', ')}</p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(c)}
                  className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b1630] rounded-[20px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
              <h2 className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
                {editingCode ? `Edit ${editingCode}` : 'Create Promo Code'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingCode)}
                    value={form.code}
                    onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                    placeholder="CONVO2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-mono uppercase disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, discountType: e.target.value as 'percent' | 'fixed' }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (৳)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Value ({form.discountType === 'percent' ? '%' : '৳'}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.value}
                    onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Minimum Order (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.minSubtotal}
                    onChange={(e) => setForm((f) => ({ ...f, minSubtotal: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Total Uses
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.usageLimit}
                    onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Per Customer
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.perCustomerLimit}
                    onChange={(e) => setForm((f) => ({ ...f, perCustomerLimit: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Restrict to Categories (optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_OPTIONS.map((cat) => {
                    const checked = form.allowedCategories.includes(cat.id);
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => toggleCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          checked
                            ? 'bg-[#0b1630] text-[#f5d77a] border-[#d4af37]'
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#d4af37]"
                />
                <span>Coupon active immediately</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold"
                >
                  {saving ? 'Saving...' : 'Save Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
