import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ImagePlus, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import { DistrictFeeOverride } from '../../types/store';
import { uploadCompressedWebP } from '../utils/imageCompress';

interface PartnerRow extends DistrictFeeOverride {
  partnerName?: string;
  logoUrl?: string;
  websiteUrl?: string;
}

const PARTNER_PREFIX = '__partner__:';
const inputClass = 'w-full rounded-xl border border-black/10 dark:border-white/15 bg-[#f7f8fc] dark:bg-white/5 px-3.5 py-2.5 text-sm';

export const PartnersAdminPage: React.FC = () => {
  const { reloadCatalog } = useStore();
  const { notify, recordAudit } = useAdmin();
  const [rows, setRows] = useState<PartnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);

  const partners = useMemo(() => rows.filter((row) => row.district.startsWith(PARTNER_PREFIX)), [rows]);

  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'store'));
        const data = snap.exists() ? snap.data() : {};
        setRows((data.districtOverrides || []) as PartnerRow[]);
      } catch (error) {
        notify(error instanceof Error ? `Could not load partners: ${error.message}` : 'Could not load partners.', 'error');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [notify]);

  const updatePartner = (key: string, patch: Partial<PartnerRow>) => {
    setRows((current) => current.map((row) => row.district === key ? { ...row, ...patch } : row));
  };

  const addPartner = () => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setRows((current) => [...current, { district: `${PARTNER_PREFIX}${id}`, fee: 0, partnerName: '', logoUrl: '', websiteUrl: '' }]);
  };

  const uploadLogo = async (key: string, file?: File) => {
    if (!file) return;
    const index = partners.findIndex((partner) => partner.district === key);
    setUploading(index);
    try {
      const { url } = await uploadCompressedWebP(file, 'branding');
      updatePartner(key, { logoUrl: url });
      notify('Partner logo uploaded. Save changes to publish it.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Logo upload failed. Check image upload access and try again.', 'error');
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const validPartners = partners.map((partner) => ({
        ...partner,
        partnerName: (partner.partnerName || '').trim().slice(0, 120),
        logoUrl: (partner.logoUrl || '').trim().slice(0, 500),
        websiteUrl: (partner.websiteUrl || '').trim().slice(0, 300),
      })).filter((partner) => partner.partnerName && partner.logoUrl);
      if (validPartners.length !== partners.length) {
        notify('Each partner needs both a name and a logo before saving.', 'error');
        setSaving(false);
        return;
      }
      const otherOverrides = rows.filter((row) => !row.district.startsWith(PARTNER_PREFIX));
      await setDoc(doc(db, 'settings', 'store'), {
        districtOverrides: [...otherOverrides, ...validPartners],
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setRows([...otherOverrides, ...validPartners]);
      await reloadCatalog();
      recordAudit('partners_update', 'settings', 'partners', `Updated ${validPartners.length} partner cards`);
      notify('Partner logos and names updated on the website.');
    } catch (error) {
      notify(error instanceof Error ? `Could not save partners: ${error.message}` : 'Could not save partner changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Partners</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">Add the organizations you have worked with. Each card shows only the partner logo and name; the public footer scrolls through the cards automatically.</p>
        </div>
        <button type="button" onClick={save} disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl bg-[#0b1630] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-[#d4af37] dark:text-[#0b1630]">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </header>

      <div className="rounded-2xl border border-black/[0.07] bg-white p-4 text-sm text-slate-600 dark:border-white/10 dark:bg-[#0b1630]/80 dark:text-slate-300">
        Upload a clear partner logo, enter its name, and optionally add a website link. Uploads are optimized as WebP and limited to 1 MB.
      </div>

      {loading ? <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 dark:bg-white/5">Loading partner cards…</div> : (
        <div className="space-y-4">
          {partners.map((partner) => (
            <section key={partner.district} className="grid gap-4 rounded-2xl border border-black/[0.07] bg-white p-4 sm:grid-cols-[140px_1fr_auto] sm:items-center dark:border-white/10 dark:bg-[#0b1630]/80">
              <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-white/20 dark:bg-white/5">
                {partner.logoUrl ? <img src={partner.logoUrl} alt={partner.partnerName || 'Partner logo'} className="h-full w-full object-contain p-3" /> : <span className="text-xs text-slate-400">Logo preview</span>}
              </div>
              <div className="grid gap-3">
                <input aria-label="Partner name" className={inputClass} value={partner.partnerName || ''} onChange={(event) => updatePartner(partner.district, { partnerName: event.target.value })} placeholder="Partner organization name" />
                <input aria-label="Partner website" className={inputClass} value={partner.websiteUrl || ''} onChange={(event) => updatePartner(partner.district, { websiteUrl: event.target.value })} placeholder="Website link (optional)" />
                <input aria-label="Partner logo URL" className={inputClass} value={partner.logoUrl || ''} onChange={(event) => updatePartner(partner.district, { logoUrl: event.target.value })} placeholder="Or paste a logo image URL" />
              </div>
              <div className="flex items-center gap-2 sm:flex-col sm:items-stretch">
                <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-black/10 px-3 py-2.5 text-xs font-semibold dark:border-white/15">
                  {uploading !== null && partners[uploading]?.district === partner.district ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                  Upload logo
                  <input type="file" accept="image/*" className="hidden" onChange={(event) => { void uploadLogo(partner.district, event.target.files?.[0]); event.currentTarget.value = ''; }} />
                </label>
                <button type="button" onClick={() => setRows((current) => current.filter((row) => row.district !== partner.district))} aria-label="Remove partner" className="inline-flex items-center justify-center rounded-xl border border-rose-200 p-2.5 text-rose-600 dark:border-rose-900">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </section>
          ))}
          <button type="button" onClick={addPartner} className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-400 px-4 py-3 text-sm font-semibold text-slate-600 hover:border-[#c59b38] dark:text-slate-300">
            <Plus className="h-4 w-4" /> Add partner card
          </button>
          {partners.length === 0 && <p className="text-sm text-slate-500">No partner cards yet. Add the first organization above.</p>}
        </div>
      )}
    </div>
  );
};

export default PartnersAdminPage;
