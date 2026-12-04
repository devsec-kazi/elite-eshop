import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, ChevronDown, Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { BUSINESS_CONFIG, formatBDT } from '../config/business';
import { ProductImage } from '../components/ProductImage';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { lang, products, addToCart, wishlistIds, toggleWishlist } = useStore();
  const t = getCopy(lang);

  const product = products.find((p) => p.slug === slug) || products[0];
  const wished = wishlistIds.includes(product.id);
  const addBtnRef = useRef<HTMLButtonElement | null>(null);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [mode, setMode] = useState<'buy' | 'rent'>(product.allowBuy ? 'buy' : 'rent');
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'M');
  const [rentalEventDate, setRentalEventDate] = useState('');
  const [customText, setCustomText] = useState('');
  const [justAdded, setJustAdded] = useState(false);
  const [dateError, setDateError] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<'size' | 'delivery' | 'policy' | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setMode(product.allowBuy ? 'buy' : 'rent');
    setSelectedColorIdx(0);
    setSelectedSize(product.sizes[0] || 'M');
    setCustomText('');
    setDateError(false);
    setJustAdded(false);
  }, [product]);

  const name = lang === 'bn' ? product.nameBn : product.nameEn;
  const selectedColor = product.colors[selectedColorIdx] || {
    nameEn: 'Classic',
    nameBn: 'ক্লাসিক',
    hex: '#0B1B2B',
  };

  const activePrice = mode === 'rent' ? product.rentPrice : product.buyPrice;
  const hasSale =
    mode === 'buy' &&
    typeof product.compareAtPrice === 'number' &&
    product.compareAtPrice > product.buyPrice;

  const related = products
    .filter((p) => p.id !== product.id && (p.category === product.category || p.degreeLevel === product.degreeLevel))
    .slice(0, 4);

  const handleAdd = () => {
    if (mode === 'rent' && !rentalEventDate) {
      setDateError(true);
      return;
    }
    setDateError(false);

    const cartKey = `${product.id}_${mode}_${selectedColor.nameEn}_${selectedSize}_${rentalEventDate || 'none'}_${customText.trim()}`;
    addToCart(
      {
        cartKey,
        productId: product.id,
        slug: product.slug,
        nameEn: product.nameEn,
        nameBn: product.nameBn,
        image: product.images[0],
        mode,
        colorNameEn: selectedColor.nameEn,
        colorNameBn: selectedColor.nameBn,
        colorHex: selectedColor.hex,
        size: selectedSize,
        quantity: 1,
        unitPrice: activePrice,
        depositPerUnit: mode === 'rent' ? product.rentDeposit : 0,
        rentDays: product.rentDays,
        rentalEventDate: mode === 'rent' ? rentalEventDate : undefined,
        customEmbroideryText: customText.trim() || undefined,
      },
      addBtnRef.current
    );
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const toggleAccordion = (key: 'size' | 'delivery' | 'policy') => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <SeoHead
        title={name}
        description={lang === 'bn' ? product.descriptionBn : product.descriptionEn}
      />

      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-medium text-slate-600 hover:text-[#0B1B2B]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{t.product.backToShop}</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Square Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square w-full rounded-lg overflow-hidden bg-[#F4F4F5] border border-black/[0.08]">
            <ProductImage
              src={product.images[activeImageIdx] || product.images[0]}
              alt={name}
              eager
              className="w-full h-full object-cover"
            />
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-2.5">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square rounded-lg overflow-hidden border transition-colors ${
                    activeImageIdx === idx ? 'border-[#0B1B2B]' : 'border-black/10'
                  }`}
                >
                  <ProductImage src={img} alt={`${name} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Clean Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">
                {name}
              </h1>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Wishlist"
                className="min-w-[44px] min-h-[44px] rounded-lg border border-black/10 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                <Heart
                  className={`w-5 h-5 ${
                    wished ? 'fill-[#9E1B32] text-[#9E1B32]' : 'text-[#0B1B2B]'
                  }`}
                />
              </button>
            </div>
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="text-2xl font-semibold text-[#0B1B2B]">
                {formatBDT(activePrice)}
              </span>
              {hasSale && product.compareAtPrice && (
                <span className="text-sm text-slate-400 line-through">
                  {formatBDT(product.compareAtPrice)}
                </span>
              )}
              {mode === 'rent' && (
                <span className="text-xs text-slate-500">
                  + {formatBDT(product.rentDeposit)} {t.product.refundableDeposit.toLowerCase()}
                </span>
              )}
            </div>
          </div>

          {/* Buy / Rent Sliding Toggle */}
          {product.allowRent && product.rentPrice > 0 && (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F4F4F5] rounded-lg max-w-sm">
              {product.allowBuy && (
                <button
                  type="button"
                  onClick={() => setMode('buy')}
                  className="relative min-h-[44px] py-2 rounded-lg text-xs font-semibold z-10"
                >
                  {mode === 'buy' && (
                    <motion.span
                      layoutId="pdpModePill"
                      className="absolute inset-0 bg-white rounded-lg shadow-xs -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}
                  <span className="text-[#0B1B2B]">
                    {t.product.buyOption} · {formatBDT(product.buyPrice)}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setMode('rent')}
                className="relative min-h-[44px] py-2 rounded-lg text-xs font-semibold z-10"
              >
                {mode === 'rent' && (
                  <motion.span
                    layoutId="pdpModePill"
                    className="absolute inset-0 bg-[#0B1B2B] rounded-lg shadow-xs -z-10"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  />
                )}
                <span className={mode === 'rent' ? 'text-white' : 'text-slate-600'}>
                  {t.product.rentOption} · {formatBDT(product.rentPrice)}
                </span>
              </button>
            </div>
          )}

          {/* Color Selector with sliding ring */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">
              {t.product.selectColor}:{' '}
              <span className="text-[#0B1B2B]">
                {lang === 'bn' ? selectedColor.nameBn : selectedColor.nameEn}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.colors.map((c, idx) => (
                <button
                  key={c.nameEn}
                  type="button"
                  onClick={() => setSelectedColorIdx(idx)}
                  aria-label={c.nameEn}
                  className="relative w-11 h-11 rounded-lg border border-black/15 flex items-center justify-center active:scale-95 transition-transform"
                  style={{ backgroundColor: c.hex }}
                >
                  {selectedColorIdx === idx && (
                    <motion.span
                      layoutId="pdpColorRing"
                      className="absolute -inset-1 rounded-xl border-2 border-[#C59B38] pointer-events-none"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Size Selector with sliding highlight */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">{t.product.selectSize}</div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className="relative min-w-[48px] min-h-[44px] px-3.5 py-2 rounded-lg border border-black/15 text-xs font-medium z-10 active:scale-95 transition-transform"
                >
                  {selectedSize === sz && (
                    <motion.span
                      layoutId="pdpSizeHighlight"
                      className="absolute inset-0 bg-[#0B1B2B] rounded-lg -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}
                  <span className={selectedSize === sz ? 'text-white' : 'text-[#0B1B2B]'}>
                    {sz}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Rental Date Picker */}
          {mode === 'rent' && (
            <div className="space-y-1.5 max-w-xs">
              <label htmlFor="rental-date" className="block text-xs font-medium text-slate-700">
                {t.product.eventDate} ({product.rentDays} {t.product.days})
              </label>
              <input
                id="rental-date"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={rentalEventDate}
                onChange={(e) => {
                  setRentalEventDate(e.target.value);
                  setDateError(false);
                }}
                className={`w-full min-h-[44px] px-3 py-2 bg-[#F4F4F5] border rounded-lg text-sm ${
                  dateError ? 'border-red-600' : 'border-black/15'
                }`}
              />
            </div>
          )}

          {/* Custom Embroidery */}
          {product.customizable && (
            <div className="space-y-1.5 max-w-sm">
              <label htmlFor="custom-text" className="block text-xs font-medium text-slate-700">
                {t.product.customNote}
              </label>
              <input
                id="custom-text"
                type="text"
                maxLength={80}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder={t.product.customPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 bg-[#F4F4F5] border border-black/10 rounded-lg text-base sm:text-sm"
              />
            </div>
          )}

          {/* One Primary Add to Cart Button */}
          <motion.button
            ref={addBtnRef}
            type="button"
            disabled={product.stock <= 0}
            onClick={handleAdd}
            whileTap={{ scale: 0.96 }}
            className="w-full sm:w-auto sm:min-w-[240px] min-h-[48px] py-3 px-6 bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg hover:bg-[#132A42] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4 text-[#C59B38]" />
                <span>{t.product.addedFeedback}</span>
              </>
            ) : (
              t.product.addToCart
            )}
          </motion.button>

          {/* Smooth Collapsed Accordions */}
          <div className="border-t border-black/10 divide-y divide-black/10 pt-2">
            <div>
              <button
                type="button"
                onClick={() => toggleAccordion('size')}
                className="w-full min-h-[44px] py-3.5 flex items-center justify-between text-xs font-semibold text-[#0B1B2B]"
              >
                <span>{t.product.sizeGuide}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    openAccordion === 'size' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {openAccordion === 'size' && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="pb-4 overflow-x-auto"
                  >
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-black/10 text-slate-500">
                          <th className="py-2 pr-3">Size</th>
                          <th className="py-2 pr-3">Height</th>
                          <th className="py-2 pr-3">Chest</th>
                          <th className="py-2">Length</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06] tabular-nums">
                        {BUSINESS_CONFIG.sizeChart.map((row) => (
                          <tr key={row.size}>
                            <td className="py-2 pr-3 font-semibold text-[#0B1B2B]">{row.size}</td>
                            <td className="py-2 pr-3 text-slate-600">{row.heightRange}</td>
                            <td className="py-2 pr-3 text-slate-600">{row.chest}</td>
                            <td className="py-2 text-slate-600">{row.gownLength}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div>
              <button
                type="button"
                onClick={() => toggleAccordion('delivery')}
                className="w-full min-h-[44px] py-3.5 flex items-center justify-between text-xs font-semibold text-[#0B1B2B]"
              >
                <span>{t.product.deliveryInfo}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    openAccordion === 'delivery' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {openAccordion === 'delivery' && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="pb-4 text-xs text-slate-600 space-y-1.5"
                  >
                    <p>Dhaka: {formatBDT(BUSINESS_CONFIG.delivery.dhakaFee)} (24 hours)</p>
                    <p>Outside Dhaka: {formatBDT(BUSINESS_CONFIG.delivery.outsideDhakaFee)} (48–72 hours)</p>
                    <p>7-day unworn size exchange on purchases.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div>
              <button
                type="button"
                onClick={() => toggleAccordion('policy')}
                className="w-full min-h-[44px] py-3.5 flex items-center justify-between text-xs font-semibold text-[#0B1B2B]"
              >
                <span>{t.product.rentalPolicy}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    openAccordion === 'policy' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {openAccordion === 'policy' && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="pb-4 text-xs text-slate-600 space-y-1.5"
                  >
                    <p>Deposit refunded within 24 hours after return inspection.</p>
                    <p>Dry-cleaning and steaming included.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Related Items */}
      {related.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-black/[0.08]">
          <h2 className="font-serif text-xl font-semibold text-[#0B1B2B]">{t.product.relatedTitle}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
