import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FolderKanban,
  GraduationCap,
  GripVertical,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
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
import { CategoryRecord, University } from '../../types/store';
import { SEED_CATEGORIES } from '../services/adminFirestore';
import { SEED_UNIVERSITIES } from '../../data/seedCatalog';
import { uploadCompressedWebP } from '../utils/imageCompress';

function sanitizeId(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

export const CategoriesUniversitiesPage: React.FC = () => {
  const { reloadCatalog } = useStore();
  const { notify, recordAudit } = useAdmin();
  const [tab, setTab] = useState<'categories' | 'universities'>('categories');

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Drag state
  const [dragCatIdx, setDragCatIdx] = useState<number | null>(null);
  const [dragUniIdx, setDragUniIdx] = useState<number | null>(null);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRecord | null>(null);
  const [catForm, setCatForm] = useState({
    id: '',
    nameEn: '',
    nameBn: '',
    imageUrl: '',
    active: true,
  });
  const [catUploadPct, setCatUploadPct] = useState<number | null>(null);

  // University modal state
  const [uniModalOpen, setUniModalOpen] = useState(false);
  const [editingUni, setEditingUni] = useState<University | null>(null);
  const [uniForm, setUniForm] = useState({
    id: '',
    shortCode: '',
    nameEn: '',
    nameBn: '',
    primaryHex: '#0b1630',
    accentHex: '#d4af37',
    logoUrl: '',
    cityEn: 'Dhaka',
    cityBn: 'ঢাকা',
    active: true,
  });
  const [uniUploadPct, setUniUploadPct] = useState<number | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cSnap, uSnap] = await Promise.all([
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'universities')),
      ]);

      const loadedCats = cSnap.empty
        ? SEED_CATEGORIES
        : cSnap.docs.map((d) => d.data() as CategoryRecord);
      loadedCats.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      setCategories(loadedCats);

      const loadedUnis = uSnap.empty
        ? SEED_UNIVERSITIES.map((u, i) => ({ ...u, displayOrder: i + 1, active: true }))
        : uSnap.docs.map((d) => d.data() as University);
      loadedUnis.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
      setUniversities(loadedUnis);
    } catch {
      notify('Failed to load categories and universities.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  // --- Categories CRUD ---
  const openAddCategory = () => {
    setEditingCat(null);
    setCatForm({ id: '', nameEn: '', nameBn: '', imageUrl: '', active: true });
    setCatModalOpen(true);
  };

  const openEditCategory = (c: CategoryRecord) => {
    setEditingCat(c);
    setCatForm({
      id: c.id,
      nameEn: c.nameEn,
      nameBn: c.nameBn,
      imageUrl: c.imageUrl || '',
      active: c.active !== false,
    });
    setCatModalOpen(true);
  };

  const handleCatUpload = async (file?: File) => {
    if (!file) return;
    try {
      setCatUploadPct(5);
      const { url, sizeKB } = await uploadCompressedWebP(file, 'categories', setCatUploadPct);
      setCatForm((f) => ({ ...f, imageUrl: url }));
      notify(`Uploaded WebP (${sizeKB} KB)`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setCatUploadPct(null);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = editingCat ? editingCat.id : sanitizeId(catForm.id || catForm.nameEn);
    if (!cleanId || !catForm.nameEn.trim() || !catForm.nameBn.trim()) {
      notify('Please fill category English & Bangla names.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        id: cleanId,
        nameEn: catForm.nameEn.trim().slice(0, 120),
        nameBn: catForm.nameBn.trim().slice(0, 160),
        displayOrder: editingCat ? editingCat.displayOrder : categories.length + 1,
        active: catForm.active,
        updatedAt: serverTimestamp(),
      };
      if (catForm.imageUrl.trim()) {
        payload.imageUrl = catForm.imageUrl.trim().slice(0, 500);
      }
      await setDoc(doc(db, 'categories', cleanId), payload);
      recordAudit(
        editingCat ? 'category_update' : 'category_create',
        'category',
        cleanId,
        `${editingCat ? 'Updated' : 'Created'} category "${catForm.nameEn}"`
      );
      setCatModalOpen(false);
      await loadAll();
      await reloadCatalog();
      notify('Category saved');
    } catch {
      notify('Failed to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryRecord) => {
    try {
      await deleteDoc(doc(db, 'categories', cat.id));
      recordAudit('category_delete', 'category', cat.id, `Deleted category "${cat.nameEn}"`);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      await reloadCatalog();
      notify('Category deleted');
    } catch {
      notify('Could not delete category.', 'error');
    }
  };

  const persistCategoryOrder = async (next: CategoryRecord[]) => {
    const ordered = next.map((c, idx) => ({ ...c, displayOrder: idx + 1 }));
    setCategories(ordered);
    try {
      const batch = writeBatch(db);
      for (const c of ordered) {
        const payload: Record<string, unknown> = {
          id: c.id,
          nameEn: c.nameEn,
          nameBn: c.nameBn,
          displayOrder: c.displayOrder,
          active: c.active !== false,
          updatedAt: serverTimestamp(),
        };
        if (c.imageUrl) payload.imageUrl = c.imageUrl;
        batch.set(doc(db, 'categories', c.id), payload);
      }
      await batch.commit();
      await reloadCatalog();
      notify('Category order updated');
    } catch {
      notify('Could not save order.', 'error');
    }
  };

  const moveCategory = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const copy = [...categories];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    void persistCategoryOrder(copy);
  };

  // --- Universities CRUD ---
  const openAddUniversity = () => {
    setEditingUni(null);
    setUniForm({
      id: '',
      shortCode: '',
      nameEn: '',
      nameBn: '',
      primaryHex: '#0b1630',
      accentHex: '#d4af37',
      logoUrl: '',
      cityEn: 'Dhaka',
      cityBn: 'ঢাকা',
      active: true,
    });
    setUniModalOpen(true);
  };

  const openEditUniversity = (u: University) => {
    setEditingUni(u);
    setUniForm({
      id: u.id,
      shortCode: u.shortCode,
      nameEn: u.nameEn,
      nameBn: u.nameBn,
      primaryHex: u.primaryHex || '#0b1630',
      accentHex: u.accentHex || '#d4af37',
      logoUrl: u.logoUrl || '',
      cityEn: u.cityEn || 'Dhaka',
      cityBn: u.cityBn || 'ঢাকা',
      active: u.active !== false,
    });
    setUniModalOpen(true);
  };

  const handleUniUpload = async (file?: File) => {
    if (!file) return;
    try {
      setUniUploadPct(5);
      const { url, sizeKB } = await uploadCompressedWebP(file, 'universities', setUniUploadPct);
      setUniForm((f) => ({ ...f, logoUrl: url }));
      notify(`Uploaded logo WebP (${sizeKB} KB)`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setUniUploadPct(null);
    }
  };

  const handleSaveUniversity = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = editingUni ? editingUni.id : sanitizeId(uniForm.id || uniForm.shortCode);
    if (!cleanId || !uniForm.shortCode.trim() || !uniForm.nameEn.trim() || !uniForm.nameBn.trim()) {
      notify('Please fill short code and English/Bangla names.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        id: cleanId,
        shortCode: uniForm.shortCode.trim().toUpperCase().slice(0, 24),
        nameEn: uniForm.nameEn.trim().slice(0, 160),
        nameBn: uniForm.nameBn.trim().slice(0, 200),
        primaryHex: uniForm.primaryHex.slice(0, 12),
        accentHex: uniForm.accentHex.slice(0, 12),
        displayOrder: editingUni?.displayOrder ?? universities.length + 1,
        active: uniForm.active,
      };
      if (uniForm.logoUrl.trim()) payload.logoUrl = uniForm.logoUrl.trim().slice(0, 500);
      if (uniForm.cityEn.trim()) payload.cityEn = uniForm.cityEn.trim().slice(0, 80);
      if (uniForm.cityBn.trim()) payload.cityBn = uniForm.cityBn.trim().slice(0, 100);

      await setDoc(doc(db, 'universities', cleanId), payload);
      recordAudit(
        editingUni ? 'university_update' : 'university_create',
        'university',
        cleanId,
        `${editingUni ? 'Updated' : 'Added'} university ${payload.shortCode}`
      );
      setUniModalOpen(false);
      await loadAll();
      await reloadCatalog();
      notify('University saved');
    } catch {
      notify('Failed to save university.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUniversity = async (u: University) => {
    try {
      await deleteDoc(doc(db, 'universities', u.id));
      recordAudit('university_delete', 'university', u.id, `Deleted university ${u.shortCode}`);
      setUniversities((prev) => prev.filter((item) => item.id !== u.id));
      await reloadCatalog();
      notify('University removed');
    } catch {
      notify('Could not delete university.', 'error');
    }
  };

  const persistUniOrder = async (next: University[]) => {
    const ordered = next.map((u, idx) => ({ ...u, displayOrder: idx + 1 }));
    setUniversities(ordered);
    try {
      const batch = writeBatch(db);
      for (const u of ordered) {
        const payload: Record<string, unknown> = {
          id: u.id,
          shortCode: u.shortCode,
          nameEn: u.nameEn,
          nameBn: u.nameBn,
          primaryHex: u.primaryHex,
          accentHex: u.accentHex,
          displayOrder: u.displayOrder,
          active: u.active !== false,
        };
        if (u.logoUrl) payload.logoUrl = u.logoUrl;
        if (u.cityEn) payload.cityEn = u.cityEn;
        if (u.cityBn) payload.cityBn = u.cityBn;
        batch.set(doc(db, 'universities', u.id), payload);
      }
      await batch.commit();
      await reloadCatalog();
      notify('University order saved');
    } catch {
      notify('Could not update university order.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            Categories & Universities
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag to reorder homepage tiles, manage university gown colors, and upload WebP emblems.
          </p>
        </div>

        <button
          type="button"
          onClick={tab === 'categories' ? openAddCategory : openAddUniversity}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold shadow-md hover:brightness-105 transition"
        >
          <Plus className="w-4 h-4" />
          {tab === 'categories' ? 'Add Category' : 'Add University'}
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-white/10">
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            tab === 'categories'
              ? 'bg-white dark:bg-[#0b1630] text-[#0b1630] dark:text-[#f5d77a] shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          Categories ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('universities')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            tab === 'universities'
              ? 'bg-white dark:bg-[#0b1630] text-[#0b1630] dark:text-[#f5d77a] shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          Universities ({universities.length})
        </button>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 rounded-[20px] bg-white dark:bg-white/5 animate-pulse border border-black/5" />
          ))}
        </div>
      ) : tab === 'categories' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat, idx) => (
            <div
              key={cat.id}
              draggable
              onDragStart={() => setDragCatIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragCatIdx === null || dragCatIdx === idx) return;
                const copy = [...categories];
                const [moved] = copy.splice(dragCatIdx, 1);
                copy.splice(idx, 0, moved);
                setDragCatIdx(null);
                void persistCategoryOrder(copy);
              }}
              className="group bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-4 border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-md transition flex items-center gap-4"
            >
              <div className="cursor-grab text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0">
                <GripVertical className="w-5 h-5" />
              </div>
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 dark:bg-white/5 shrink-0 border border-slate-200 dark:border-white/10">
                {cat.imageUrl ? (
                  <img src={cat.imageUrl} alt={cat.nameEn} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <FolderKanban className="w-6 h-6" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-[#0b1630] dark:text-white truncate">{cat.nameEn}</p>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      cat.active !== false ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-['Anek_Bangla']">
                  {cat.nameBn}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">key: {cat.id}</p>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveCategory(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCategory(idx, 1)}
                    disabled={idx === categories.length - 1}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEditCategory(cat)}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {universities.map((u, idx) => (
            <div
              key={u.id}
              draggable
              onDragStart={() => setDragUniIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragUniIdx === null || dragUniIdx === idx) return;
                const copy = [...universities];
                const [moved] = copy.splice(dragUniIdx, 1);
                copy.splice(idx, 0, moved);
                setDragUniIdx(null);
                void persistUniOrder(copy);
              }}
              className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-4 border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-md transition flex items-center gap-3.5"
            >
              <div className="cursor-grab text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0">
                <GripVertical className="w-4 h-4" />
              </div>

              <div
                className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-bold text-xs text-white shadow-inner overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${u.primaryHex}, ${u.accentHex})`,
                }}
              >
                {u.logoUrl ? (
                  <img src={u.logoUrl} alt={u.shortCode} className="w-full h-full object-cover bg-white" />
                ) : (
                  u.shortCode
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-[#0b1630] dark:text-[#f5d77a]">
                    {u.shortCode}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      u.active !== false ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </div>
                <p className="font-semibold text-sm text-[#0b1630] dark:text-white truncate mt-1">
                  {u.nameEn}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-['Anek_Bangla']">
                  {u.nameBn} • {u.cityEn}
                </p>
                <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full border border-black/10" style={{ backgroundColor: u.primaryHex }} />
                    {u.primaryHex}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full border border-black/10" style={{ backgroundColor: u.accentHex }} />
                    {u.accentHex}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => openEditUniversity(u)}
                  className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                  title="Edit"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteUniversity(u)}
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

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0b1630] rounded-[20px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
              <h2 className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
                {editingCat ? 'Edit Category' : 'Add Category'}
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="p-6 space-y-4">
              {!editingCat && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Category Key (slug, e.g. complete_set)
                  </label>
                  <input
                    type="text"
                    value={catForm.id}
                    onChange={(e) => setCatForm((f) => ({ ...f, id: e.target.value }))}
                    placeholder="Auto-generated from English name if blank"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={catForm.nameEn}
                  onChange={(e) => setCatForm((f) => ({ ...f, nameEn: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Name (Bangla) *
                </label>
                <input
                  type="text"
                  required
                  value={catForm.nameBn}
                  onChange={(e) => setCatForm((f) => ({ ...f, nameBn: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-['Anek_Bangla']"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tile Image (WebP &lt; 300KB or URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={catForm.imageUrl}
                    onChange={(e) => setCatForm((f) => ({ ...f, imageUrl: e.target.value }))}
                    placeholder="https://..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                  <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    {catUploadPct !== null ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleCatUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={catForm.active}
                  onChange={(e) => setCatForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#d4af37]"
                />
                <span>Active on storefront</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* University Modal */}
      {uniModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b1630] rounded-[20px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
              <h2 className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
                {editingUni ? `Edit ${editingUni.shortCode}` : 'Add University'}
              </h2>
              <button
                type="button"
                onClick={() => setUniModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUniversity} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Short Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={uniForm.shortCode}
                    onChange={(e) => setUniForm((f) => ({ ...f, shortCode: e.target.value }))}
                    placeholder="DU / BUET / NSU"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
                {!editingUni && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      ID Slug
                    </label>
                    <input
                      type="text"
                      value={uniForm.id}
                      onChange={(e) => setUniForm((f) => ({ ...f, id: e.target.value }))}
                      placeholder="du"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  University Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={uniForm.nameEn}
                  onChange={(e) => setUniForm((f) => ({ ...f, nameEn: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  University Name (Bangla) *
                </label>
                <input
                  type="text"
                  required
                  value={uniForm.nameBn}
                  onChange={(e) => setUniForm((f) => ({ ...f, nameBn: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-['Anek_Bangla']"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Primary Gown Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={uniForm.primaryHex}
                      onChange={(e) => setUniForm((f) => ({ ...f, primaryHex: e.target.value }))}
                      className="w-10 h-10 rounded-xl border border-slate-200 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={uniForm.primaryHex}
                      onChange={(e) => setUniForm((f) => ({ ...f, primaryHex: e.target.value }))}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Accent Hood/Trim Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={uniForm.accentHex}
                      onChange={(e) => setUniForm((f) => ({ ...f, accentHex: e.target.value }))}
                      className="w-10 h-10 rounded-xl border border-slate-200 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={uniForm.accentHex}
                      onChange={(e) => setUniForm((f) => ({ ...f, accentHex: e.target.value }))}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    City (EN)
                  </label>
                  <input
                    type="text"
                    value={uniForm.cityEn}
                    onChange={(e) => setUniForm((f) => ({ ...f, cityEn: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    City (BN)
                  </label>
                  <input
                    type="text"
                    value={uniForm.cityBn}
                    onChange={(e) => setUniForm((f) => ({ ...f, cityBn: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-['Anek_Bangla']"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Logo Image (WebP &lt; 300KB or URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={uniForm.logoUrl}
                    onChange={(e) => setUniForm((f) => ({ ...f, logoUrl: e.target.value }))}
                    placeholder="https://..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                  <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    {uniUploadPct !== null ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUniUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={uniForm.active}
                  onChange={(e) => setUniForm((f) => ({ ...f, active: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#d4af37]"
                />
                <span>Show on storefront</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUniModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save University'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
