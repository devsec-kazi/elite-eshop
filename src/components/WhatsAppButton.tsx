import React from 'react';
import { useLocation } from 'react-router-dom';
import { Facebook, Instagram, MessageCircle, PackageSearch, ShoppingBag, MessagesSquare } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BUSINESS_CONFIG } from '../config/business';

export const WhatsAppButton: React.FC = () => {
  const { lang, setCartOpen, cartCount } = useStore();
  const { pathname } = useLocation();
  if (pathname === '/checkout' || pathname.startsWith('/admin')) return null;

  const whatsapp = BUSINESS_CONFIG.whatsappDigits;
  const message = lang === 'bn' ? 'হ্যালো এলিট কনভোকেশন, আমি সমাবর্তন পোশাক সম্পর্কে জানতে চাই।' : 'Hello Elite Convocation, I need help with convocation regalia.';
  const actions = [
    { label: 'Facebook', href: BUSINESS_CONFIG.facebookUrl, icon: <Facebook className="h-5 w-5" />, color: 'bg-[#1877F2]' },
    { label: 'Instagram', href: BUSINESS_CONFIG.instagramUrl, icon: <Instagram className="h-5 w-5" />, color: 'bg-gradient-to-br from-[#FCAF45] via-[#E1306C] to-[#833AB4]' },
    { label: 'Live chat on WhatsApp', href: `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, icon: <MessagesSquare className="h-5 w-5" />, color: 'bg-[#087F5B]' },
    { label: 'WhatsApp', href: `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, icon: <MessageCircle className="h-5 w-5" />, color: 'bg-[#25D366]' },
    { label: 'Track order', href: '/track', icon: <PackageSearch className="h-5 w-5" />, color: 'bg-[#0B1B2B]' },
  ];

  return (
    <div className="fixed right-3 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-2 sm:right-5" aria-label="Quick links">
      <button type="button" data-cart-target="true" onClick={() => setCartOpen(true)} aria-label={`Open shopping bag, ${cartCount} items`} title={`Cart (${cartCount})`} className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C59B38] text-[#0B1B2B] shadow-xl ring-2 ring-white transition hover:scale-105 hover:bg-[#e1c15f]">
        <ShoppingBag className="h-5 w-5" />
        {cartCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9E1B32] px-1 text-[10px] font-bold text-white">{cartCount}</span>}
      </button>
      {actions.map((action) => {
        const external = action.href.startsWith('http');
        const className = `flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg ring-2 ring-white transition hover:scale-105 ${action.color}`;
        return external ? <a key={action.label} href={action.href} target="_blank" rel="noopener noreferrer" aria-label={action.label} title={action.label} className={className}>{action.icon}</a> : <a key={action.label} href={action.href} aria-label={action.label} title={action.label} className={className}>{action.icon}</a>;
      })}
    </div>
  );
};
