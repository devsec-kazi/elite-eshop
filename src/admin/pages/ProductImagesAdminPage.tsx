import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, ImagePlus, Loader2, RotateCcw, Star, Trash2 } from 'lucide-react';
import { collection, getDocs, serverTimestamp, setDoc, writeBatch, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAdmin } from '../context/AdminContext';
import { Product } from '../../types/store';
import { SEED_PRODUCTS } from '../../data/seedCatalog';
import { uploadCompressedWebP } from '../utils/imageCompress';

const MAX_IMAGES = 8;

export const ProductImagesAdminPage: React.FC = () => {
  const { notify, recordAudit } = useAdmin();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [seedMode, setSeedMode] = useState(false);
  const [search, setSearch] = useState('');
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const snapshot = await getDocs(collection(db, 'products'));
      if (snapshot.empty) {
        setSeedMode(true);
        setProducts(SEED_PRODUCTS);
      } else {
        setSeedMode(false);
        setProducts(snapshot.docs.map((entry) => entry.data() as Product));
      }
      setDirtyIds([]);
    } catch (error) {
      notify(error instanceof Error ? `Could not load products: ${error.message}` : 'Could not load products.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products
      .filter((product) => !term || `${product.nameEn} ${product.nameBn} ${product.id}`.toLowerCase().includes(term))
      .sort((a, b) => a.nameEn.localeCompare(b.nameEn));
  }, [products, search]);

  const updateProduct = (productId: string, update: (product: Product) => Product) => {
    setProducts((current) => current.map((product) => product.id === productId ? update(product) : product));
    setDirtyIds((current) => current.includes(productId) ? current : [...current, productId]);
  };

  const handleUpload = async (product: Product, files: FileList | null) => {
    if (!files?.length) return;
    const currentCount = product.images?.length || 0;
    const selected = Array.from(files).slice(0, MAX_IMAGES - currentCount);
    if (selected.length === 0) {
      notify(`A product can have up to ${MAX_IMAGES} images. Remove an image before adding another.`, 'error');
      return;
    }
    if (selected.length < files.length) {
      notify(`Only ${MAX_IMAGES} images are allowed per product; extra selections were skipped.`, 'error');
    }

    setUploadingId(product.id);
    try {
      for (const file of selected) {
        const { url } = await uploadCompressedWebP(file, 'products', setProgress);
        updateProduct(product.id, (current) => ({ ...current, images: [...(current.images || []), url].slice(0, MAX_IMAGES) }));
      }
      notify('Image uploaded. Save the product images to publish your changes.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Image upload failed. Check your admin access and try again.', 'error');
    } finally {
      setUploadingId(null);
      setProgress(0);
    }
  };

  const saveProduct = async (product: Product) => {
    setSavingId(product.id);
    try {
      if (seedMode) {
        // Persist the complete starter catalog on its first edit so the storefront
        // does not replace the remaining sample products with just one document.
        const batch = writeBatch(db);
        for (const seed of products) {
          const edited = seed.id === product.id ? product : seed;
          batch.set(doc(db, 'products', edited.id), {
            ...edited,
            allowBuy: true,
            allowRent: false,
            rentPrice: 0,
            rentDeposit: 0,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setSeedMode(false);
      } else {
        await setDoc(doc(db, 'products', product.id), {
          images: (product.images || []).slice(0, MAX_IMAGES),
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }
      setDirtyIds((current) => current.filter((id) => id !== product.id));
      recordAudit('update_product_images', 'product', product.id, `Updated images for ${product.nameEn}`);
      notify(`Images saved for ${product.nameEn}.`);
    } catch (error) {
      notify(error instanceof Error ? `Could not save images: ${error.message}` : 'Could not save product images.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Product image manager</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Upload, replace, reorder, or remove product photos. Images are compressed to WebP (maximum 1 MB each).</p>
        </div>
        <Link to="/admin/products/list" className="inline-flex items-center gap-2 rounded-xl border border-black/10 dark:border-white/15 px-4 py-2.5 text-sm font-semibold">
          <ExternalLink className="h-4 w-4" /> Full product management
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-black/[0.07] dark:border-white/10 bg-white dark:bg-[#0b1630]/80 p-4">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search products by name or ID..."
          className="min-w-[220px] flex-1 rounded-xl border border-black/10 dark:border-white/15 bg-[#f7f8fc] dark:bg-white/5 px-3.5 py-2.5 text-sm"
        />
        <button type="button" onClick={() => void loadProducts()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-black/10 dark:border-white/15 px-3.5 py-2.5 text-sm font-medium disabled:opacity-50">
          <RotateCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {seedMode && !loading && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Showing starter products. Saving the first image change will publish the starter catalog to the storefront.
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-white/5 p-10 text-center text-sm text-slate-500">Loading products…</div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-white/5 p-10 text-center text-sm text-slate-500">No products found.</div>
      ) : (
        <div className="space-y-4">
          {filteredProducts.map((product) => {
            const images = product.images || [];
            const isDirty = dirtyIds.includes(product.id);
            const isUploading = uploadingId === product.id;
            return (
              <section key={product.id} className="rounded-2xl border border-black/[0.07] dark:border-white/10 bg-white dark:bg-[#0b1630]/80 p-4 sm:p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold">{product.nameEn}</h2>
                    <p className="text-xs text-slate-500">{product.nameBn} · {images.length}/{MAX_IMAGES} images</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0b1630] px-3.5 py-2.5 text-xs font-semibold text-white dark:bg-[#d4af37] dark:text-[#0b1630] ${images.length >= MAX_IMAGES || isUploading ? 'pointer-events-none opacity-50' : ''}`}>
                      {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                      {isUploading ? `Uploading ${progress}%` : 'Add photos'}
                      <input type="file" accept="image/*" multiple className="hidden" disabled={images.length >= MAX_IMAGES || isUploading} onChange={(event) => { void handleUpload(product, event.target.files); event.currentTarget.value = ''; }} />
                    </label>
                    <button type="button" disabled={!isDirty || savingId === product.id || isUploading} onClick={() => void saveProduct(product)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-40">
                      {savingId === product.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {savingId === product.id ? 'Saving…' : 'Save images'}
                    </button>
                  </div>
                </div>

                {isUploading && <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full bg-[#d4af37] transition-all" style={{ width: `${progress}%` }} /></div>}

                {images.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/20 p-8 text-center text-sm text-slate-500">No product photos yet. Choose “Add photos” to upload.</div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                    {images.map((url, index) => (
                      <div key={`${url}-${index}`} className="group relative aspect-square overflow-hidden rounded-xl border border-black/10 dark:border-white/15 bg-slate-100 dark:bg-white/5">
                        <img src={url} alt={`${product.nameEn} photo ${index + 1}`} className="h-full w-full object-cover" />
                        {index === 0 && <span className="absolute left-2 top-2 rounded-md bg-[#d4af37] px-2 py-1 text-[10px] font-bold text-[#0b1630]">Main photo</span>}
                        <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1.5">
                          {index > 0 && <button type="button" title="Make main photo" onClick={() => updateProduct(product.id, (current) => { const next = [...(current.images || [])]; const [chosen] = next.splice(index, 1); return { ...current, images: [chosen, ...next] }; })} className="rounded-lg bg-white/95 p-2 text-[#0b1630] shadow"><Star className="h-4 w-4" /></button>}
                          {index > 0 && <button type="button" title="Move photo left" onClick={() => updateProduct(product.id, (current) => { const next = [...(current.images || [])]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return { ...current, images: next }; })} className="rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-[#0b1630] shadow">←</button>}
                          {index < images.length - 1 && <button type="button" title="Move photo right" onClick={() => updateProduct(product.id, (current) => { const next = [...(current.images || [])]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return { ...current, images: next }; })} className="rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-[#0b1630] shadow">→</button>}
                          <button type="button" title="Remove photo" onClick={() => updateProduct(product.id, (current) => ({ ...current, images: (current.images || []).filter((_, imageIndex) => imageIndex !== index) }))} className="rounded-lg bg-rose-600 p-2 text-white shadow"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {isDirty && <p className="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300">Unsaved photo changes — click Save images to update the website.</p>}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProductImagesAdminPage;
