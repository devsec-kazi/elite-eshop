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

  const activeTab =
    pathname === '/'
      ? 'home'
      : pathname.startsWith('/shop') || pathname.startsWith('/product')
      ? 'shop'
      : pathname.startsWith('/account')
      ? 'account'
      : 'home';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-black/10 pb-safe"
    >
      <div className="h-14 grid grid-cols-4">
        <Link
          to="/"
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
            activeTab === 'home' ? 'text-[#0B1B2B]' : 'text-slate-500'
          }`}
        >
          {activeTab === 'home' && (
            <motion.span
              layoutId="bottomNavPill"
              className="absolute top-0 w-10 h-0.5 rounded-full bg-[#C59B38]"
              transition={{ type: 'spring', stiffness: 450, damping: 35 }}
            />
          )}
          <motion.span animate={{ y: activeTab === 'home' ? -2 : 0 }} transition={{ duration: 0.2 }}>
            <Home className={`w-4 h-4 ${activeTab === 'home' ? 'text-[#C59B38]' : ''}`} />
          </motion.span>
          <span>{t.nav.home}</span>
        </Link>

        <Link
          to="/shop"
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
            activeTab === 'shop' ? 'text-[#0B1B2B]' : 'text-slate-500'
          }`}
        >
          {activeTab === 'shop' && (
            <motion.span
              layoutId="bottomNavPill"
              className="absolute top-0 w-10 h-0.5 rounded-full bg-[#C59B38]"
              transition={{ type: 'spring', stiffness: 450, damping: 35 }}
            />
          )}
          <motion.span animate={{ y: activeTab === 'shop' ? -2 : 0 }} transition={{ duration: 0.2 }}>
            <Grid2X2 className={`w-4 h-4 ${activeTab === 'shop' ? 'text-[#C59B38]' : ''}`} />
          </motion.span>
          <span>{t.nav.shop}</span>
        </Link>

        <motion.button
          key={cartPulseKey}
          data-cart-target="true"
          type="button"
          onClick={() => setCartOpen(true)}
          animate={cartPulseKey > 0 ? { scale: [1, 1.12, 1] } : undefined}
          whileTap={{ scale: 0.94 }}
          transition={{ duration: 0.25 }}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600 min-h-[44px]"
        >
          <div className="relative">
            <ShoppingBag className="w-4 h-4" />
            {cartCount > 0 && (
              <motion.span
                key={`mob-cnt-${cartCount}`}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#C59B38] text-[#0B1B2B] text-[9px] font-bold flex items-center justify-center tabular-nums"
              >
                {cartCount}
              </motion.span>
            )}
          </div>
          <span>{t.nav.cart}</span>
        </motion.button>

        <Link
          to="/account"
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
            activeTab === 'account' ? 'text-[#0B1B2B]' : 'text-slate-500'
          }`}
        >
          {activeTab === 'account' && (
            <motion.span
              layoutId="bottomNavPill"
              className="absolute top-0 w-10 h-0.5 rounded-full bg-[#C59B38]"
              transition={{ type: 'spring', stiffness: 450, damping: 35 }}
            />
          )}
          <motion.span animate={{ y: activeTab === 'account' ? -2 : 0 }} transition={{ duration: 0.2 }}>
            <User className={`w-4 h-4 ${activeTab === 'account' ? 'text-[#C59B38]' : ''}`} />
          </motion.span>
          <span>{t.nav.account}</span>
        </Link>
      </div>
    </nav>
  );
};
