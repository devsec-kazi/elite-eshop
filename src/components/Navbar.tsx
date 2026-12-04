import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Search, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';

export const Navbar: React.FC = () => {
  const { lang, toggleLang, cartCount, setCartOpen, cartPulseKey } = useStore();
  const t = getCopy(lang);
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1B2B] ${
      isActive
        ? 'text-[#0B1B2B] underline underline-offset-8 decoration-[#C59B38] decoration-2'
        : 'text-slate-600'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-black/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 sm:gap-8">
        <Link
          to="/"
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#0B1B2B] whitespace-nowrap shrink-0"
        >
          Elite Convocation
        </Link>

        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          <NavLink to="/shop" className={navLinkClass}>
            {t.nav.shop}
          </NavLink>
          <NavLink to="/bulk-orders" className={navLinkClass}>
            {t.nav.bulk}
          </NavLink>
          <NavLink to="/track" className={navLinkClass}>
            {t.nav.track}
          </NavLink>
          <NavLink to="/account" className={navLinkClass}>
            {t.nav.account}
          </NavLink>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0B1B2B] rounded-lg hover:bg-[#F4F4F5] active:scale-95 transition-transform"
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="min-w-[44px] min-h-[44px] px-2.5 text-xs font-semibold text-[#0B1B2B] border border-black/15 rounded-lg hover:border-[#0B1B2B] active:scale-95 transition-transform whitespace-nowrap shrink-0"
            aria-label={lang === 'en' ? 'Switch to Bangla' : 'Switch to English'}
          >
            {lang === 'en' ? 'বাংলা' : 'EN'}
          </button>

          <motion.button
            key={cartPulseKey}
            data-cart-target="true"
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={t.nav.cart}
            initial={cartPulseKey > 0 ? { scale: 1 } : false}
            animate={cartPulseKey > 0 ? { scale: [1, 1.15, 0.96, 1] } : undefined}
            whileTap={{ scale: 0.94 }}
            transition={{ duration: 0.28 }}
            className="min-w-[44px] min-h-[44px] px-3 rounded-lg bg-[#0B1B2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#132A42] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4 text-[#C59B38]" aria-hidden="true" />
            <motion.span
              key={`cnt-${cartCount}`}
              initial={cartCount > 0 ? { scale: 1.3 } : false}
              animate={{ scale: 1 }}
              transition={{ duration: 0.2 }}
              className="tabular-nums"
            >
              {cartCount}
            </motion.span>
          </motion.button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-black/[0.06] bg-white px-4 py-2.5">
          <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex gap-2">
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.shop.searchPlaceholder}
              className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#F4F4F5] border border-black/10 rounded-lg text-base sm:text-sm text-[#0B1B2B]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 bg-[#0B1B2B] text-white text-xs font-semibold rounded-lg"
            >
              {t.nav.shop}
            </button>
          </form>
        </div>
      )}
    </header>
  );
};
