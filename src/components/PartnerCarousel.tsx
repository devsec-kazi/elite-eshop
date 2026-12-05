import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

interface FooterPartner {
  partnerName?: string;
  logoUrl?: string;
  websiteUrl?: string;
}

const PARTNER_PREFIX = '__partner__:';

export const PartnerCarousel: React.FC = () => {
  const { settings } = useStore();
  const reduceMotion = useReducedMotion();
  const partners = useMemo(() => (settings.districtOverrides || [])
    .filter((entry) => entry.district.startsWith(PARTNER_PREFIX))
    .map((entry) => entry as typeof entry & FooterPartner)
    .filter((entry) => entry.partnerName && entry.logoUrl), [settings.districtOverrides]);

  if (!partners.length) return null;
  const cards = [...partners, ...partners];

  return (
    <section aria-label="Our partners" className="overflow-hidden border-y border-black/[0.07] bg-[#f8f7f3] py-8 dark:border-white/10 dark:bg-[#091426]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#9e7822]">Trusted collaborations</p>
          <h2 className="mt-1 font-serif text-xl font-semibold text-[#0b1630] dark:text-white">Our Partners</h2>
        </div>
        <div className="overflow-hidden">
          <motion.div
            className="flex w-max gap-4"
            animate={reduceMotion ? undefined : { x: ['-50%', '0%'] }}
            transition={reduceMotion ? undefined : { duration: Math.max(18, partners.length * 7), ease: 'linear', repeat: Infinity }}
          >
            {cards.map((partner, index) => {
              const content = <div className="flex h-24 w-52 flex-col items-center justify-center gap-2 rounded-2xl border border-black/[0.06] bg-white px-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
                <img src={partner.logoUrl} alt="" className="h-11 max-w-32 object-contain" loading="lazy" />
                <span className="max-w-full truncate text-xs font-semibold text-[#0b1630] dark:text-slate-100">{partner.partnerName}</span>
              </div>;
              return partner.websiteUrl ? <a key={`${partner.partnerName}-${index}`} href={partner.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={partner.partnerName} className="block">{content}</a> : <div key={`${partner.partnerName}-${index}`}>{content}</div>;
            })}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
