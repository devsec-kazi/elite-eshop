import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  DocumentSnapshot,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { Product } from '../../types/store';
import { formatBDT } from '../../config/business';

export const ProductsAdminPage: React.FC = () => {
  const { universities, reloadCatalog } = useStore();
  const { notify, recordAudit } = useAdmin();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastDoc, setLastDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [uniFilter, setUniFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'buy' | 'rent'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'priceAsc' | 'priceDesc' | 'stockAsc'>('name');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategory, setBulkCategory] = useState('complete_set');
  const [bulkDiscountPct, setBulkDiscountPct] = useState(10);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [busyBulk, setBusyBulk] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim().toLowerCase()), 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadProducts = async (append = false) => {
    setLoading(true);
    try {
      const q =
        append && lastDoc
          ? query(collection(db, 'products'), orderBy('nameEn', 'asc'), startAfter(lastDoc), limit(26))
          : query(collection(db, 'products'), orderBy('nameEn', 'asc'), limit(26));
      const snap = await getDocs(q);
      const more = snap.docs.length > 25;
      const docs = more ? snap.docs.slice(0, 25) : snap.docs;
      const loaded = docs.map((d) => d.data() as Product);
      setProducts((prev) => (append ? [...prev, ...loaded] : loaded));
      setLastDoc(docs.length > 0 ? docs[docs.length - 1] : null);
      setHasMore(more);
    } catch {
      notify('Could not load products.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts(false);
  }, []);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (uniFilter !== 'all' && !(p.universityIds || []).includes(uniFilter)) return false;
      if (statusFilter === 'active' && p.active === false) return false;
      if (statusFilter === 'hidden' && p.active !== false) return false;
      if (stockFilter === 'low' && p.stock > (p.lowStockThreshold ?? 5)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (modeFilter === 'buy' && !p.allowBuy) return false;
      if (modeFilter === 'rent' && !p.allowRent) return false;
      if (debouncedSearch) {
        const hay = `${p.nameEn} ${p.nameBn} ${p.slug} ${p.id}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'priceAsc') return a.buyPrice - b.buyPrice;
      if (sortBy === 'priceDesc') return b.buyPrice - a.buyPrice;
      if (sortBy === 'stockAsc') return a.stock - b.stock;
      return a.nameEn.localeCompare(b.nameEn);
    });
    return list;
  }, [
    products,
    categoryFilter,
    uniFilter,
    statusFilter,
    stockFilter,
    modeFilter,
    debouncedSearch,
    sortBy,
  ]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDuplicate = async (p: Product) => {
    const newId = `${p.id}-copy-${Date.now().toString().slice(-4)}`;
    try {
      const payload: Record<string, unknown> = {
        ...p,
        id: newId,
        slug: newId,
        nameEn: `${p.nameEn} (Copy)`.slice(0, 160),
        nameBn: `${p.nameBn} (কপি)`.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'products', newId), payload);
      await loadProducts(false);
      await reloadCatalog();
      recordAudit('duplicate_product', 'product', newId, `Duplicated ${p.nameEn}`);
      notify('Product duplicated');
    } catch {
      notify('Could not duplicate product.', 'error');
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await deleteDoc(doc(db, 'products', p.id));
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
      setConfirmDelete(null);
      await reloadCatalog();
      recordAudit('delete_product', 'product', p.id, `Deleted product ${p.nameEn}`);
      notify('Product deleted');
    } catch {
      notify('Failed to delete product.', 'error');
    }
  };

  const runBulkAction = async (action: 'hide' | 'show' | 'delete' | 'category' | 'discount') => {
    if (selectedIds.length === 0) return;
    setBusyBulk(true);
    try {
      const batch = writeBatch(db);
      for (const id of selectedIds) {
        const prod = products.find((p) => p.id === id);
        if (!prod) continue;
        const ref = doc(db, 'products', id);
        if (action === 'delete') {
          batch.delete(ref);
        } else {
          const updated: Record<string, unknown> = {
            ...prod,
            updatedAt: serverTimestamp(),
          };
          if (action === 'hide') updated.active = false;
          if (action === 'show') updated.active = true;
          if (action === 'category') updated.category = bulkCategory;
          if (action === 'discount') {
            const pct = Math.min(80, Math.max(1, bulkDiscountPct));
            updated.compareAtPrice = prod.compareAtPrice && prod.compareAtPrice > prod.buyPrice ? prod.compareAtPrice : prod.buyPrice;
            updated.buyPrice = Math.round(prod.buyPrice * (1 - pct / 100));
          }
          batch.set(ref, updated);
        }
      }
      await batch.commit();
      setSelectedIds([]);
      await Promise.all([loadProducts(false), reloadCatalog()]);
      recordAudit('bulk_product_action', 'product', 'batch', `Applied ${action} to ${selectedIds.length} products`);
      notify(`Updated ${selectedIds.length} products`);
    } catch {
      notify('Bulk action failed.', 'error');
    } finally {
      setBusyBulk(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Products</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage buy and rent pricing, stock thresholds, and variants synced live to the storefront.
          </p>
        </div>

        <Link
          to="/admin/products/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-sm font-semibold shadow-sm hover:opacity-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add product</span>
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, slug, or ID..."
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base sm:text-sm"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm"
          >
            <option value="all">All categories</option>
            <option value="complete_set">Complete sets</option>
            <option value="gown">Gowns</option>
            <option value="cap">Caps</option>
            <option value="hood_stole">Hoods & stoles</option>
            <option value="custom">Custom</option>
            <option value="accessory">Accessories</option>
          </select>

          <select
            value={uniFilter}
            onChange={(e) => setUniFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm"
          >
            <option value="all">All universities</option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.shortCode}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'hidden')}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm"
          >
            <option value="all">All visibility</option>
            <option value="active">Active</option>
            <option value="hidden">Hidden</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as 'all' | 'low' | 'out')}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm"
          >
            <option value="all">All stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'all' | 'buy' | 'rent')}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm"
          >
            <option value="all">Buy & Rent</option>
            <option value="buy">Buy available</option>
            <option value="rent">Rent available</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm"
          >
            <option value="name">Sort: A–Z</option>
            <option value="priceAsc">Price: Low to High</option>
            <option value="priceDesc">Price: High to Low</option>
            <option value="stockAsc">Stock: Lowest first</option>
          </select>

          <div className="inline-flex p-1 rounded-xl bg-[#f7f8fc] dark:bg-white/5 border border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-lg ${viewMode === 'table' ? 'bg-white dark:bg-white/15 shadow-xs' : ''}`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-white dark:bg-white/15 shadow-xs' : ''}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/10 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold mr-2 tabular-nums">
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void runBulkAction('show')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-white/15"
            >
              <Eye className="w-3.5 h-3.5" /> Show
            </button>
            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void runBulkAction('hide')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-white/15"
            >
              <EyeOff className="w-3.5 h-3.5" /> Hide
            </button>
            <div className="inline-flex items-center gap-1">
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/5 border border-black/15 dark:border-white/15"
              >
                <option value="complete_set">Complete Set</option>
                <option value="gown">Gown</option>
                <option value="cap">Cap</option>
                <option value="hood_stole">Hood & Stole</option>
                <option value="accessory">Accessory</option>
              </select>
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => void runBulkAction('category')}
                className="px-2.5 py-1.5 rounded-lg bg-[#0b1630] text-white"
              >
                Move
              </button>
            </div>
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={80}
                value={bulkDiscountPct}
                onChange={(e) => setBulkDiscountPct(Number(e.target.value))}
                className="w-14 px-2 py-1.5 rounded-lg bg-[#f7f8fc] dark:bg-white/5 border border-black/15 dark:border-white/15"
              />
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => void runBulkAction('discount')}
                className="px-2.5 py-1.5 rounded-lg bg-[#d4af37] text-[#0b1630] font-semibold"
              >
                Apply % off
              </button>
            </div>
            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void runBulkAction('delete')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-600 border border-rose-200 dark:border-rose-800 ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete selected
            </button>
          </div>
        )}
      </div>

      {/* Loading / Empty / Content */}
      {loading && products.length === 0 ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-white dark:bg-white/5 border border-black/5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#f7f8fc] dark:bg-white/10 text-[#d4af37] flex items-center justify-center mx-auto">
            <GraduationCap className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-semibold">No products match</h2>
            <p className="text-xs text-slate-500">
              Add your first convocation regalia item or load sample data in Settings.
            </p>
          </div>
          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#0b1630] text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Add your first product</span>
          </Link>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm flex flex-col"
            >
              <div className="relative aspect-square bg-slate-100 dark:bg-white/5">
                <img
                  src={p.images[0]}
                  alt={p.nameEn}
                  className="w-full h-full object-cover"
                />
                <input
                  type="checkbox"
                  checked={selectedIds.includes(p.id)}
                  onChange={() => toggleSelect(p.id)}
                  aria-label={`Select ${p.nameEn}`}
                  className="absolute top-3 left-3 w-4 h-4 accent-[#d4af37]"
                />
                {p.active === false && (
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-black/75 text-white text-[11px]">
                    Hidden
                  </span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-sm truncate">{p.nameEn}</div>
                  <div className="text-slate-500 tabular-nums mt-0.5">
                    Buy {formatBDT(p.buyPrice)} · Stock {p.stock}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-black/[0.06] dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/products/${p.id}`)}
                    className="font-semibold text-[#9e7822] dark:text-[#f5d77a] hover:underline"
                  >
                    Edit product
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleDuplicate(p)}
                      aria-label={`Duplicate ${p.nameEn}`}
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p)}
                      aria-label={`Delete ${p.nameEn}`}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Responsive Table -> Stacked Cards on Mobile */
        <div className="bg-white dark:bg-[#0b1630]/80 border border-black/[0.07] dark:border-white/10 rounded-[20px] overflow-hidden shadow-sm">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/[0.07] dark:border-white/10 text-slate-500">
                  <th className="py-3.5 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filtered.length && filtered.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filtered.map((p) => p.id) : [])
                      }
                      aria-label="Select all products"
                    />
                  </th>
                  <th className="py-3.5 px-4 font-semibold">Product</th>
                  <th className="py-3.5 px-4 font-semibold">Category</th>
                  <th className="py-3.5 px-4 font-semibold">Buy / Rent</th>
                  <th className="py-3.5 px-4 font-semibold">Stock</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/10">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelect(p.id)}
                        aria-label={`Select ${p.nameEn}`}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.images[0]}
                          alt={p.nameEn}
                          className="w-11 h-11 rounded-xl object-cover border border-black/10 shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-sm">{p.nameEn}</div>
                          <div className="text-[11px] text-slate-500">{p.nameBn}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">
                      {p.category.replace('_', ' ')} · {p.degreeLevel}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="font-semibold">{p.allowBuy ? formatBDT(p.buyPrice) : '—'}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.allowRent ? `Rent ${formatBDT(p.rentPrice)}` : 'Buy only'}
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span
                        className={`font-semibold ${
                          p.stock <= 0
                            ? 'text-rose-600'
                            : p.stock <= (p.lowStockThreshold ?? 5)
                            ? 'text-amber-600'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {p.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-medium">
                        {p.active === false ? 'Hidden' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/products/${p.id}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/15 hover:border-[#d4af37]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(p)}
                        title="Duplicate product"
                        className="p-1.5 rounded-lg border border-black/10 dark:border-white/15 hover:border-[#d4af37]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(p)}
                        title="Delete product"
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden divide-y divide-black/[0.06] dark:divide-white/10">
            {filtered.map((p) => (
              <div key={p.id} className="p-4 flex items-start gap-3">
                <img
                  src={p.images[0]}
                  alt={p.nameEn}
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-black/10"
                />
                <div className="flex-1 min-w-0 space-y-1 text-xs">
                  <div className="font-semibold text-sm truncate">{p.nameEn}</div>
                  <div className="text-slate-500 tabular-nums">
                    Buy {formatBDT(p.buyPrice)} · Rent {formatBDT(p.rentPrice)} · Stock {p.stock}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <Link
                      to={`/admin/products/${p.id}`}
                      className="font-semibold text-[#9e7822] dark:text-[#f5d77a]"
                    >
                      Edit
                    </Link>
                    <button type="button" onClick={() => void handleDuplicate(p)}>
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p)}
                      className="text-rose-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadProducts(true)}
            className="px-5 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold"
          >
            {loading ? 'Loading...' : 'Load next 25 products'}
          </button>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b1630] border border-black/10 dark:border-white/15 rounded-[20px] max-w-sm w-full p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold">Delete product?</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              “{confirmDelete.nameEn}” will be removed permanently from Firestore and the storefront.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-black/15 dark:border-white/15 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(confirmDelete)}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
              >
                Delete product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
