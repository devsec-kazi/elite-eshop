import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

interface FooterPartner {
  id: string;
  name: string;
  logoUrl?: string;
  websiteUrl?: string;
}

const PARTNER_PREFIX = '__partner__:';

export const PartnerCarousel: React.FC = () => {
  const { settings, universities } = useStore();
  const reduceMotion = useReducedMotion();
  const partners = useMemo(() => {
    const configured = (settings.districtOverrides || [])
      .filter((entry) => entry.district.startsWith(PARTNER_PREFIX))
      .map((entry) => {
        const partner = entry as typeof entry & { partnerName?: string; logoUrl?: string; websiteUrl?: string };
        return { id: entry.district, name: partner.partnerName?.trim() || '', logoUrl: partner.logoUrl, websiteUrl: partner.websiteUrl };
      })
      .filter((partner) => partner.name);

    // Until custom partners are added in admin, show the institutions already
    // configured in the catalog instead of hiding the entire partner section.
    if (configured.length > 0) return configured;
    return universities
      .filter((university) => university.active !== false)
      .map((university) => ({
        id: university.id,
        name: university.nameEn || university.shortCode,
        logoUrl: university.logoUrl,
        websiteUrl: undefined,
      }));
  }, [settings.districtOverrides, universities]);

  if (!partners.length) return null;
  const cards = [...partners, ...partners];

  return (
    <section aria-label="Our partners and institutions" className="overflow-hidden border-y border-black/[0.07] bg-[#f8f7f3] py-8 dark:border-white/10 dark:bg-[#091426]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#9e7822]">Trusted collaborations</p>
          <h2 className="mt-1 font-serif text-xl font-semibold text-[#0b1630] dark:text-white">Our Partners & Institutions</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Organizations and institutions we work with</p>
        </div>
        <div className="overflow-hidden">
          <motion.div
            className="flex w-max gap-4"
            animate={reduceMotion ? undefined : { x: ['-50%', '0%'] }}
            transition={reduceMotion ? undefined : { duration: Math.max(18, partners.length * 7), ease: 'linear', repeat: Infinity }}
          >
            {cards.map((partner, index) => {
              const content = (
                <div className="flex h-24 w-52 flex-col items-center justify-center gap-2 rounded-2xl border border-black/[0.06] bg-white px-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
                  {partner.logoUrl ? (
                    <img src={partner.logoUrl} alt="" className="h-11 max-w-32 object-contain" loading="lazy" />
                  ) : (
                    <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0b1630] text-sm font-bold text-[#f5d77a]">
                      {partner.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-full truncate text-xs font-semibold text-[#0b1630] dark:text-slate-100">{partner.name}</span>
                </div>
              );
              return partner.websiteUrl ? (
                <a key={`${partner.id}-${index}`} href={partner.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={partner.name} className="block">{content}</a>
              ) : <div key={`${partner.id}-${index}`}>{content}</div>;
            })}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
