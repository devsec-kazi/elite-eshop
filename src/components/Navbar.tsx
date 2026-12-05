import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Search, ShoppingCart, X, PackageSearch, Phone, Facebook, Instagram, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { BUSINESS_CONFIG } from '../config/business';

export const Navbar: React.FC = () => {
  const { lang, toggleLang, cartCount, setCartOpen, cartPulseKey, settings } = useStore();
  const t = getCopy(lang);
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const whatsapp = (settings.whatsapp || BUSINESS_CONFIG.whatsappDigits).replace(/\D/g, '').replace(/^0/, '880');
  const phone = settings.phone || BUSINESS_CONFIG.phone;
  const fullUrl = (value: string) => value.startsWith('http') ? value : `https://${value}`;
  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    setSearchOpen(false);
    navigate(query ? `/shop?q=${encodeURIComponent(query)}` : '/shop');
  };
  const navLinkClass = ({ isActive }: { isActive: boolean }) => `inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors hover:text-[#7b1e2b] ${isActive ? 'text-[#7b1e2b]' : 'text-slate-600'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#eadde0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 font-serif text-lg font-semibold tracking-tight text-[#54131e] sm:text-xl">
          {settings.logoUrl && <img src={settings.logoUrl} alt="" className="h-9 w-9 rounded-lg object-contain" />}
          <span className="truncate">{settings.shopName || BUSINESS_CONFIG.brandName}</span>
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          <NavLink to="/shop" className={navLinkClass}>{t.nav.shop}</NavLink>
          <NavLink to="/bulk-orders" className={navLinkClass}>{t.nav.bulk}</NavLink>
          <NavLink to="/track" className={navLinkClass}><PackageSearch className="h-4 w-4 text-[#7b1e2b]" />{t.nav.track}</NavLink>
          <NavLink to="/account" className={navLinkClass}>{t.nav.account}</NavLink>
          <div className="relative">
            <button type="button" onClick={() => setContactOpen((open) => !open)} aria-expanded={contactOpen} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#54131e]"><Phone className="h-4 w-4" />Contact</button>
            {contactOpen && <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl border border-[#eadde0] bg-white p-3 shadow-xl">
              <a href={`tel:${phone.replace(/\s+/g, '')}`} className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-[#fff6f7]"><Phone className="h-4 w-4 text-[#7b1e2b]" />{phone}</a>
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-[#fff6f7]"><MessageCircle className="h-4 w-4 text-[#7b1e2b]" />WhatsApp</a>
              <a href={fullUrl(settings.facebookUrl || BUSINESS_CONFIG.facebookUrl)} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-[#fff6f7]"><Facebook className="h-4 w-4 text-[#7b1e2b]" />Facebook</a>
              <a href={fullUrl(settings.instagramUrl || BUSINESS_CONFIG.instagramUrl)} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-[#fff6f7]"><Instagram className="h-4 w-4 text-[#7b1e2b]" />Instagram</a>
              <Link to="/track" onClick={() => setContactOpen(false)} className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-[#fff6f7]"><PackageSearch className="h-4 w-4 text-[#7b1e2b]" />{t.nav.track}</Link>
            </div>}
          </div>
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link to="/track" aria-label={t.nav.track} title={t.nav.track} className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#eadde0] text-[#54131e] transition hover:border-[#7b1e2b]"><PackageSearch className="h-4 w-4" /></Link>
          <button type="button" onClick={() => setContactOpen((open) => !open)} aria-label="Contact" title="Contact" className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#eadde0] text-[#54131e] transition hover:border-[#7b1e2b] md:hidden"><Phone className="h-4 w-4" /></button>
          <button type="button" onClick={() => setSearchOpen((open) => !open)} aria-label="Search" className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-lg text-[#54131e] transition hover:bg-[#fff6f7]"><Search className="h-5 w-5" /></button>
          <button type="button" onClick={toggleLang} className="min-h-[40px] min-w-[40px] rounded-lg border border-[#eadde0] px-2.5 text-xs font-semibold text-[#54131e] transition hover:border-[#7b1e2b]">{lang.toUpperCase()}</button>
          <motion.button key={cartPulseKey} type="button" onClick={() => setCartOpen(true)} aria-label={`${t.nav.cart}, ${cartCount} items`} initial={cartPulseKey > 0 ? { scale: 1 } : false} animate={cartPulseKey > 0 ? { scale: [1, 1.16, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} className="relative flex h-10 min-w-10 items-center justify-center rounded-xl bg-[#6f1725] px-2 text-white transition hover:bg-[#54131e]">
            <ShoppingCart className="h-5 w-5" />
            {cartCount > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#f7e9eb] px-1 text-[10px] font-bold text-[#54131e]">{cartCount > 99 ? '99+' : cartCount}</span>}
          </motion.button>
        </div>
      </div>
      {contactOpen && <div className="border-t border-[#eadde0] bg-white px-4 py-2 md:hidden"><div className="mx-auto flex max-w-7xl flex-wrap gap-2"><a href={`https://wa.me/${whatsapp}`} className="rounded-lg px-3 py-2 text-xs text-[#54131e]">WhatsApp</a><a href={`tel:${phone.replace(/\s+/g, '')}`} className="rounded-lg px-3 py-2 text-xs text-[#54131e]">{phone}</a><a href={fullUrl(settings.facebookUrl || BUSINESS_CONFIG.facebookUrl)} className="rounded-lg px-3 py-2 text-xs text-[#54131e]">Facebook</a><a href={fullUrl(settings.instagramUrl || BUSINESS_CONFIG.instagramUrl)} className="rounded-lg px-3 py-2 text-xs text-[#54131e]">Instagram</a></div></div>}
      {searchOpen && <div className="border-t border-[#eadde0] bg-white px-4 py-2.5"><form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl gap-2"><input type="search" autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search products..." className="min-w-0 flex-1 rounded-xl border border-[#eadde0] bg-[#fffafa] px-3 py-2 text-sm outline-none focus:border-[#7b1e2b]" /><button type="submit" className="rounded-xl bg-[#6f1725] px-4 py-2 text-sm font-semibold text-white">Search</button><button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search" className="rounded-xl border border-[#eadde0] px-3 text-[#54131e]"><X className="h-4 w-4" /></button></form></div>}
    </header>
  );
};
