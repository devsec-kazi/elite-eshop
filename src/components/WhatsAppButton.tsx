import React from 'react';
import { useLocation } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const WhatsAppButton: React.FC = () => {
  const { cartCount, setCartOpen } = useStore();
  const { pathname } = useLocation();
  if (pathname === '/checkout' || pathname.startsWith('/admin')) return null;

  return (
    <button type="button" data-cart-target="true" onClick={() => setCartOpen(true)} aria-label={`Open shopping bag, ${cartCount} items`} title={`Cart (${cartCount})`} className="fixed right-4 top-1/2 z-40 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-2xl bg-[#C59B38] text-[#0B1B2B] shadow-xl ring-2 ring-white transition hover:scale-105 hover:bg-[#e1c15f] sm:right-6">
      <ShoppingBag className="h-6 w-6" />
      {cartCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9E1B32] px-1 text-[10px] font-bold text-white">{cartCount}</span>}
    </button>
  );
};
