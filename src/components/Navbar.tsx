import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Search, ShoppingBag, X, PackageSearch } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';

export const Navbar: React.FC = () => {
  const { lang, toggleLang, cartCount, setCartOpen, cartPulseKey, settings } = useStore();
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
    `inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1B2B] ${isActive ? 'text-[#0B1B2B] underline underline-offset-8 decoration-[#C59B38] decoration-2' : 'text-slate-600'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.08] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 font-serif text-lg font-semibold tracking-tight text-[#0B1B2B] sm:text-xl">
          {settings.logoUrl && <img src={settings.logoUrl} alt="" className="h-9 w-9 rounded-lg object-contain" />}
          <span className="truncate">{settings.shopName || 'Elite Convocation'}</span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          <NavLink to="/shop" className={navLinkClass}>{t.nav.shop}</NavLink>
          <NavLink to="/bulk-orders" className={navLinkClass}>{t.nav.bulk}</NavLink>
          <NavLink to="/track" className={navLinkClass}><PackageSearch className="h-4 w-4 text-[#b08a32]" />{t.nav.track}</NavLink>
          <NavLink to="/account" className={navLinkClass}>{t.nav.account}</NavLink>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link to="/track" aria-label={t.nav.track} title={t.nav.track} className="flex h-11 w-11 items-center justify-center rounded-xl border border-black/10 text-[#0B1B2B] transition hover:border-[#C59B38] hover:bg-[#fbf8ee] md:hidden"><PackageSearch className="h-5 w-5" /></Link>
          <button type="button" onClick={() => setSearchOpen((value) => !value)} aria-label="Search" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#0B1B2B] transition hover:bg-[#F4F4F5] active:scale-95">{searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}</button>
          <button type="button" onClick={toggleLang} className="min-h-[44px] min-w-[44px] rounded-lg border border-black/15 px-2.5 text-xs font-semibold text-[#0B1B2B] transition hover:border-[#0B1B2B] active:scale-95" aria-label={lang === 'en' ? 'Switch to Bangla' : 'Switch to English'}>{lang === 'en' ? 'বাংলা' : 'EN'}</button>
          <motion.button key={cartPulseKey} data-cart-target="true" type="button" onClick={() => setCartOpen(true)} aria-label={`${t.nav.cart}, ${cartCount} items`} initial={cartPulseKey > 0 ? { scale: 1 } : false} animate={cartPulseKey > 0 ? { scale: [1, 1.15, 0.96, 1] } : undefined} whileTap={{ scale: 0.94 }} transition={{ duration: 0.28 }} className="hidden min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#0B1B2B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#132A42] sm:inline-flex">
            <ShoppingBag className="h-4 w-4 text-[#C59B38]" />
            <span className="tabular-nums">{cartCount}</span>
          </motion.button>
        </div>
      </div>

      {searchOpen && <div className="border-t border-black/[0.06] bg-white px-4 py-2.5"><form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl gap-2"><input type="search" autoFocus value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={t.shop.searchPlaceholder} className="min-h-[44px] flex-1 rounded-lg border border-black/10 bg-[#F4F4F5] px-3.5 py-2 text-base text-[#0B1B2B] sm:text-sm" /><button type="submit" className="min-h-[44px] rounded-lg bg-[#0B1B2B] px-4 py-2 text-xs font-semibold text-white">{t.nav.shop}</button></form></div>}
    </header>
  );
};
