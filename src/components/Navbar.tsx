import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Search, ShoppingBag, X, PackageSearch, Phone, Facebook, Instagram, MessageCircle } from 'lucide-react';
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
  const navLinkClass = ({ isActive }: { isActive: boolean }) => `inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#0B1B2B] ${isActive ? 'text-[#0B1B2B] underline underline-offset-8 decoration-[#C59B38] decoration-2' : 'text-slate-600'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.08] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 font-serif text-lg font-semibold tracking-tight text-[#0B1B2B] sm:text-xl">
          {settings.logoUrl && <img src={settings.logoUrl} alt="" className="h-9 w-9 rounded-lg object-contain" />}
          <span className="truncate">{settings.shopName || BUSINESS_CONFIG.brandName}</span>
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          <NavLink to="/shop" className={navLinkClass}>{t.nav.shop}</NavLink>
          <NavLink to="/bulk-orders" className={navLinkClass}>{t.nav.bulk}</NavLink>
          <NavLink to="/track" className={navLinkClass}><PackageSearch className="h-4 w-4 text-[#b08a32]" />{t.nav.track}</NavLink>
          <NavLink to="/account" className={navLinkClass}>{t.nav.account}</NavLink>
          <div className="relative">
            <button type="button" onClick={() => setContactOpen((open) => !open)} aria-expanded={contactOpen} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#0B1B2B] hover:text-[#9e7822]">Contact <span aria-hidden="true">⌄</span></button>
            {contactOpen && <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl border border-black/10 bg-white p-3 shadow-xl">
              <a href={`tel:${phone.replace(/\s+/g, '')}`} className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-slate-50"><Phone className="h-4 w-4 text-[#C59B38]" />{phone}</a>
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-slate-50"><MessageCircle className="h-4 w-4 text-[#25D366]" />WhatsApp / Live chat</a>
              <a href={fullUrl(settings.facebookUrl || BUSINESS_CONFIG.facebookUrl)} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-slate-50"><Facebook className="h-4 w-4 text-[#1877F2]" />Facebook</a>
              <a href={fullUrl(settings.instagramUrl || BUSINESS_CONFIG.instagramUrl)} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-slate-50"><Instagram className="h-4 w-4 text-[#E1306C]" />Instagram</a>
              <Link to="/track" onClick={() => setContactOpen(false)} className="flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm text-slate-700 hover:bg-slate-50"><PackageSearch className="h-4 w-4 text-[#9e7822]" />{t.nav.track}</Link>
            </div>}
          </div>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link to="/track" aria-label={t.nav.track} title={t.nav.track} className="flex h-11 w-11 items-center justify-center rounded-xl border border-black/10 text-[#0B1B2B] transition hover:border-[#C59B38] hover:bg-[#fbf8ee] md:hidden"><PackageSearch className="h-5 w-5" /></Link>
          <button type="button" onClick={() => setContactOpen((open) => !open)} aria-label="Contact" title="Contact" className="flex h-11 w-11 items-center justify-center rounded-xl border border-black/10 text-[#0B1B2B] md:hidden"><MessageCircle className="h-5 w-5" /></button>
          <button type="button" onClick={() => setSearchOpen((open) => !open)} aria-label="Search" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#0B1B2B] transition hover:bg-[#F4F4F5] active:scale-95">{searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}</button>
          <button type="button" onClick={toggleLang} className="min-h-[44px] min-w-[44px] rounded-lg border border-black/15 px-2.5 text-xs font-semibold text-[#0B1B2B] transition hover:border-[#0B1B2B] active:scale-95" aria-label={lang === 'en' ? 'Switch to Bangla' : 'Switch to English'}>{lang === 'en' ? 'বাংলা' : 'EN'}</button>
          <motion.button key={cartPulseKey} type="button" onClick={() => setCartOpen(true)} aria-label={`${t.nav.cart}, ${cartCount} items`} initial={cartPulseKey > 0 ? { scale: 1 } : false} animate={cartPulseKey > 0 ? { scale: [1, 1.15, 0.96, 1] } : undefined} whileTap={{ scale: 0.94 }} className="hidden min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#0B1B2B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#132A42] sm:inline-flex"><ShoppingBag className="h-4 w-4 text-[#C59B38]" /><span className="tabular-nums">{cartCount}</span></motion.button>
        </div>
      </div>
      {contactOpen && <div className="border-t border-black/10 bg-white px-4 py-2 md:hidden"><div className="mx-auto flex max-w-7xl flex-wrap gap-2"><a href={`https://wa.me/${whatsapp}`} className="rounded-lg bg-[#25D366] px-3 py-2 text-xs font-semibold text-white">WhatsApp / Live chat</a><a href={fullUrl(settings.facebookUrl || BUSINESS_CONFIG.facebookUrl)} className="rounded-lg bg-[#1877F2] px-3 py-2 text-xs font-semibold text-white">Facebook</a><a href={fullUrl(settings.instagramUrl || BUSINESS_CONFIG.instagramUrl)} className="rounded-lg bg-[#E1306C] px-3 py-2 text-xs font-semibold text-white">Instagram</a><a href={`tel:${phone.replace(/\s+/g, '')}`} className="rounded-lg bg-[#0B1B2B] px-3 py-2 text-xs font-semibold text-white">{phone}</a><Link to="/track" onClick={() => setContactOpen(false)} className="rounded-lg border px-3 py-2 text-xs font-semibold text-[#0B1B2B]">{t.nav.track}</Link></div></div>}
      {searchOpen && <div className="border-t border-black/[0.06] bg-white px-4 py-2.5"><form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl gap-2"><input type="search" autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={t.shop.searchPlaceholder} className="min-h-[44px] flex-1 rounded-lg border border-black/10 bg-[#F4F4F5] px-3.5 py-2 text-base text-[#0B1B2B] sm:text-sm" /><button type="submit" className="min-h-[44px] rounded-lg bg-[#0B1B2B] px-4 py-2 text-xs font-semibold text-white">{t.nav.shop}</button></form></div>}
    </header>
  );
};
