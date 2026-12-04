import React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT } from '../config/business';
import { getCopy } from '../i18n/translations';
import { ProductImage } from './ProductImage';

export const CartDrawerPreview: React.FC = () => {
  const { lang, cart, cartOpen, setCartOpen, updateCartQty, removeFromCart, clearCart } = useStore();
  const t = getCopy(lang);

  if (!cartOpen) return null;

  const itemsTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const depositTotal = cart.reduce(
    (sum, item) => sum + (item.mode === 'rent' ? item.depositPerUnit * item.quantity : 0),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => setCartOpen(false)}
    >
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl"
      >
        <div className="px-5 py-3.5 border-b border-black/[0.08] flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-[#0B1B2B]">
            {t.common.cartTitle} ({cart.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label={t.product.close}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-[#0B1B2B] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="text-sm text-slate-500">{t.common.cartEmpty}</p>
              <Link
                to="/shop"
                onClick={() => setCartOpen(false)}
                className="inline-flex min-h-[44px] items-center px-5 py-2.5 bg-[#0B1B2B] text-white text-sm font-medium rounded-lg"
              >
                {t.nav.shop}
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.cartKey}
                className="flex gap-3.5 pb-4 border-b border-black/[0.06] last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F4F4F5] shrink-0">
                  <ProductImage src={item.image} alt={lang === 'bn' ? item.nameBn : item.nameEn} />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="text-sm font-semibold text-[#0B1B2B] truncate hover:text-[#9E7822]"
                    >
                      {lang === 'bn' ? item.nameBn : item.nameEn}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.cartKey)}
                      aria-label="Remove"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-slate-500">
                    {item.mode === 'rent' ? t.shop.rentBadge : t.shop.buyBadge} ·{' '}
                    {lang === 'bn' ? item.colorNameBn : item.colorNameEn} · {item.size}
                  </p>

                  <div className="pt-1 flex items-center justify-between">
                    <div className="inline-flex items-center border border-black/15 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.cartKey, item.quantity - 1)}
                        aria-label="Decrease"
                        className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-[#0B1B2B] active:bg-[#F4F4F5]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-7 text-center overflow-hidden">
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span
                            key={item.quantity}
                            initial={{ y: 8, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: -8, opacity: 0 }}
                            transition={{ duration: 0.16 }}
                            className="inline-block text-xs font-semibold tabular-nums"
                          >
                            {item.quantity}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.cartKey, item.quantity + 1)}
                        aria-label="Increase"
                        className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-[#0B1B2B] active:bg-[#F4F4F5]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold tabular-nums text-[#0B1B2B]">
                      {formatBDT(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 pb-safe border-t border-black/[0.08] bg-[#F4F4F5] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t.common.subtotal}</span>
              <span className="font-semibold tabular-nums text-[#0B1B2B]">{formatBDT(itemsTotal)}</span>
            </div>
            {depositTotal > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>{t.product.refundableDeposit}</span>
                <span className="tabular-nums font-medium">{formatBDT(depositTotal)}</span>
              </div>
            )}
            <div className="flex gap-2">
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="flex-1 min-h-[44px] py-2.5 px-4 bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg flex items-center justify-center hover:bg-[#132A42] active:scale-[0.97] transition-transform"
              >
                {t.common.checkout}
              </Link>
              <button
                type="button"
                onClick={clearCart}
                className="min-h-[44px] px-4 py-2.5 border border-black/15 bg-white text-xs font-medium text-slate-600 hover:text-red-700 rounded-lg"
              >
                {t.common.clearCart}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
