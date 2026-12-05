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
import { PartnerCarousel } from '../components/PartnerCarousel';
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
    <div className="bg-white">
      <SeoHead
        title={lang === 'bn' ? 'সমাবর্তন গাউন, ক্যাপ ও রেগালিয়া' : 'Academic Gowns, Caps & Regalia in Bangladesh'}
        description="Buy or rent tailored convocation gowns, mortarboards, hoods, and stoles across Bangladesh."
      />
      <HeroSlider />
      <PartnerCarousel />

      <section className="mx-auto max-w-7xl px-4 pb-6 pt-10 sm:px-6 lg:px-8">
        <h2 className="mb-5 font-serif text-xl font-semibold text-[#54131e] sm:text-2xl">{t.home.shopByCategory}</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4">
          {CATEGORY_TILES.map((cat) => (
            <Link key={cat.key} to={`/shop?category=${cat.key}`} className="group flex flex-col items-center gap-2 text-center">
              <div className="aspect-square w-full overflow-hidden rounded-xl border border-[#eadde0] bg-[#fffafa]">
                <ProductImage src={cat.image} alt={lang === 'bn' ? cat.bn : cat.en} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
              </div>
              <span className="max-w-full truncate text-xs font-medium text-[#54131e] sm:text-sm">{lang === 'bn' ? cat.bn : cat.en}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-[#54131e] sm:text-2xl">{t.home.newArrivals}</h2>
          <Link to="/shop" className="text-xs font-semibold text-[#7b1e2b] hover:underline sm:text-sm">{t.home.viewAll}</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {loadingCatalog && products.length === 0
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : fallbackArrivals.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-[#54131e] sm:text-2xl">{t.home.bestSellers}</h2>
          <Link to="/shop" className="text-xs font-semibold text-[#7b1e2b] hover:underline sm:text-sm">{t.home.viewAll}</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {loadingCatalog && products.length === 0
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : fallbackBest.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#6f1725] p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-semibold text-white sm:text-2xl">{t.home.rentBannerTitle}</h2>
            <p className="text-xs text-white/75 sm:text-sm">{t.home.rentBannerSub}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Link to="/shop?mode=buy" className="whitespace-nowrap rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#54131e] transition-colors hover:bg-[#fff3f4] sm:text-sm">{t.home.rentBannerBuyCta}</Link>
            <Link to="/shop?mode=rent" className="whitespace-nowrap rounded-lg border border-white/60 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 sm:text-sm">{t.home.rentBannerRentCta}</Link>
          </div>
        </div>
      </section>
    </div>
  );
};
