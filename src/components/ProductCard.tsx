import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Heart, ShoppingBag } from 'lucide-react';
import { Product } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatBDT } from '../config/business';
import { getCopy } from '../i18n/translations';
import { ProductImage } from './ProductImage';

export const ProductCardSkeleton: React.FC = () => (
  <div className="bg-white border border-black/[0.08] rounded-lg overflow-hidden animate-pulse">
    <div className="aspect-square w-full bg-[#F4F4F5]" />
    <div className="p-3 sm:p-3.5 space-y-2">
      <div className="h-4 bg-[#E4E4E7] rounded w-3/4" />
      <div className="h-4 bg-[#F4F4F5] rounded w-1/2" />
    </div>
  </div>
);

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const { lang, addToCart, wishlistIds, toggleWishlist } = useStore();
  const t = getCopy(lang);
  const name = lang === 'bn' ? product.nameBn : product.nameEn;
  const wished = wishlistIds.includes(product.id);

  const displayPrice = product.allowBuy ? product.buyPrice : product.rentPrice;
  const hasSale =
    product.allowBuy &&
    typeof product.compareAtPrice === 'number' &&
    product.compareAtPrice > product.buyPrice;

  const badgeLabel =
    product.allowRent && product.rentPrice > 0
      ? `${t.shop.buyBadge} · ${t.shop.rentBadge}`
      : t.shop.buyBadge;

  const handleQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const defaultColor = product.colors[0] || {
      nameEn: 'Classic',
      nameBn: 'ক্লাসিক',
      hex: '#0B1B2B',
    };
    const defaultSize = product.sizes[0] || 'M';
    const mode = product.allowBuy ? 'buy' : 'rent';

    addToCart(
      {
        cartKey: `${product.id}_${mode}_${defaultColor.nameEn}_${defaultSize}_none_`,
        productId: product.id,
        slug: product.slug,
        nameEn: product.nameEn,
        nameBn: product.nameBn,
        image: product.images[0],
        mode,
        colorNameEn: defaultColor.nameEn,
        colorNameBn: defaultColor.nameBn,
        colorHex: defaultColor.hex,
        size: defaultSize,
        quantity: 1,
        unitPrice: mode === 'rent' ? product.rentPrice : product.buyPrice,
        depositPerUnit: mode === 'rent' ? product.rentDeposit : 0,
        rentDays: product.rentDays,
      },
      e.currentTarget
    );
  };

  const handleWishlist = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  return (
    <motion.div
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="h-full"
    >
      <Link
        to={`/product/${product.slug}`}
        className="group h-full flex flex-col bg-white border border-black/[0.08] rounded-lg overflow-hidden shadow-xs hover:shadow-md transition-shadow duration-200"
      >
        <div className="relative aspect-square w-full bg-[#F4F4F5] overflow-hidden">
          <ProductImage
            src={product.images[0]}
            alt={name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {/* Wishlist Heart (44x44 tap target) */}
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute top-0.5 right-0.5 w-11 h-11 flex items-center justify-center"
          >
            <motion.span
              key={wished ? 'wished' : 'plain'}
              initial={{ scale: 0.75 }}
              animate={{ scale: wished ? [1, 1.3, 1] : 1 }}
              transition={{ duration: 0.25 }}
              className="w-8 h-8 rounded-lg bg-white/90 border border-black/10 flex items-center justify-center shadow-xs"
            >
              <Heart
                className={`w-4 h-4 ${
                  wished ? 'fill-[#9E1B32] text-[#9E1B32]' : 'text-[#0B1B2B]'
                }`}
                aria-hidden="true"
              />
            </motion.span>
          </button>

          {/* Quick Add to Cart (44x44 tap target) */}
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={product.stock <= 0}
            aria-label={t.product.addToCart}
            title={t.product.addToCart}
            className="absolute bottom-0.5 right-0.5 w-11 h-11 flex items-center justify-center disabled:opacity-40"
          >
            <span className="w-9 h-9 rounded-lg bg-white/95 text-[#0B1B2B] shadow-sm border border-black/10 flex items-center justify-center hover:bg-[#0B1B2B] hover:text-white transition-colors">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </span>
          </button>
        </div>

        <div className="p-3 sm:p-3.5 space-y-1.5">
          <h3 className="text-sm font-semibold text-[#0B1B2B] truncate group-hover:text-[#9E7822] transition-colors">
            {name}
          </h3>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5 tabular-nums truncate">
              <span className="text-sm font-semibold text-[#0B1B2B]">
                {formatBDT(displayPrice)}
              </span>
              {hasSale && product.compareAtPrice && (
                <span className="text-xs text-slate-400 line-through">
                  {formatBDT(product.compareAtPrice)}
                </span>
              )}
            </div>

            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#F4F4F5] text-[#0B1B2B] whitespace-nowrap shrink-0">
              {badgeLabel}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};
