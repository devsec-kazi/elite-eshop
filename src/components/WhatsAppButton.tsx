import React from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink } from '../config/business';

export const WhatsAppButton: React.FC = () => {
  const { lang } = useStore();
  const { pathname } = useLocation();

  if (pathname === '/checkout') return null;

  const message =
    lang === 'bn'
      ? 'হ্যালো এলিট কনভোকেশন, আমি সমাবর্তন পোশাক সম্পর্কে জানতে চাই।'
      : 'Hello Elite Convocation, I need help with convocation regalia.';

  return (
    <a
      href={buildWhatsAppLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp"
      className="fixed bottom-16 right-3 md:bottom-5 md:right-5 z-30 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold shadow-md hover:bg-[#166534] transition-colors"
    >
      <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp</span>
    </a>
  );
};
