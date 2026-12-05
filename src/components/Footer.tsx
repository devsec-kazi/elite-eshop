import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, MessageCircle, PackageSearch, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BUSINESS_CONFIG } from '../config/business';
import { getCopy } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import { PartnerCarousel } from './PartnerCarousel';

export const Footer: React.FC = () => {
  const { lang, settings } = useStore();
  const t = getCopy(lang);
  const phone = settings.phone || BUSINESS_CONFIG.phone;
  const whatsapp = (settings.whatsapp || BUSINESS_CONFIG.whatsappDigits).replace(/\D/g, '').replace(/^0/, '880');
  const facebookUrl = settings.facebookUrl || BUSINESS_CONFIG.facebookUrl;
  const instagramUrl = settings.instagramUrl || BUSINESS_CONFIG.instagramUrl;
  const fullUrl = (value: string) => value.startsWith('http') ? value : `https://${value}`;
  const message = lang === 'bn' ? 'হ্যালো এলিট কনভোকেশন' : 'Hello Elite Convocation';

  return (
    <>
      <PartnerCarousel />
      <footer className="mt-0 border-t border-white/10 bg-[#0B1B2B] pb-20 text-white md:pb-0">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
          <div className="space-y-3">
            <Link to="/" className="font-serif text-lg font-semibold tracking-tight text-white">{settings.shopName || BUSINESS_CONFIG.brandName}</Link>
            <a href={`tel:${phone.replace(/\s+/g, '')}`} className="flex min-h-[40px] items-center gap-2 text-sm text-slate-300 hover:text-white"><Phone className="h-4 w-4 text-[#C59B38]" />{phone}</a>
            <PWAInstallButton />
          </div>

          <nav className="flex flex-col items-start gap-1 text-sm font-medium text-slate-300" aria-label="Footer navigation">
            <h2 className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-[#f5d77a]">Explore</h2>
            {t.footer.links.map((link) => <Link key={link.to} to={link.to} className="inline-flex min-h-[36px] items-center hover:text-white">{link.label}</Link>)}
            <Link to="/admin" className="inline-flex min-h-[36px] items-center text-[#C59B38] hover:text-white">Admin</Link>
          </nav>

          <section className="space-y-3" aria-label="Contact and social links">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#f5d77a]">Contact</h2>
            <div className="flex flex-wrap gap-2">
              <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp" className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-[#25D366] transition hover:bg-[#25D366] hover:text-white"><MessageCircle className="h-5 w-5" /></a>
              <a href={fullUrl(facebookUrl)} target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook" className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-300 transition hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white"><Facebook className="h-5 w-5" /></a>
              <a href={fullUrl(instagramUrl)} target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram" className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-300 transition hover:border-[#E1306C] hover:bg-gradient-to-br hover:from-[#FCAF45] hover:via-[#E1306C] hover:to-[#833AB4] hover:text-white"><Instagram className="h-5 w-5" /></a>
              <Link to="/track" aria-label={t.nav.track} title={t.nav.track} className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-slate-300 transition hover:border-[#C59B38] hover:bg-[#C59B38] hover:text-[#0B1B2B]"><PackageSearch className="h-5 w-5" /></Link>
            </div>
            <p className="text-xs text-slate-400">WhatsApp, Facebook, Instagram, live chat & order tracking</p>
          </section>
        </div>
        <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {settings.shopName || BUSINESS_CONFIG.brandName}. All rights reserved. · <span className="font-semibold text-[#f5d77a]">Powered by Elite Business Group</span>
        </div>
      </footer>
    </>
  );
};
