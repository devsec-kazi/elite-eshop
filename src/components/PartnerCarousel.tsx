import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

interface Partner {
  id: string;
  name: string;
  logoUrl?: string;
  websiteUrl?: string;
}

const PARTNER_PREFIX = '__partner__:';

/** Homepage-only partner showcase. Partners are managed from the admin panel. */
export const PartnerCarousel: React.FC = () => {
  const { settings } = useStore();
  const reduceMotion = useReducedMotion();
  const partners = useMemo<Partner[]>(() =>
    (settings.districtOverrides || [])
      .filter((entry) => entry.district.startsWith(PARTNER_PREFIX))
      .map((entry) => {
        const partner = entry as typeof entry & { partnerName?: string; logoUrl?: string; websiteUrl?: string };
        return {
          id: entry.district,
          name: partner.partnerName?.trim() || '',
          logoUrl: partner.logoUrl,
          websiteUrl: partner.websiteUrl,
        };
      })
      .filter((partner) => partner.name && partner.logoUrl),
  [settings.districtOverrides]);

  if (!partners.length) return null;
  const cards = [...partners, ...partners];

  return (
    <section aria-label="Trusted partners" className="overflow-hidden border-y border-[#eadde0] bg-white py-9">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#7b1e2b]">Trusted collaborations</p>
          <h2 className="mt-1 font-serif text-xl font-semibold text-[#54131e]">Our Trusted Partners</h2>
          <p className="mt-1 text-xs text-slate-500">Organizations and institutions we work with</p>
        </div>
        <div className="overflow-hidden">
          <motion.div
            className="flex w-max gap-4"
            animate={reduceMotion ? undefined : { x: ['-50%', '0%'] }}
            transition={reduceMotion ? undefined : { duration: Math.max(18, partners.length * 7), ease: 'linear', repeat: Infinity }}
          >
            {cards.map((partner, index) => {
              const content = (
                <div className="flex h-24 w-52 flex-col items-center justify-center gap-2 rounded-2xl border border-[#eadde0] bg-white px-4 shadow-sm">
                  <img src={partner.logoUrl} alt={`${partner.name} logo`} className="h-11 max-w-32 object-contain" loading="lazy" />
                  <span className="max-w-full truncate text-xs font-semibold text-[#54131e]">{partner.name}</span>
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
