import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  GripVertical,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import {
  DegreeLevel,
  Product,
  ProductCategory,
  ProductColor,
  ProductVariant,
  SizeGuideRow,
} from '../../types/store';
import { BUSINESS_CONFIG, formatBDT } from '../../config/business';
import { uploadCompressedWebP } from '../utils/imageCompress';

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

const DEFAULT_SIZE_GUIDE: SizeGuideRow[] = BUSINESS_CONFIG.sizeChart.map((r) => ({ ...r }));

export const ProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const { universities, reloadCatalog } = useStore();
  const { notify, recordAudit } = useAdmin();

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submitLock = useRef(false);

  // Basic
  const [nameEn, setNameEn] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<ProductCategory>('complete_set');
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('bachelor');
  const [universityIds, setUniversityIds] = useState<string[]>(['du']);
  const [shortDescEn, setShortDescEn] = useState('');
  const [shortDescBn, setShortDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descBn, setDescBn] = useState('');
  const [fabricEn, setFabricEn] = useState('210 GSM matte suiting');
  const [fabricBn, setFabricBn] = useState('২১০ জিএসএম ম্যাট সুটিং');
  const [tagsText, setTagsText] = useState('convocation, gown');

  // Pricing
  const [buyPrice, setBuyPrice] = useState(2850);
  const [compareAtPrice, setCompareAtPrice] = useState(0);
  const [costPrice, setCostPrice] = useState(1600);
  const [rentPrice, setRentPrice] = useState(750);
  const [rentDeposit, setRentDeposit] = useState(1200);
  const [rentDays, setRentDays] = useState(4);
  const [rentDurationsText, setRentDurationsText] = useState('3, 4, 7');
  const [stock, setStock] = useState(25);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);

  // Variants
  const [sizesText, setSizesText] = useState('XS, S, M, L, XL');
  const [colors, setColors] = useState<ProductColor[]>([
    { nameEn: 'Navy & Gold', nameBn: 'নেভি ও সোনালি', hex: '#0B1B2B' },
  ]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);

  // Images (max 8)
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  // Size guide
  const [sizeGuide, setSizeGuide] = useState<SizeGuideRow[]>(DEFAULT_SIZE_GUIDE);

  // Flags & SEO
  const [active, setActive] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [allowBuy, setAllowBuy] = useState(true);
  const [allowRent, setAllowRent] = useState(true);
  const [customizable, setCustomizable] = useState(true);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');

  const [existingCreatedAt, setExistingCreatedAt] = useState<unknown>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (isNew || !id) return;
    async function loadExisting() {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'products', id!));
        if (!snap.exists()) {
          setErrorMsg('Product not found.');
          setLoading(false);
          return;
        }
        const p = snap.data() as Product;
        setNameEn(p.nameEn);
        setNameBn(p.nameBn);
        setSlug(p.slug);
        setCategory(p.category);
        setDegreeLevel(p.degreeLevel);
        setUniversityIds(p.universityIds || []);
        setShortDescEn(p.shortDescriptionEn || '');
        setShortDescBn(p.shortDescriptionBn || '');
        setDescEn(p.descriptionEn || '');
        setDescBn(p.descriptionBn || '');
        setFabricEn(p.fabricEn || '');
        setFabricBn(p.fabricBn || '');
        setTagsText((p.tags || []).join(', '));
        setBuyPrice(p.buyPrice);
        setCompareAtPrice(p.compareAtPrice || 0);
        setCostPrice(p.costPrice || 0);
        setRentPrice(p.rentPrice);
        setRentDeposit(p.rentDeposit);
        setRentDays(p.rentDays || 4);
        setRentDurationsText((p.rentDurationOptions || [3, 4, 7]).join(', '));
        setStock(p.stock);
        setLowStockThreshold(p.lowStockThreshold ?? 5);
        setSizesText((p.sizes || []).join(', '));
        setColors(p.colors || []);
        setVariants(p.variants || []);
        setImages(p.images || []);
        setSizeGuide(p.sizeGuide && p.sizeGuide.length > 0 ? p.sizeGuide : DEFAULT_SIZE_GUIDE);
        setActive(p.active !== false);
        setFeatured(Boolean(p.featured));
        setIsNewArrival(Boolean(p.isNewArrival));
        setIsBestSeller(Boolean(p.isBestSeller));
        setAllowBuy(Boolean(p.allowBuy));
        setAllowRent(Boolean(p.allowRent));
        setCustomizable(Boolean(p.customizable));
        setMetaTitle(p.metaTitle || '');
        setMetaDescription(p.metaDescription || '');
        setExistingCreatedAt(p.createdAt || null);
      } catch {
        setErrorMsg('Failed to load product.');
      } finally {
        setLoading(false);
      }
    }
    void loadExisting();
  }, [id, isNew]);

  const markDirty = () => setDirty(true);

  const discountPct = useMemo(() => {
    if (compareAtPrice > buyPrice && compareAtPrice > 0) {
      return Math.round(((compareAtPrice - buyPrice) / compareAtPrice) * 100);
    }
    return 0;
  }, [buyPrice, compareAtPrice]);

  const handleGenerateVariants = () => {
    const sizeList = sizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const colorList = colors.length > 0 ? colors : [{ nameEn: 'Classic', nameBn: 'ক্লাসিক', hex: '#0B1B2B' }];
    const prefix = (slug || slugify(nameEn) || 'EC').slice(0, 6).toUpperCase();
    const generated: ProductVariant[] = [];
    const perVariantStock = Math.max(1, Math.floor(stock / Math.max(1, sizeList.length * colorList.length)));

    for (const c of colorList) {
      for (const sz of sizeList) {
        generated.push({
          id: `${sz}-${c.nameEn}`,
          size: sz,
          colorNameEn: c.nameEn,
          colorHex: c.hex,
          sku: `${prefix}-${c.nameEn.slice(0, 3).toUpperCase()}-${sz}`,
          stock: perVariantStock,
        });
      }
    }
    setVariants(generated.slice(0, 50));
    markDirty();
    notify(`Generated ${generated.length} SKU variants`);
  };

  const handleImageUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 8 - images.length;
    if (remaining <= 0) {
      notify('Maximum 8 images per product allowed.', 'error');
      return;
    }

    const batchFiles = Array.from(files).slice(0, remaining);
    for (const file of batchFiles) {
      try {
        setUploadProgress(5);
        const { url, sizeKB } = await uploadCompressedWebP(file, 'products', (pct) =>
          setUploadProgress(pct)
        );
        setImages((prev) => [...prev, url].slice(0, 8));
        markDirty();
        notify(`Uploaded compressed WebP (${sizeKB} KB)`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const handleDropSort = (targetIndex: number) => {
    if (dragIdx === null || dragIdx === targetIndex) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDragIdx(null);
    markDirty();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLock.current) return;
    setErrorMsg(null);

    if (nameEn.trim().length < 2) {
      setErrorMsg('Enter a product name in English (at least 2 characters).');
      return;
    }
    if (images.length === 0) {
      setErrorMsg('Add or upload at least 1 product image before saving.');
      return;
    }

    const finalId = isNew ? slugify(slug || nameEn) || `prod-${Date.now()}` : id!;
    const finalSlug = slugify(slug || nameEn) || finalId;
    const sizes = sizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const rentDurationOptions = rentDurationsText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 60)
      .slice(0, 8);

    const computedStock =
      variants.length > 0
        ? variants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
        : Number(stock || 0);

    submitLock.current = true;
    setSaving(true);

    try {
      const payload: Record<string, unknown> = {
        id: finalId,
        slug: finalSlug,
        nameEn: nameEn.trim().slice(0, 160),
        nameBn: (nameBn.trim() || nameEn.trim()).slice(0, 200),
        category: category || 'complete_set',
        degreeLevel,
        universityIds: universityIds.slice(0, 24),
        colors: colors.slice(0, 12),
        sizes,
        variants: variants.slice(0, 60),
        sizeGuide: sizeGuide.slice(0, 12),
        buyPrice: Math.max(0, Number(buyPrice) || 0),
        costPrice: Math.max(0, Number(costPrice) || 0),
        rentPrice: Math.max(0, Number(rentPrice) || 0),
        rentDeposit: Math.max(0, Number(rentDeposit) || 0),
        rentDays: Math.max(1, Math.min(60, Number(rentDays) || 4)),
        rentDurationOptions,
        stock: Math.max(0, computedStock),
        lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 5),
        images: images.slice(0, 8),
        active,
        featured,
        isNewArrival,
        isBestSeller,
        allowBuy,
        allowRent,
        customizable,
        shortDescriptionEn: shortDescEn.trim().slice(0, 400),
        shortDescriptionBn: shortDescBn.trim().slice(0, 500),
        descriptionEn: descEn.trim().slice(0, 3000),
        descriptionBn: (descBn.trim() || descEn.trim()).slice(0, 3500),
        fabricEn: fabricEn.trim().slice(0, 200),
        fabricBn: fabricBn.trim().slice(0, 240),
        tags,
        metaTitle: metaTitle.trim().slice(0, 160),
        metaDescription: metaDescription.trim().slice(0, 320),
        createdAt: existingCreatedAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (Number(compareAtPrice) > 0) {
        payload.compareAtPrice = Number(compareAtPrice);
      }

      await setDoc(doc(db, 'products', finalId), payload);
      setDirty(false);
      await reloadCatalog();
      recordAudit(
        isNew ? 'create_product' : 'update_product',
        'product',
        finalId,
        `${isNew ? 'Created' : 'Updated'} product "${nameEn.trim()}"`
      );
      notify(isNew ? 'Product published to catalog' : 'Product changes saved');
      navigate('/admin/products');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save product. Check required fields and permissions.'
      );
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-white dark:bg-white/5" />
        <div className="h-96 rounded-[20px] bg-white dark:bg-white/5" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/products"
            className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center hover:border-[#d4af37]"
            aria-label="Back to products"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-semibold">
              {isNew ? 'Add new product' : `Edit: ${nameEn}`}
            </h1>
            <p className="text-xs text-slate-500">
              Changes reflect immediately on the storefront 2-per-row product grid.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {dirty && <span className="text-xs text-amber-600 font-medium">Unsaved changes</span>}
          <Link
            to="/admin/products"
            className="px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs sm:text-sm font-medium"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
          >
            {saving ? 'Saving product...' : 'Save product'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Form Sections */}
        <div className="xl:col-span-2 space-y-6">
          {/* 1. Basic Info */}
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-6 space-y-4 shadow-sm">
            <h2 className="font-serif text-lg font-semibold">Basic details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-medium">Product name (English) *</label>
                <input
                  type="text"
                  required
                  value={nameEn}
                  onChange={(e) => {
                    setNameEn(e.target.value);
                    if (isNew) setSlug(slugify(e.target.value));
                    markDirty();
                  }}
                  placeholder="DU Heritage Bachelor Set"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Product name (Bangla)</label>
                <input
                  type="text"
                  value={nameBn}
                  onChange={(e) => {
                    setNameBn(e.target.value);
                    markDirty();
                  }}
                  placeholder="ঢাবি ব্যাচেলর সম্পূর্ণ সেট"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">URL Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlug(slugify(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 font-mono text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-medium">Category</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                  >
                    <option value="complete_set">Complete Set</option>
                    <option value="gown">Gown</option>
                    <option value="cap">Cap & Tassel</option>
                    <option value="hood_stole">Hood & Stole</option>
                    <option value="custom">Custom Regalia</option>
                    <option value="accessory">Accessory</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium">Degree level</label>
                  <select
                    value={degreeLevel}
                    onChange={(e) => {
                      setDegreeLevel(e.target.value as DegreeLevel);
                      markDirty();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                  >
                    <option value="bachelor">Bachelor’s</option>
                    <option value="masters">Master’s</option>
                    <option value="phd">PhD</option>
                    <option value="all">All degrees</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="font-medium">Universities</label>
              <div className="flex flex-wrap gap-2">
                {universities.map((u) => {
                  const selected = universityIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setUniversityIds((prev) =>
                          selected ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                        );
                        markDirty();
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] border-transparent'
                          : 'border-black/10 dark:border-white/15 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {u.shortCode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-medium">Short description (English)</label>
                <input
                  type="text"
                  value={shortDescEn}
                  onChange={(e) => {
                    setShortDescEn(e.target.value);
                    markDirty();
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Tags (comma separated)</label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => {
                    setTagsText(e.target.value);
                    markDirty();
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Full description (English)</label>
                <textarea
                  rows={3}
                  value={descEn}
                  onChange={(e) => {
                    setDescEn(e.target.value);
                    markDirty();
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Full description (Bangla)</label>
                <textarea
                  rows={3}
                  value={descBn}
                  onChange={(e) => {
                    setDescBn(e.target.value);
                    markDirty();
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                />
              </div>
            </div>
          </section>

          {/* 2. Images (up to 8, WebP compress < 300 KB, drag reorder, main select) */}
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg font-semibold">Images ({images.length}/8)</h2>
                <p className="text-xs text-slate-500">
                  Uploaded photos are compressed in your browser to WebP under 300 KB.
                </p>
              </div>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleImageUploadFiles(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-black/15 dark:border-white/20 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer hover:border-[#d4af37] transition-colors"
            >
              <Upload className="w-6 h-6 text-[#d4af37]" />
              <div className="text-xs font-medium">
                Drop product images here or click to browse
              </div>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleImageUploadFiles(e.target.files)}
              />
            </label>

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="text-xs text-slate-500 tabular-nums">
                  Compressing & uploading WebP... {uploadProgress}%
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#d4af37] to-[#f5d77a] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste an image path / URL..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!imageUrlInput.trim() || images.length >= 8) return;
                  setImages((prev) => [...prev, imageUrlInput.trim()]);
                  setImageUrlInput('');
                  markDirty();
                }}
                className="px-4 py-2 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold"
              >
                Add URL
              </button>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {images.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropSort(idx)}
                    className="relative group rounded-xl overflow-hidden border border-black/10 dark:border-white/15 aspect-square bg-slate-100 dark:bg-white/5"
                  >
                    <img src={url} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                      <span className="p-1 rounded bg-black/60 text-white cursor-grab">
                        <GripVertical className="w-3 h-3" />
                      </span>
                      {idx === 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#d4af37] text-[#0b1630] text-[10px] font-bold">
                          Main
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                      {idx !== 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setImages((prev) => {
                              const next = [...prev];
                              const [chosen] = next.splice(idx, 1);
                              return [chosen, ...next];
                            });
                            markDirty();
                          }}
                          title="Set as main image"
                          className="p-1.5 rounded-lg bg-white/90 text-[#0b1630] shadow-xs"
                        >
                          <Star className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setImages((prev) => prev.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                        title="Remove image"
                        className="p-1.5 rounded-lg bg-rose-600 text-white shadow-xs"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Pricing & Stock */}
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold">Pricing & inventory</h2>
              {discountPct > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold tabular-nums">
                  {discountPct}% discount shown
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-medium">Buy price (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={buyPrice}
                  onChange={(e) => {
                    setBuyPrice(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Old price (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={compareAtPrice}
                  onChange={(e) => {
                    setCompareAtPrice(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Cost price (Admin only, ৳)</label>
                <input
                  type="number"
                  min={0}
                  value={costPrice}
                  onChange={(e) => {
                    setCostPrice(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Rent price / period (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={rentPrice}
                  onChange={(e) => {
                    setRentPrice(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Refundable deposit (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={rentDeposit}
                  onChange={(e) => {
                    setRentDeposit(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Default rent days</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={rentDays}
                  onChange={(e) => {
                    setRentDays(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Rental durations (days)</label>
                <input
                  type="text"
                  value={rentDurationsText}
                  onChange={(e) => {
                    setRentDurationsText(e.target.value);
                    markDirty();
                  }}
                  placeholder="3, 4, 7"
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Total stock</label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => {
                    setStock(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium">Low stock alert threshold</label>
                <input
                  type="number"
                  min={0}
                  value={lowStockThreshold}
                  onChange={(e) => {
                    setLowStockThreshold(Number(e.target.value));
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                />
              </div>
            </div>
          </section>

          {/* 4. Variants & SKU Generator */}
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-semibold">Sizes, colors & SKU variants</h2>
              <button
                type="button"
                onClick={handleGenerateVariants}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b1630] dark:bg-[#d4af37] text-white dark:text-[#0b1630] text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate variants</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-medium">Sizes (comma separated)</label>
                <input
                  type="text"
                  value={sizesText}
                  onChange={(e) => {
                    setSizesText(e.target.value);
                    markDirty();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium">Colors</label>
                  <button
                    type="button"
                    onClick={() => {
                      setColors((prev) => [
                        ...prev,
                        { nameEn: 'Crimson', nameBn: 'লাল', hex: '#7A1C1C' },
                      ]);
                      markDirty();
                    }}
                    className="inline-flex items-center gap-1 text-[#9e7822] dark:text-[#f5d77a] font-semibold"
                  >
                    <Plus className="w-3 h-3" /> Add color
                  </button>
                </div>
                <div className="space-y-2">
                  {colors.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={c.hex}
                        onChange={(e) => {
                          setColors((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, hex: e.target.value } : x))
                          );
                          markDirty();
                        }}
                        className="w-8 h-8 rounded border border-black/10 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={c.nameEn}
                        onChange={(e) => {
                          setColors((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, nameEn: e.target.value, nameBn: e.target.value } : x
                            )
                          );
                          markDirty();
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                      />
                      <button
                        type="button"
                        onClick={() => setColors((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {variants.length > 0 && (
              <div className="overflow-x-auto border-t border-black/[0.06] dark:border-white/10 pt-3">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="text-slate-500 border-b border-black/[0.06] dark:border-white/10">
                      <th className="py-2 pr-3">Color</th>
                      <th className="py-2 pr-3">Size</th>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                    {variants.map((v, idx) => (
                      <tr key={v.id}>
                        <td className="py-2 pr-3">{v.colorNameEn}</td>
                        <td className="py-2 pr-3 font-semibold">{v.size}</td>
                        <td className="py-2 pr-3">
                          <input
                            type="text"
                            value={v.sku}
                            onChange={(e) => {
                              setVariants((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x))
                              );
                              markDirty();
                            }}
                            className="px-2 py-1 rounded bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 font-mono"
                          />
                        </td>
                        <td className="py-2">
                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) => {
                              setVariants((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, stock: Number(e.target.value) } : x
                                )
                              );
                              markDirty();
                            }}
                            className="w-20 px-2 py-1 rounded bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 5. Size Guide Table */}
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-6 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold">Size guide</h2>
              <button
                type="button"
                onClick={() => {
                  setSizeGuide((prev) => [
                    ...prev,
                    { size: '3XL', heightRange: '6\'3"+', chest: '48"+', gownLength: '56"' },
                  ]);
                  markDirty();
                }}
                className="text-xs font-semibold text-[#9e7822] dark:text-[#f5d77a]"
              >
                + Add row
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="text-slate-500 border-b border-black/[0.06] dark:border-white/10">
                    <th className="py-2 pr-2">Size</th>
                    <th className="py-2 pr-2">Height</th>
                    <th className="py-2 pr-2">Chest</th>
                    <th className="py-2">Gown length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                  {sizeGuide.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2">
                        <input
                          type="text"
                          value={row.size}
                          onChange={(e) => {
                            setSizeGuide((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r))
                            );
                            markDirty();
                          }}
                          className="w-16 px-2 py-1 rounded bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="text"
                          value={row.heightRange}
                          onChange={(e) => {
                            setSizeGuide((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, heightRange: e.target.value } : r
                              )
                            );
                            markDirty();
                          }}
                          className="w-full px-2 py-1 rounded bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="text"
                          value={row.chest}
                          onChange={(e) => {
                            setSizeGuide((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, chest: e.target.value } : r))
                            );
                            markDirty();
                          }}
                          className="w-24 px-2 py-1 rounded bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                        />
                      </td>
                      <td className="py-1.5">
                        <input
                          type="text"
                          value={row.gownLength}
                          onChange={(e) => {
                            setSizeGuide((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, gownLength: e.target.value } : r
                              )
                            );
                            markDirty();
                          }}
                          className="w-20 px-2 py-1 rounded bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 6. SEO */}
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-6 space-y-3 shadow-sm text-xs">
            <h2 className="font-serif text-lg font-semibold">SEO & search metadata</h2>
            <div className="space-y-1.5">
              <label className="font-medium">Meta title</label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => {
                  setMetaTitle(e.target.value);
                  markDirty();
                }}
                placeholder={`${nameEn || 'Convocation Set'} | Elite Convocation Bangladesh`}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium">Meta description</label>
              <textarea
                rows={2}
                value={metaDescription}
                onChange={(e) => {
                  setMetaDescription(e.target.value);
                  markDirty();
                }}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15"
              />
            </div>
          </section>
        </div>

        {/* Right Column: Live 2-per-row Storefront Card Preview + Visibility Flags */}
        <div className="space-y-6 xl:sticky xl:top-24">
          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 space-y-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">
              Storefront 2-per-row live preview
            </div>

            <div className="max-w-[230px] mx-auto bg-white border border-black/[0.08] rounded-lg overflow-hidden shadow-xs text-[#0b1630]">
              <div className="relative aspect-square bg-[#F4F4F5]">
                {images[0] ? (
                  <img
                    src={images[0]}
                    alt={nameEn || 'Preview'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                    No image
                  </div>
                )}
                <span className="absolute bottom-2 right-2 w-9 h-9 rounded-lg bg-white/95 border border-black/10 flex items-center justify-center shadow-sm">
                  <ShoppingBag className="w-4 h-4 text-[#0B1B2B]" />
                </span>
              </div>
              <div className="p-3 space-y-1.5">
                <div className="text-sm font-semibold truncate">
                  {nameEn || 'Convocation Gown Set'}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-1.5 tabular-nums truncate">
                    <span className="text-sm font-semibold">
                      {formatBDT(allowBuy ? buyPrice : rentPrice)}
                    </span>
                    {allowBuy && compareAtPrice > buyPrice && (
                      <span className="text-xs text-slate-400 line-through">
                        {formatBDT(compareAtPrice)}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#F4F4F5]">
                    {allowRent && rentPrice > 0 ? 'Buy · Rent' : 'Buy'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-5 space-y-3 shadow-sm text-xs">
            <h2 className="font-serif text-lg font-semibold">Visibility & flags</h2>
            {[
              ['Active on storefront', active, setActive],
              ['Allow Buy', allowBuy, setAllowBuy],
              ['Allow Rent', allowRent, setAllowRent],
              ['Featured product', featured, setFeatured],
              ['New arrival', isNewArrival, setIsNewArrival],
              ['Best seller', isBestSeller, setIsBestSeller],
              ['Custom university embroidery', customizable, setCustomizable],
            ].map(([label, val, setter]) => (
              <label key={label as string} className="flex items-center justify-between py-1">
                <span>{label as string}</span>
                <input
                  type="checkbox"
                  checked={val as boolean}
                  onChange={(e) => {
                    (setter as React.Dispatch<React.SetStateAction<boolean>>)(e.target.checked);
                    markDirty();
                  }}
                  className="w-4 h-4 accent-[#d4af37]"
                />
              </label>
            ))}
          </section>
        </div>
      </div>
    </form>
  );
};
