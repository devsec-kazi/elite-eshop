import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import {
  IMG_BACHELOR,
  IMG_CERTIFICATE,
  IMG_MASTERS,
  IMG_PHD,
  IMG_STOLES,
} from '../data/seedCatalog';
import { HeroSlider } from '../components/HeroSlider';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { SeoHead } from '../components/SeoHead';

const CATEGORY_TILES = [
  { key: 'complete_set', en: 'Complete Sets', bn: 'সম্পূর্ণ সেট', image: IMG_BACHELOR },
  { key: 'gown', en: 'Gowns', bn: 'গাউন', image: IMG_MASTERS },
  { key: 'cap', en: 'Caps & Tams', bn: 'ক্যাপ ও ট্যাম', image: IMG_PHD },
  { key: 'hood_stole', en: 'Hoods & Stoles', bn: 'হুড ও স্টোল', image: IMG_STOLES },
  { key: 'custom', en: 'Custom Crest', bn: 'কাস্টম ক্রেস্ট', image: IMG_STOLES },
  { key: 'accessory', en: 'Accessories', bn: 'অ্যাক্সেসরিজ', image: IMG_CERTIFICATE },
];

export const HomePage: React.FC = () => {
  const { lang, products, loadingCatalog } = useStore();
  const t = getCopy(lang);

  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);

  const fallbackArrivals = newArrivals.length >= 2 ? newArrivals : products.slice(0, 4);
  const fallbackBest = bestSellers.length >= 2 ? bestSellers : products.slice(4, 8);

  return (
    <div>
      <SeoHead
        title={lang === 'bn' ? 'সমাবর্তন গাউন, ক্যাপ ও রেগালিয়া' : 'Academic Gowns, Caps & Regalia in Bangladesh'}
        description="Buy or rent tailored convocation gowns, mortarboards, hoods, and stoles across Bangladesh."
      />

      {/* 1. Full-width Hero Slider directly below header */}
      <HeroSlider />

      {/* 2. Shop by Category: square image tiles with just the category name */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6">
        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B1B2B] mb-5">
          {t.home.shopByCategory}
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 sm:gap-4">
          {CATEGORY_TILES.map((cat) => (
            <Link
              key={cat.key}
              to={`/shop?category=${cat.key}`}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <div className="w-full aspect-square rounded-lg overflow-hidden bg-[#F4F4F5] border border-black/[0.08]">
                <ProductImage
                  src={cat.image}
                  alt={lang === 'bn' ? cat.bn : cat.en}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <span className="text-xs sm:text-sm font-medium text-[#0B1B2B] truncate max-w-full">
                {lang === 'bn' ? cat.bn : cat.en}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. New Arrivals (2-per-row mobile, 3 tablet, 4 desktop) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B1B2B]">
            {t.home.newArrivals}
          </h2>
          <Link to="/shop" className="text-xs sm:text-sm font-semibold text-[#9E7822] hover:underline">
            {t.home.viewAll}
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {loadingCatalog && products.length === 0
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : fallbackArrivals.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      {/* 4. Best Sellers (2-per-row mobile, 3 tablet, 4 desktop) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B1B2B]">
            {t.home.bestSellers}
          </h2>
          <Link to="/shop" className="text-xs sm:text-sm font-semibold text-[#9E7822] hover:underline">
            {t.home.viewAll}
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {loadingCatalog && products.length === 0
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : fallbackBest.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      {/* 5. One Slim Rent-vs-Buy Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <div className="bg-[#0B1B2B] text-white rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-white">
              {t.home.rentBannerTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">{t.home.rentBannerSub}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/shop?mode=buy"
              className="px-4 py-2.5 bg-white text-[#0B1B2B] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#F4F4F5] transition-colors whitespace-nowrap"
            >
              {t.home.rentBannerBuyCta}
            </Link>
            <Link
              to="/shop?mode=rent"
              className="px-4 py-2.5 bg-[#C59B38] text-[#0B1B2B] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#d6ad49] transition-colors whitespace-nowrap"
            >
              {t.home.rentBannerRentCta}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
