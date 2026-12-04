import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { formatBDT } from '../config/business';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

export const ShopPage: React.FC = () => {
  const { lang, products, universities, loadingCatalog } = useStore();
  const t = getCopy(lang);
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [uniFilter, setUniFilter] = useState(searchParams.get('uni') || 'all');
  const [modeFilter, setModeFilter] = useState<'all' | 'buy' | 'rent'>(
    (searchParams.get('mode') as 'all' | 'buy' | 'rent') || 'all'
  );
  const [sizeFilter, setSizeFilter] = useState('all');
  const [colorFilter, setColorFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState<number>(7000);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const q = searchParams.get('q');
    const urlCat = searchParams.get('category');
    const urlUni = searchParams.get('uni');
    const urlMode = searchParams.get('mode');
    if (q !== null) setSearch(q);
    if (urlCat) setCategory(urlCat);
    if (urlUni) setUniFilter(urlUni);
    if (urlMode === 'buy' || urlMode === 'rent') setModeFilter(urlMode);
  }, [searchParams]);

  const allSizes = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => p.sizes.forEach((sz) => s.add(sz)));
    return Array.from(s);
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (uniFilter !== 'all' && !p.universityIds.includes(uniFilter)) return false;
      if (modeFilter === 'buy' && !p.allowBuy) return false;
      if (modeFilter === 'rent' && !p.allowRent) return false;
      if (sizeFilter !== 'all' && !p.sizes.includes(sizeFilter)) return false;

      if (colorFilter !== 'all') {
        const joined = p.colors.map((c) => `${c.nameEn} ${c.nameBn}`.toLowerCase()).join(' ');
        const matchMap: Record<string, string[]> = {
          navy: ['navy', 'blue', 'নেভি', 'নীল'],
          crimson: ['crimson', 'maroon', 'burgundy', 'লাল', 'মেরুন', 'ক্রিমসন'],
          emerald: ['emerald', 'green', 'সবুজ'],
          black: ['black', 'charcoal', 'কালো'],
          gold: ['gold', 'brass', 'সোনালি'],
        };
        if (!matchMap[colorFilter]?.some((kw) => joined.includes(kw))) return false;
      }

      const activePrice = modeFilter === 'rent' && p.allowRent ? p.rentPrice : p.buyPrice;
      if (activePrice > maxPrice) return false;

      if (q) {
        const hay = `${p.nameEn} ${p.nameBn} ${p.universityIds.join(' ')} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, category, uniFilter, modeFilter, sizeFilter, colorFilter, maxPrice]);

  const resetAll = () => {
    setSearch('');
    setCategory('all');
    setUniFilter('all');
    setModeFilter('all');
    setSizeFilter('all');
    setColorFilter('all');
    setMaxPrice(7000);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <SeoHead
        title={t.shop.title}
        description="Shop academic gowns, caps, hoods, and stoles across Bangladesh."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
        <div className="flex items-baseline gap-3">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">
            {t.shop.title}
          </h1>
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} {t.shop.items}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.shop.searchPlaceholder}
            className="flex-1 sm:w-64 px-3.5 py-2 bg-[#F4F4F5] border border-black/10 rounded-lg text-sm text-[#0B1B2B]"
          />
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-black/15 rounded-lg text-xs font-medium text-[#0B1B2B]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
        </div>
      </div>

      {/* Compact Filter Panel */}
      {filtersOpen && (
        <div className="bg-[#F4F4F5] rounded-lg p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600">Mode</label>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | 'buy' | 'rent')}
              className="w-full px-2.5 py-2 bg-white border border-black/10 rounded-lg text-xs"
            >
              <option value="all">{t.shop.allModes}</option>
              <option value="buy">{t.shop.buyOnly}</option>
              <option value="rent">{t.shop.rentOnly}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-2.5 py-2 bg-white border border-black/10 rounded-lg text-xs"
            >
              <option value="all">{t.shop.allCategories}</option>
              <option value="complete_set">Complete Sets</option>
              <option value="gown">Gowns</option>
              <option value="cap">Caps &amp; Tams</option>
              <option value="hood_stole">Hoods &amp; Stoles</option>
              <option value="custom">Custom</option>
              <option value="accessory">Accessories</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600">University</label>
            <select
              value={uniFilter}
              onChange={(e) => setUniFilter(e.target.value)}
              className="w-full px-2.5 py-2 bg-white border border-black/10 rounded-lg text-xs"
            >
              <option value="all">{t.shop.allUniversities}</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.shortCode}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600">Color</label>
            <select
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              className="w-full px-2.5 py-2 bg-white border border-black/10 rounded-lg text-xs"
            >
              <option value="all">All</option>
              <option value="navy">Navy</option>
              <option value="crimson">Crimson</option>
              <option value="emerald">Emerald</option>
              <option value="black">Black</option>
              <option value="gold">Gold</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600">Size</label>
            <select
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
              className="w-full px-2.5 py-2 bg-white border border-black/10 rounded-lg text-xs"
            >
              <option value="all">{t.shop.allSizes}</option>
              {allSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 space-y-1">
              <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                <span>Max</span>
                <span>{formatBDT(maxPrice)}</span>
              </div>
              <input
                type="range"
                min={500}
                max={7000}
                step={250}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#0B1B2B]"
              />
            </div>
            <button
              type="button"
              onClick={resetAll}
              aria-label={t.shop.resetFilters}
              className="p-2 bg-white border border-black/10 rounded-lg text-slate-600 hover:text-[#0B1B2B]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2-per-row mobile, 3 tablet, 4 desktop Product Grid */}
      {loadingCatalog && products.length === 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#F4F4F5] rounded-lg p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">{t.shop.noResults}</p>
          <button
            type="button"
            onClick={resetAll}
            className="px-4 py-2 bg-[#0B1B2B] text-white text-xs font-medium rounded-lg"
          >
            {t.shop.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
