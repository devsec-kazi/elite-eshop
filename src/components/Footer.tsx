import React from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, BUSINESS_CONFIG } from '../config/business';
import { getCopy } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';

export const Footer: React.FC = () => {
  const { lang } = useStore();
  const t = getCopy(lang);

  return (
    <footer className="bg-[#0B1B2B] text-white border-t border-white/10 mt-14 pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <Link to="/" className="font-serif text-lg font-semibold tracking-tight text-white">
            {BUSINESS_CONFIG.brandName}
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <a
              href={`tel:${BUSINESS_CONFIG.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 min-h-[44px] hover:text-white tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 text-[#C59B38]" aria-hidden="true" />
              <span>{BUSINESS_CONFIG.phone}</span>
            </a>
            <a
              href={buildWhatsAppLink('Hello Elite Convocation')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[44px] hover:text-white"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#C59B38]" aria-hidden="true" />
              <span>{t.footer.whatsapp}</span>
            </a>
          </div>
        </div>

        <nav
          className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-300"
          aria-label="Footer navigation"
        >
          {t.footer.links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="min-h-[44px] inline-flex items-center hover:text-white transition-colors whitespace-nowrap"
            >
              {link.label}
            </Link>
          ))}
          <Link
            to="/admin"
            className="min-h-[44px] inline-flex items-center text-[#C59B38] hover:text-white transition-colors whitespace-nowrap"
          >
            Admin
          </Link>
        </nav>

        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton />
          <a
            href="https://facebook.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook"
            className="w-11 h-11 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white hover:border-white/40 transition-colors"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13.5 9H16V6h-2.5C11.6 6 10 7.6 10 9.5V11H8v3h2v7h3v-7h2.3l.7-3H13v-1.5c0-.3.2-.5.5-.5z" />
            </svg>
          </a>
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            className="w-11 h-11 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white hover:border-white/40 transition-colors"
          >
            <svg className="w-4 h-4 stroke-current fill-none" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
            </svg>
          </a>
          <a
            href="https://linkedin.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className="w-11 h-11 rounded-lg border border-white/15 flex items-center justify-center text-slate-300 hover:text-white hover:border-white/40 transition-colors"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.5 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM5 10h3v9H5v-9zm5 0h2.8v1.3h.1c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.7V19h-3v-4c0-1 0-2.2-1.4-2.2-1.4 0-1.6 1.1-1.6 2.1V19h-3v-9z" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
};
