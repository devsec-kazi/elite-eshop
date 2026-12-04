import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { getCopy } from '../i18n/translations';
import { buildWhatsAppLink } from '../config/business';
import { SeoHead } from '../components/SeoHead';

export const BulkOrdersPage: React.FC = () => {
  const { lang } = useStore();
  const t = getCopy(lang);

  const [institutionName, setInstitutionName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [quantity, setQuantity] = useState(50);
  const [orderMode, setOrderMode] = useState<'buy' | 'rent' | 'both'>('rent');
  const [eventDate, setEventDate] = useState('');
  const [requirements, setRequirements] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedQuoteId, setSubmittedQuoteId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (institutionName.trim().length < 2 || contactName.trim().length < 2 || phone.trim().length < 10) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে প্রতিষ্ঠানের নাম, যোগাযোগকারীর নাম ও সঠিক মোবাইল নম্বর দিন।'
          : 'Please enter institution name, coordinator name, and a valid 11-digit mobile number.'
      );
      return;
    }
    if (quantity < 10 || quantity > 50000) {
      setError(lang === 'bn' ? 'সর্বনিম্ন পরিমাণ ১০টি হতে হবে।' : 'Quantity must be between 10 and 50,000.');
      return;
    }

    setSubmitting(true);
    const quoteId = `BQ-${Date.now()}`;
    const payload = {
      id: quoteId,
      institutionName: institutionName.trim().slice(0, 200),
      contactName: contactName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 20),
      email: email.trim().slice(0, 160),
      quantity: Number(quantity),
      orderMode,
      eventDate: eventDate.trim().slice(0, 32),
      requirements: requirements.trim().slice(0, 1500),
      status: 'new',
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'bulkQuotes', quoteId), payload);
      setSubmittedQuoteId(quoteId);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `bulkQuotes/${quoteId}`);
      } catch {
        setError(
          lang === 'bn'
            ? 'অনুরোধ পাঠাতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Could not submit quote request. Please verify details and try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SeoHead
        title={t.bulk.title}
        description="Institutional and university convocation gown bulk tailoring, rental packages, and crest embroidery across Bangladesh."
      />

      <div className="space-y-3 border-b border-black/[0.08] pb-6">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1B2B]">{t.bulk.title}</h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.bulk.subtitle}</p>
      </div>

      {submittedQuoteId ? (
        <div className="bg-white border border-black/[0.08] rounded-xl p-8 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-[#0B1B2B]">{t.bulk.successTitle}</h2>
              <p className="text-xs font-mono text-slate-500">Reference: {submittedQuoteId}</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{t.bulk.successDesc}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={buildWhatsAppLink(
                `Institutional Bulk Quote (${submittedQuoteId})\nInstitution: ${institutionName}\nContact: ${contactName} (${phone})\nQuantity: ${quantity} (${orderMode})\nEvent Date: ${eventDate || 'TBD'}\nDetails: ${requirements}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 bg-[#15803D] text-white text-sm font-medium rounded-lg hover:bg-[#166534]"
            >
              {t.bulk.whatsappSend}
            </a>
            <button
              type="button"
              onClick={() => setSubmittedQuoteId(null)}
              className="px-5 py-2.5 border border-black/15 text-sm font-medium rounded-lg text-[#0B1B2B]"
            >
              Submit another request
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white border border-black/[0.08] rounded-xl p-6 sm:p-8 space-y-6">
          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="inst-name" className="block text-xs font-medium text-slate-700">
                {t.bulk.institutionName} *
              </label>
              <input
                id="inst-name"
                type="text"
                required
                maxLength={200}
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700">
                {t.bulk.contactName} *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                maxLength={120}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bulk-phone" className="block text-xs font-medium text-slate-700">
                {t.bulk.phone} *
              </label>
              <input
                id="bulk-phone"
                type="tel"
                required
                maxLength={20}
                placeholder="017XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bulk-email" className="block text-xs font-medium text-slate-700">
                {t.bulk.email}
              </label>
              <input
                id="bulk-email"
                type="email"
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bulk-qty" className="block text-xs font-medium text-slate-700">
                {t.bulk.quantity} *
              </label>
              <input
                id="bulk-qty"
                type="number"
                required
                min={10}
                max={50000}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bulk-mode" className="block text-xs font-medium text-slate-700">
                {t.bulk.orderMode} *
              </label>
              <select
                id="bulk-mode"
                value={orderMode}
                onChange={(e) => setOrderMode(e.target.value as 'buy' | 'rent' | 'both')}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              >
                <option value="rent">{t.bulk.modeRent}</option>
                <option value="buy">{t.bulk.modeBuy}</option>
                <option value="both">{t.bulk.modeBoth}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bulk-date" className="block text-xs font-medium text-slate-700">
                {t.bulk.eventDate}
              </label>
              <input
                id="bulk-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="bulk-req" className="block text-xs font-medium text-slate-700">
                {t.bulk.requirements}
              </label>
              <textarea
                id="bulk-req"
                rows={4}
                maxLength={1500}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-black/15 rounded-lg text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 bg-[#0B1B2B] text-white text-sm font-semibold rounded-lg hover:bg-[#132A42] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Submitting...' : t.bulk.submit}
          </button>
        </form>
      )}
    </div>
  );
};
