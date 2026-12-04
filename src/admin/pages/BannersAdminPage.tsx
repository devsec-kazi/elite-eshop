import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  ImagePlus,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { Banner } from '../../types/store';
import { SEED_BANNERS } from '../../data/seedCatalog';
import { uploadCompressedWebP } from '../utils/imageCompress';

export const BannersAdminPage: React.FC = () => {
  const { reloadCatalog } = useStore();
  const { notify, recordAudit } = useAdmin();

  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  // Live preview state
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

  // Form modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [uploadDeskPct, setUploadDeskPct] = useState<number | null>(null);
  const [uploadMobPct, setUploadMobPct] = useState<number | null>(null);
  const [form, setForm] = useState({
    id: '',
    titleEn: '',
    titleBn: '',
    imageUrl: '',
    mobileImageUrl: '',
    linkUrl: '/shop',
    ctaLabelEn: 'Shop now',
    ctaLabelBn: 'এখনই দেখুন',
    startDate: '',
    endDate: '',
    active: true,
  });

  const loadBanners = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'banners'));
      const list = snap.empty
        ? SEED_BANNERS
        : snap.docs.map((d) => d.data() as Banner);
      list.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      setBanners(list);
    } catch {
      notify('Failed to load banners.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBanners();
  }, []);

  const activePreviewSlides = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return banners.filter((b) => {
      if (!b.active) return false;
      if (b.startDate && b.startDate > today) return false;
      if (b.endDate && b.endDate < today) return false;
      return true;
    });
  }, [banners]);

  useEffect(() => {
    if (previewIdx >= activePreviewSlides.length && activePreviewSlides.length > 0) {
      setPreviewIdx(0);
    }
  }, [activePreviewSlides.length, previewIdx]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      id: `banner_${Date.now()}`,
      titleEn: '',
      titleBn: '',
      imageUrl: '',
      mobileImageUrl: '',
      linkUrl: '/shop',
      ctaLabelEn: 'Shop now',
      ctaLabelBn: 'এখনই দেখুন',
      startDate: '',
      endDate: '',
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (b: Banner) => {
    setEditing(b);
    setForm({
      id: b.id,
      titleEn: b.titleEn || '',
      titleBn: b.titleBn || '',
      imageUrl: b.imageUrl || '',
      mobileImageUrl: b.mobileImageUrl || '',
      linkUrl: b.linkUrl || '/shop',
      ctaLabelEn: b.ctaLabelEn || 'Shop now',
      ctaLabelBn: b.ctaLabelBn || 'এখনই দেখুন',
      startDate: b.startDate || '',
      endDate: b.endDate || '',
      active: b.active,
    });
    setModalOpen(true);
  };

  const handleUpload = async (target: 'desktop' | 'mobile', file?: File) => {
    if (!file) return;
    const setPct = target === 'desktop' ? setUploadDeskPct : setUploadMobPct;
    try {
      setPct(5);
      const { url, sizeKB } = await uploadCompressedWebP(file, 'banners', setPct);
      setForm((f) =>
        target === 'desktop' ? { ...f, imageUrl: url } : { ...f, mobileImageUrl: url }
      );
      notify(`Uploaded WebP (${sizeKB} KB)`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setPct(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      notify('Desktop image is required.', 'error');
      return;
    }
    const cleanId = (editing ? editing.id : form.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        id: cleanId,
        titleEn: form.titleEn.trim().slice(0, 160),
        titleBn: form.titleBn.trim().slice(0, 200),
        imageUrl: form.imageUrl.trim().slice(0, 500),
        linkUrl: (form.linkUrl.trim() || '/shop').slice(0, 300),
        displayOrder: editing ? editing.displayOrder : banners.length + 1,
        active: form.active,
        updatedAt: serverTimestamp(),
      };
      if (form.mobileImageUrl.trim()) payload.mobileImageUrl = form.mobileImageUrl.trim().slice(0, 500);
      if (form.ctaLabelEn.trim()) payload.ctaLabelEn = form.ctaLabelEn.trim().slice(0, 40);
      if (form.ctaLabelBn.trim()) payload.ctaLabelBn = form.ctaLabelBn.trim().slice(0, 60);
      if (form.startDate.trim()) payload.startDate = form.startDate.trim();
      if (form.endDate.trim()) payload.endDate = form.endDate.trim();

      await setDoc(doc(db, 'banners', cleanId), payload);
      recordAudit(
        editing ? 'banner_update' : 'banner_create',
        'banner',
        cleanId,
        `${editing ? 'Updated' : 'Created'} hero slide "${form.titleEn || cleanId}"`
      );
      setModalOpen(false);
      await loadBanners();
      await reloadCatalog();
      notify('Hero slide saved');
    } catch {
      notify('Failed to save slide.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: Banner) => {
    try {
      await deleteDoc(doc(db, 'banners', b.id));
      recordAudit('banner_delete', 'banner', b.id, `Deleted hero slide "${b.titleEn}"`);
      setBanners((prev) => prev.filter((x) => x.id !== b.id));
      await reloadCatalog();
      notify('Slide deleted');
    } catch {
      notify('Could not delete slide.', 'error');
    }
  };

  const toggleActive = async (b: Banner) => {
    const nextActive = !b.active;
    const payload: Record<string, unknown> = {
      id: b.id,
      titleEn: b.titleEn || '',
      titleBn: b.titleBn || '',
      imageUrl: b.imageUrl,
      linkUrl: b.linkUrl || '/shop',
      displayOrder: b.displayOrder,
      active: nextActive,
      updatedAt: serverTimestamp(),
    };
    if (b.mobileImageUrl) payload.mobileImageUrl = b.mobileImageUrl;
    if (b.ctaLabelEn) payload.ctaLabelEn = b.ctaLabelEn;
    if (b.ctaLabelBn) payload.ctaLabelBn = b.ctaLabelBn;
    if (b.startDate) payload.startDate = b.startDate;
    if (b.endDate) payload.endDate = b.endDate;

    try {
      await setDoc(doc(db, 'banners', b.id), payload);
      setBanners((prev) => prev.map((x) => (x.id === b.id ? { ...x, active: nextActive } : x)));
      await reloadCatalog();
      notify(nextActive ? 'Slide activated' : 'Slide hidden');
    } catch {
      notify('Failed to update slide.', 'error');
    }
  };

  const persistOrder = async (next: Banner[]) => {
    const ordered = next.map((b, i) => ({ ...b, displayOrder: i + 1 }));
    setBanners(ordered);
    try {
      const batch = writeBatch(db);
      for (const b of ordered) {
        const payload: Record<string, unknown> = {
          id: b.id,
          titleEn: b.titleEn || '',
          titleBn: b.titleBn || '',
          imageUrl: b.imageUrl,
          linkUrl: b.linkUrl || '/shop',
          displayOrder: b.displayOrder,
          active: b.active,
          updatedAt: serverTimestamp(),
        };
        if (b.mobileImageUrl) payload.mobileImageUrl = b.mobileImageUrl;
        if (b.ctaLabelEn) payload.ctaLabelEn = b.ctaLabelEn;
        if (b.ctaLabelBn) payload.ctaLabelBn = b.ctaLabelBn;
        if (b.startDate) payload.startDate = b.startDate;
        if (b.endDate) payload.endDate = b.endDate;
        batch.set(doc(db, 'banners', b.id), payload);
      }
      await batch.commit();
      await reloadCatalog();
      notify('Slide order updated');
    } catch {
      notify('Could not reorder slides.', 'error');
    }
  };

  const previewSlide = activePreviewSlides[previewIdx];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            Banners & Hero Slider
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage homepage slider images (16:6 desktop / 4:3 mobile), schedules, and slide order.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold shadow-md hover:brightness-105 transition"
        >
          <Plus className="w-4 h-4" />
          Add Slide
        </button>
      </div>

      {/* Live Homepage Slider Preview */}
      <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0b1630] dark:text-white">
              Live Homepage Slider Preview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {activePreviewSlides.length} active & scheduled slide(s) (max 5 shown on storefront).
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/10">
            <button
              type="button"
              onClick={() => setPreviewMode('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                previewMode === 'desktop'
                  ? 'bg-white dark:bg-[#0b1630] text-[#0b1630] dark:text-[#f5d77a] shadow-sm'
                  : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              16:6 Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                previewMode === 'mobile'
                  ? 'bg-white dark:bg-[#0b1630] text-[#0b1630] dark:text-[#f5d77a] shadow-sm'
                  : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              4:3 Mobile
            </button>
          </div>
        </div>

        {previewSlide ? (
          <div
            className={`relative mx-auto overflow-hidden rounded-2xl bg-[#0B1B2B] ${
              previewMode === 'mobile' ? 'max-w-xs aspect-[4/3]' : 'w-full aspect-[16/6]'
            }`}
          >
            <img
              src={
                previewMode === 'mobile' && previewSlide.mobileImageUrl
                  ? previewSlide.mobileImageUrl
                  : previewSlide.imageUrl
              }
              alt={previewSlide.titleEn}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-col items-start gap-2.5">
              {previewSlide.titleEn && (
                <p className="font-serif text-lg sm:text-2xl font-semibold text-white">
                  {previewSlide.titleEn}
                </p>
              )}
              <span className="inline-flex items-center px-4 py-1.5 bg-[#C59B38] text-[#0B1B2B] text-xs font-semibold rounded-lg">
                {previewSlide.ctaLabelEn || 'Shop now'}
              </span>
            </div>

            {activePreviewSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIdx(
                      (i) => (i - 1 + activePreviewSlides.length) % activePreviewSlides.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/75"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIdx((i) => (i + 1) % activePreviewSlides.length)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/75"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="h-40 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 flex items-center justify-center text-sm text-slate-400">
            No active slides scheduled for today.
          </div>
        )}
      </div>

      {/* Slides list (Drag to reorder) */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-[20px] bg-white dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {banners.map((b, idx) => (
            <div
              key={b.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx === null || dragIdx === idx) return;
                const copy = [...banners];
                const [moved] = copy.splice(dragIdx, 1);
                copy.splice(idx, 0, moved);
                setDragIdx(null);
                void persistOrder(copy);
              }}
              className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] border border-slate-200/80 dark:border-white/10 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="cursor-grab text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0">
                  <GripVertical className="w-5 h-5" />
                </div>
                <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <img
                  src={b.imageUrl}
                  alt={b.titleEn}
                  className="w-28 h-14 object-cover rounded-xl bg-slate-100 shrink-0 border border-slate-200 dark:border-white/10"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#0b1630] dark:text-white truncate">
                    {b.titleEn || '(Image-only slide)'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Link: {b.linkUrl}
                    {(b.startDate || b.endDate) &&
                      ` • Schedule: ${b.startDate || 'Now'} → ${b.endDate || 'Ongoing'}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => toggleActive(b)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    b.active
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {b.active ? 'Active' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(b)}
                  className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                  title="Edit"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b)}
                  className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b1630] rounded-[20px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
              <h2 className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
                {editing ? 'Edit Hero Slide' : 'New Hero Slide'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Short Headline (EN, max 5 words)
                  </label>
                  <input
                    type="text"
                    value={form.titleEn}
                    onChange={(e) => setForm((f) => ({ ...f, titleEn: e.target.value }))}
                    placeholder="Convocation Regalia 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Short Headline (BN)
                  </label>
                  <input
                    type="text"
                    value={form.titleBn}
                    onChange={(e) => setForm((f) => ({ ...f, titleBn: e.target.value }))}
                    placeholder="সমাবর্তন রেগালিয়া ২০২৬"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-['Anek_Bangla']"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Desktop Banner Image (16:6 WebP) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={form.imageUrl}
                    onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                    placeholder="https://..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                  <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    {uploadDeskPct !== null ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUpload('desktop', e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mobile Image Override (Optional 4:3 WebP)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.mobileImageUrl}
                    onChange={(e) => setForm((f) => ({ ...f, mobileImageUrl: e.target.value }))}
                    placeholder="Optional mobile crop URL"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                  <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    {uploadMobPct !== null ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUpload('mobile', e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Button Text (EN)
                  </label>
                  <input
                    type="text"
                    value={form.ctaLabelEn}
                    onChange={(e) => setForm((f) => ({ ...f, ctaLabelEn: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Target Link
                  </label>
                  <input
                    type="text"
                    value={form.linkUrl}
                    onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
                    placeholder="/shop?category=complete_set"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Start Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#d4af37]"
                />
                <span>Active on homepage slider</span>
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
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Slide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
