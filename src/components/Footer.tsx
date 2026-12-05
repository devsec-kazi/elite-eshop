import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BUSINESS_CONFIG } from '../config/business';
import { getCopy } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import { PartnerCarousel } from './PartnerCarousel';

export const Footer: React.FC = () => {
  const { lang, settings } = useStore();
  const t = getCopy(lang);
  const phone = settings.phone || BUSINESS_CONFIG.phone;
  const whatsapp = settings.whatsapp || BUSINESS_CONFIG.whatsappDigits;
  const waDigits = whatsapp.replace(/\D/g, '').replace(/^0/, '880');
  const facebookUrl = settings.facebookUrl || BUSINESS_CONFIG.facebookUrl;
  const instagramUrl = settings.instagramUrl || BUSINESS_CONFIG.instagramUrl;
  const toFullUrl = (value: string) => value.startsWith('http') ? value : `https://${value}`;
  const message = lang === 'bn' ? 'হ্যালো এলিট কনভোকেশন' : 'Hello Elite Convocation';

  return (
    <>
      <PartnerCarousel />
      <footer className="mt-0 border-t border-white/10 bg-[#0B1B2B] pb-20 text-white md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 px-4 py-9 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="space-y-2">
            <Link to="/" className="font-serif text-lg font-semibold tracking-tight text-white">{settings.shopName || BUSINESS_CONFIG.brandName}</Link>
            <div className="flex flex-wrap items-center gap-x-4 text-xs text-slate-300">
              <a href={`tel:${phone.replace(/\s+/g, '')}`} className="inline-flex min-h-[44px] items-center gap-1.5 hover:text-white"><Phone className="h-4 w-4 text-[#C59B38]" />{phone}</a>
              <a href={`https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 hover:text-white"><MessageCircle className="h-4 w-4 text-[#25D366]" />WhatsApp</a>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium text-slate-300" aria-label="Footer navigation">
            {t.footer.links.map((link) => <Link key={link.to} to={link.to} className="inline-flex min-h-[40px] items-center whitespace-nowrap hover:text-white">{link.label}</Link>)}
            <Link to="/admin" className="inline-flex min-h-[40px] items-center whitespace-nowrap text-[#C59B38] hover:text-white">Admin</Link>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton />
            <a href={toFullUrl(facebookUrl)} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-300 transition hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white"><Facebook className="h-5 w-5" /></a>
            <a href={toFullUrl(instagramUrl)} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-300 transition hover:border-[#E1306C] hover:bg-gradient-to-br hover:from-[#FCAF45] hover:via-[#E1306C] hover:to-[#833AB4] hover:text-white"><Instagram className="h-5 w-5" /></a>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {settings.shopName || BUSINESS_CONFIG.brandName}. All rights reserved. · <span className="font-semibold text-[#f5d77a]">Powered by Elite Business Group</span>
        </div>
      </footer>
    </>
  );
};
