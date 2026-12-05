import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Grid2X2, Home, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';

export const MobileBottomNav: React.FC = () => {
  const { lang, cartCount, setCartOpen, cartPulseKey } = useStore();
  const t = getCopy(lang);
  const { pathname } = useLocation();
  if (pathname === '/checkout') return null;
  const activeTab = pathname === '/' ? 'home' : pathname.startsWith('/shop') || pathname.startsWith('/product') ? 'shop' : pathname.startsWith('/account') ? 'account' : 'home';
  const linkClass = (active: boolean) => `relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? 'text-[#0B1B2B]' : 'text-slate-500'}`;

  return <nav aria-label="Mobile bottom navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white pb-safe md:hidden"><div className="grid h-14 grid-cols-4">
    <Link to="/" className={linkClass(activeTab === 'home')}>{activeTab === 'home' && <motion.span layoutId="bottomNavPill" className="absolute top-0 h-0.5 w-10 rounded-full bg-[#C59B38]" />}<Home className={`h-4 w-4 ${activeTab === 'home' ? 'text-[#C59B38]' : ''}`} /><span>{t.nav.home}</span></Link>
    <Link to="/shop" className={linkClass(activeTab === 'shop')}>{activeTab === 'shop' && <motion.span layoutId="bottomNavPill" className="absolute top-0 h-0.5 w-10 rounded-full bg-[#C59B38]" />}<Grid2X2 className={`h-4 w-4 ${activeTab === 'shop' ? 'text-[#C59B38]' : ''}`} /><span>{t.nav.shop}</span></Link>
    <motion.button key={cartPulseKey} data-cart-target="true" type="button" onClick={() => setCartOpen(true)} animate={cartPulseKey > 0 ? { scale: [1, 1.12, 1] } : undefined} whileTap={{ scale: 0.94 }} className="relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"><span className="relative"><ShoppingBag className="h-4 w-4" />{cartCount > 0 && <motion.span key={cartCount} initial={{ scale: 1.35 }} animate={{ scale: 1 }} className="absolute -right-2 -top-1.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#C59B38] px-1 text-[9px] font-bold text-[#0B1B2B]">{cartCount}</motion.span>}</span><span>{t.nav.cart}</span></motion.button>
    <Link to="/account" className={linkClass(activeTab === 'account')}>{activeTab === 'account' && <motion.span layoutId="bottomNavPill" className="absolute top-0 h-0.5 w-10 rounded-full bg-[#C59B38]" />}<User className={`h-4 w-4 ${activeTab === 'account' ? 'text-[#C59B38]' : ''}`} /><span>{t.nav.account}</span></Link>
  </div></nav>;
};
