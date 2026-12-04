import React, { useState } from 'react';
import { ChevronDown, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, BUSINESS_CONFIG } from '../config/business';
import { SeoHead } from '../components/SeoHead';

export const AboutPage: React.FC = () => {
  const { lang } = useStore();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <SeoHead
        title={lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
        description="Elite Convocation, a venture of Elite Business Group founded by Kazi Ashrafuzzaman."
      />
      <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">
        {lang === 'bn' ? 'এলিট কনভোকেশন' : 'Elite Convocation'}
      </h1>
      <div className="bg-[#F4F4F5] rounded-lg p-6 space-y-3 text-sm text-slate-700">
        <p>
          {lang === 'bn'
            ? `${BUSINESS_CONFIG.founderBn} প্রতিষ্ঠিত ${BUSINESS_CONFIG.parentGroupBn}-এর একটি উদ্যোগ।`
            : `Part of ${BUSINESS_CONFIG.parentGroup}, founded by ${BUSINESS_CONFIG.founder}.`}
        </p>
        <p>
          {lang === 'bn'
            ? 'বাংলাদেশের বিশ্ববিদ্যালয় ও গ্র্যাজুয়েটদের জন্য সমাবর্তন গাউন, ক্যাপ, হুড ও স্টোল ক্রয় এবং ভাড়ার সেবা।'
            : 'Academic gowns, mortarboards, hoods, and embroidered stoles for purchase, rental, and institutional supply across Bangladesh.'}
        </p>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { lang } = useStore();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <SeoHead title="Contact" description="Elite Convocation Dhaka showroom and contact details." />
      <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">
        {lang === 'bn' ? 'যোগাযোগ' : 'Contact'}
      </h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#F4F4F5] rounded-lg p-6 space-y-4 text-sm text-slate-700">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#9E7822] mt-1 shrink-0" />
            <span>{lang === 'bn' ? BUSINESS_CONFIG.addressBn : BUSINESS_CONFIG.addressEn}</span>
          </div>
          <div className="flex items-center gap-3 tabular-nums">
            <Phone className="w-4 h-4 text-[#9E7822] shrink-0" />
            <span>{BUSINESS_CONFIG.phone}</span>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="w-4 h-4 text-[#9E7822] shrink-0" />
            <span>{BUSINESS_CONFIG.email}</span>
          </div>
          <a
            href={buildWhatsAppLink('Hello Elite Convocation')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#15803D] text-white text-xs font-semibold rounded-lg"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>
        </div>
        <div className="rounded-lg overflow-hidden border border-black/10 min-h-[240px]">
          <iframe
            title="Showroom Map"
            src={BUSINESS_CONFIG.mapEmbedUrl}
            loading="lazy"
            className="w-full h-full min-h-[240px] border-0"
          />
        </div>
      </div>
    </div>
  );
};

const FAQS = [
  {
    qEn: 'How does the rental deposit work?',
    qBn: 'ভাড়ার জামানত কীভাবে ফেরত পাওয়া যায়?',
    aEn: 'Pay the rental fee plus a refundable deposit. Return within 4–5 days for a full refund within 24 hours.',
    aBn: '৪–৫ দিনের মধ্যে পোশাক ফেরত দিলে ২৪ ঘণ্টার মধ্যে সম্পূর্ণ জামানত ফেরত দেওয়া হয়।',
  },
  {
    qEn: 'How fast is delivery?',
    qBn: 'ডেলিভারিতে কত সময় লাগে?',
    aEn: '24 hours inside Dhaka; 48–72 hours outside Dhaka.',
    aBn: 'ঢাকায় ২৪ ঘণ্টা; ঢাকার বাইরে ৪৮–৭২ ঘণ্টা।',
  },
  {
    qEn: 'Do you offer custom embroidery?',
    qBn: 'কাস্টম এমব্রয়ডারি করা যায়?',
    aEn: 'Yes, 3–5 working days for custom university names and crests.',
    aBn: 'হ্যাঁ, কাস্টম এমব্রয়ডারিতে ৩–৫ কার্যদিবস লাগে।',
  },
];

export const FaqPage: React.FC = () => {
  const { lang } = useStore();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <SeoHead title="FAQ" description="Frequently asked questions for Elite Convocation." />
      <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">FAQ</h1>
      <div className="space-y-2.5">
        {FAQS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.qEn} className="border border-black/10 rounded-lg">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full px-5 py-3.5 text-left flex items-center justify-between text-sm font-semibold text-[#0B1B2B]"
              >
                <span>{lang === 'bn' ? item.qBn : item.qEn}</span>
                <ChevronDown className={`w-4 h-4 ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && (
                <div className="px-5 pb-4 text-xs text-slate-600">
                  {lang === 'bn' ? item.aBn : item.aEn}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PoliciesPage: React.FC = () => {
  const { lang } = useStore();
  const [tab, setTab] = useState<'rental' | 'privacy' | 'terms'>('rental');
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <SeoHead title="Policies" description="Rental, return, privacy, and terms for Elite Convocation." />
      <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B1B2B]">
        {lang === 'bn' ? 'নীতিমালা' : 'Policies'}
      </h1>
      <div className="inline-flex gap-1 p-1 bg-[#F4F4F5] rounded-lg">
        {(
          [
            { id: 'rental', label: 'Rental & Return' },
            { id: 'privacy', label: 'Privacy' },
            { id: 'terms', label: 'Terms' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg ${
              tab === item.id ? 'bg-white text-[#0B1B2B] shadow-xs' : 'text-slate-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="bg-[#F4F4F5] rounded-lg p-6 text-xs sm:text-sm text-slate-700 space-y-2.5">
        {tab === 'rental' && (
          <>
            <p>Standard rental: 4 days (5 days for PhD). Late fee: ৳150/day.</p>
            <p>Deposits refund within 24 hours after inspection.</p>
            <p>Unworn purchased items exchange within 7 days.</p>
          </>
        )}
        {tab === 'privacy' && (
          <p>Contact and delivery details are used solely to fulfill orders and never sold.</p>
        )}
        {tab === 'terms' && (
          <p>All prices are in BDT. bKash, Nagad, and Rocket payments are verified before dispatch.</p>
        )}
      </div>
    </div>
  );
};
