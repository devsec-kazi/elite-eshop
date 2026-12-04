import React, { useEffect, useState } from 'react';
import {
  Activity,
  CreditCard,
  Database,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Shield,
  Store,
  Trash2,
  Truck,
  UserPlus,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { useAdmin } from '../context/AdminContext';
import {
  ActivityLog,
  AdminRole,
  AdminUser,
  DistrictFeeOverride,
  StoreSettings,
} from '../../types/store';
import { SEED_SETTINGS } from '../../data/seedCatalog';
import { BUSINESS_CONFIG } from '../../config/business';
import { uploadCompressedWebP } from '../utils/imageCompress';
import { exportFullBackupData, loadSampleDataToFirestore } from '../services/adminFirestore';
import { downloadJson } from '../utils/csvExport';

type SettingsTab =
  | 'shop'
  | 'payments'
  | 'delivery'
  | 'storefront'
  | 'invoice'
  | 'team'
  | 'logs'
  | 'data';

interface AdminInviteDoc {
  email: string;
  name: string;
  role: AdminRole;
  createdAt?: unknown;
}

export const SettingsAdminPage: React.FC = () => {
  const { reloadCatalog } = useStore();
  const { adminUser, notify, recordAudit } = useAdmin();
  const [tab, setTab] = useState<SettingsTab>('shop');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [logoPct, setLogoPct] = useState<number | null>(null);

  const [form, setForm] = useState<StoreSettings>({
    shopName: BUSINESS_CONFIG.brandName,
    logoUrl: '',
    phone: BUSINESS_CONFIG.phone,
    whatsapp: BUSINESS_CONFIG.whatsappDigits,
    email: BUSINESS_CONFIG.email,
    addressEn: BUSINESS_CONFIG.addressEn,
    facebookUrl: '',
    instagramUrl: '',
    linkedinUrl: '',
    dhakaDeliveryFee: SEED_SETTINGS.dhakaDeliveryFee,
    outsideDhakaDeliveryFee: SEED_SETTINGS.outsideDhakaDeliveryFee,
    freeDeliveryThreshold: SEED_SETTINGS.freeDeliveryThreshold,
    districtOverrides: [],
    bkashNumber: SEED_SETTINGS.bkashNumber,
    nagadNumber: SEED_SETTINGS.nagadNumber,
    rocketNumber: SEED_SETTINGS.rocketNumber,
    enableCod: true,
    enableBkash: true,
    enableNagad: true,
    enableRocket: true,
    announcementEnabled: false,
    announcementTextEn: '',
    announcementTextBn: '',
    openingIntroEnabled: false,
    defaultLanguage: 'en',
    invoiceHeader: 'Elite Convocation — Academic Regalia House',
    invoiceFooter: 'Part of Elite Business Group • Dhaka, Bangladesh',
    invoiceTerms: 'Rental items must be returned within due dates in original clean condition.',
  });

  // District overrides draft
  const [newDistrict, setNewDistrict] = useState('');
  const [newDistrictFee, setNewDistrictFee] = useState('120');

  // Team & Roles state
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [invites, setInvites] = useState<AdminInviteDoc[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRole>('manager');

  // Activity Logs
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const snap = await getDoc(doc(db, 'settings', 'store'));
        if (snap.exists()) {
          setForm((prev) => ({ ...prev, ...(snap.data() as StoreSettings) }));
        }
      } catch {
        // Use defaults
      }
    }
    void load();
  }, []);

  const loadTeam = async () => {
    try {
      const [aSnap, iSnap] = await Promise.all([
        getDocs(collection(db, 'admins')),
        getDocs(collection(db, 'adminInvites')),
      ]);
      setAdmins(aSnap.docs.map((d) => d.data() as AdminUser));
      setInvites(iSnap.docs.map((d) => d.data() as AdminInviteDoc));
    } catch {
      notify('Could not load team members.', 'error');
    }
  };

  const loadLogs = async () => {
    try {
      const snap = await getDocs(
        query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(60))
      );
      setLogs(snap.docs.map((d) => d.data() as ActivityLog));
    } catch {
      notify('Could not load activity logs.', 'error');
    }
  };

  useEffect(() => {
    if (tab === 'team') void loadTeam();
    if (tab === 'logs') void loadLogs();
  }, [tab]);

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    try {
      setLogoPct(5);
      const { url, sizeKB } = await uploadCompressedWebP(file, 'branding', setLogoPct);
      setForm((f) => ({ ...f, logoUrl: url }));
      notify(`Uploaded logo (${sizeKB} KB)`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setLogoPct(null);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        dhakaDeliveryFee: Number(form.dhakaDeliveryFee) || 0,
        outsideDhakaDeliveryFee: Number(form.outsideDhakaDeliveryFee) || 0,
        freeDeliveryThreshold: Number(form.freeDeliveryThreshold) || 0,
        bkashNumber: (form.bkashNumber || '').slice(0, 32),
        nagadNumber: (form.nagadNumber || '').slice(0, 32),
        rocketNumber: (form.rocketNumber || '').slice(0, 32),
        enableCod: Boolean(form.enableCod),
        enableBkash: Boolean(form.enableBkash),
        enableNagad: Boolean(form.enableNagad),
        enableRocket: Boolean(form.enableRocket),
        announcementEnabled: Boolean(form.announcementEnabled),
        openingIntroEnabled: Boolean(form.openingIntroEnabled),
        defaultLanguage: form.defaultLanguage === 'bn' ? 'bn' : 'en',
        updatedAt: serverTimestamp(),
      };
      if (form.shopName?.trim()) payload.shopName = form.shopName.trim().slice(0, 120);
      if (form.logoUrl?.trim()) payload.logoUrl = form.logoUrl.trim().slice(0, 500);
      if (form.phone?.trim()) payload.phone = form.phone.trim().slice(0, 32);
      if (form.whatsapp?.trim()) payload.whatsapp = form.whatsapp.trim().slice(0, 32);
      if (form.email?.trim()) payload.email = form.email.trim().slice(0, 160);
      if (form.addressEn?.trim()) payload.addressEn = form.addressEn.trim().slice(0, 300);
      if (form.facebookUrl?.trim()) payload.facebookUrl = form.facebookUrl.trim().slice(0, 300);
      if (form.instagramUrl?.trim()) payload.instagramUrl = form.instagramUrl.trim().slice(0, 300);
      if (form.linkedinUrl?.trim()) payload.linkedinUrl = form.linkedinUrl.trim().slice(0, 300);
      if (form.districtOverrides?.length) payload.districtOverrides = form.districtOverrides;
      if (form.announcementTextEn?.trim())
        payload.announcementTextEn = form.announcementTextEn.trim().slice(0, 240);
      if (form.announcementTextBn?.trim())
        payload.announcementTextBn = form.announcementTextBn.trim().slice(0, 300);
      if (form.invoiceHeader?.trim()) payload.invoiceHeader = form.invoiceHeader.trim().slice(0, 240);
      if (form.invoiceFooter?.trim()) payload.invoiceFooter = form.invoiceFooter.trim().slice(0, 300);
      if (form.invoiceTerms?.trim()) payload.invoiceTerms = form.invoiceTerms.trim().slice(0, 600);

      await setDoc(doc(db, 'settings', 'store'), payload);
      recordAudit('settings_save', 'settings', 'store', `Updated store settings (${tab})`);
      await reloadCatalog();
      notify('Store settings saved & synced');
    } catch {
      notify('Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addDistrictOverride = () => {
    const district = newDistrict.trim();
    const fee = Number(newDistrictFee);
    if (!district || Number.isNaN(fee) || fee < 0) return;
    const next: DistrictFeeOverride[] = [
      ...(form.districtOverrides || []).filter(
        (d) => d.district.toLowerCase() !== district.toLowerCase()
      ),
      { district, fee },
    ];
    setForm((f) => ({ ...f, districtOverrides: next }));
    setNewDistrict('');
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !inviteName.trim()) {
      notify('Enter staff name and email.', 'error');
      return;
    }
    try {
      await setDoc(doc(db, 'adminInvites', email), {
        email,
        name: inviteName.trim().slice(0, 120),
        role: inviteRole,
        createdAt: serverTimestamp(),
      });
      recordAudit('team_invite', 'adminInvite', email, `Invited ${email} as ${inviteRole}`);
      setInviteEmail('');
      setInviteName('');
      await loadTeam();
      notify(`Invite created for ${email}. They can now claim access on /admin login.`);
    } catch {
      notify('Could not create invite.', 'error');
    }
  };

  const handleUpdateAdmin = async (member: AdminUser, patch: Partial<AdminUser>) => {
    try {
      await setDoc(doc(db, 'admins', member.uid), {
        uid: member.uid,
        email: member.email,
        name: member.name,
        role: patch.role ?? member.role,
        active: patch.active ?? member.active,
        createdAt: member.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      recordAudit(
        'team_update',
        'admin',
        member.uid,
        `Updated ${member.email} role/status`
      );
      await loadTeam();
      notify('Team member updated');
    } catch {
      notify('Could not update member.', 'error');
    }
  };

  const handleRemoveInvite = async (email: string) => {
    try {
      await deleteDoc(doc(db, 'adminInvites', email));
      setInvites((prev) => prev.filter((i) => i.email !== email));
      notify('Invite cancelled');
    } catch {
      notify('Could not remove invite.', 'error');
    }
  };

  const handleSeedSample = async () => {
    if (!adminUser) return;
    setSeeding(true);
    try {
      await loadSampleDataToFirestore({
        uid: adminUser.uid,
        email: adminUser.email,
        role: adminUser.role,
      });
      await reloadCatalog();
      notify('Loaded 8 products, 4 categories, 3 banners & 5 sample orders');
    } catch {
      notify('Sample data seeding failed.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportBackup = async () => {
    setBackingUp(true);
    try {
      const backup = await exportFullBackupData();
      downloadJson(`elite-convocation-backup-${new Date().toISOString().slice(0, 10)}.json`, backup);
      notify('Full JSON backup downloaded');
    } catch {
      notify('Export failed.', 'error');
    } finally {
      setBackingUp(false);
    }
  };

  const TABS: { key: SettingsTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { key: 'shop', label: 'Shop Info', icon: Store },
    { key: 'payments', label: 'Payments', icon: CreditCard },
    { key: 'delivery', label: 'Delivery Zones', icon: Truck },
    { key: 'storefront', label: 'Storefront', icon: Globe },
    { key: 'invoice', label: 'Invoice', icon: FileText },
    { key: 'team', label: 'Team & Roles', icon: Shield },
    { key: 'logs', label: 'Activity Logs', icon: Activity },
    { key: 'data', label: 'Backup & Data', icon: Database },
  ];

  const showSaveBar = ['shop', 'payments', 'delivery', 'storefront', 'invoice'].includes(tab);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            Settings & Administration
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Owner-only controls for payments, Dhaka/District delivery fees, team roles, and backups.
          </p>
        </div>

        {showSaveBar && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveSettings()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold shadow-md hover:brightness-105 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        )}
      </div>

      {/* Scrollable Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold whitespace-nowrap transition border ${
                active
                  ? 'bg-[#0b1630] text-[#f5d77a] border-[#d4af37]/50 shadow-sm'
                  : 'bg-white dark:bg-[#0b1630]/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 sm:p-6 border border-slate-200/80 dark:border-white/10 shadow-sm">
        {tab === 'shop' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Shop Name</label>
              <input
                type="text"
                value={form.shopName || ''}
                onChange={(e) => setForm((f) => ({ ...f, shopName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Logo (WebP &lt; 300KB or URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.logoUrl || ''}
                  onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
                <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                  {logoPct !== null ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4" />
                  )}
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone || ''}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">WhatsApp</label>
              <input
                type="text"
                value={form.whatsapp || ''}
                onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Email</label>
              <input
                type="email"
                value={form.email || ''}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Address</label>
              <input
                type="text"
                value={form.addressEn || ''}
                onChange={(e) => setForm((f) => ({ ...f, addressEn: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Facebook URL</label>
              <input
                type="url"
                value={form.facebookUrl || ''}
                onChange={(e) => setForm((f) => ({ ...f, facebookUrl: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Instagram URL</label>
              <input
                type="url"
                value={form.instagramUrl || ''}
                onChange={(e) => setForm((f) => ({ ...f, instagramUrl: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
              />
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-5 max-w-2xl">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'enableCod', label: 'Cash on Delivery' },
                { key: 'enableBkash', label: 'bKash' },
                { key: 'enableNagad', label: 'Nagad' },
                { key: 'enableRocket', label: 'Rocket' },
              ].map((m) => (
                <label
                  key={m.key}
                  className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-white/15 cursor-pointer text-sm font-medium"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form[m.key as keyof StoreSettings])}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [m.key]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#d4af37]"
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  bKash Merchant / Personal
                </label>
                <input
                  type="text"
                  value={form.bkashNumber}
                  onChange={(e) => setForm((f) => ({ ...f, bkashNumber: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Nagad Number
                </label>
                <input
                  type="text"
                  value={form.nagadNumber}
                  onChange={(e) => setForm((f) => ({ ...f, nagadNumber: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Rocket Number
                </label>
                <input
                  type="text"
                  value={form.rocketNumber}
                  onChange={(e) => setForm((f) => ({ ...f, rocketNumber: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'delivery' && (
          <div className="space-y-6 max-w-2xl">
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Inside Dhaka Fee (৳)
                </label>
                <input
                  type="number"
                  value={form.dhakaDeliveryFee}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, dhakaDeliveryFee: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Outside Dhaka Fee (৳)
                </label>
                <input
                  type="number"
                  value={form.outsideDhakaDeliveryFee}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, outsideDhakaDeliveryFee: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Free Delivery Threshold (৳)
                </label>
                <input
                  type="number"
                  value={form.freeDeliveryThreshold}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, freeDeliveryThreshold: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-white/10 pt-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0b1630] dark:text-white">
                Custom District Delivery Overrides
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  placeholder="District name (e.g. Gazipur, Savar)"
                  className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                />
                <input
                  type="number"
                  value={newDistrictFee}
                  onChange={(e) => setNewDistrictFee(e.target.value)}
                  placeholder="৳ Fee"
                  className="w-28 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                />
                <button
                  type="button"
                  onClick={addDistrictOverride}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#0b1630] text-[#f5d77a] text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              {(form.districtOverrides || []).length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-xl">
                  {(form.districtOverrides || []).map((d) => (
                    <div
                      key={d.district}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <span className="font-medium">{d.district}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-bold">৳{d.fee}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              districtOverrides: (f.districtOverrides || []).filter(
                                (x) => x.district !== d.district
                              ),
                            }))
                          }
                          className="text-red-500 hover:underline text-xs"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'storefront' && (
          <div className="space-y-5 max-w-2xl">
            <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-white/15 cursor-pointer">
              <div>
                <p className="font-semibold text-sm">Top Announcement Bar</p>
                <p className="text-xs text-slate-500">Show urgent convocation notice above header</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(form.announcementEnabled)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, announcementEnabled: e.target.checked }))
                }
                className="w-5 h-5 accent-[#d4af37]"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Announcement Text (EN)
                </label>
                <input
                  type="text"
                  value={form.announcementTextEn || ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, announcementTextEn: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Announcement Text (BN)
                </label>
                <input
                  type="text"
                  value={form.announcementTextBn || ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, announcementTextBn: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm font-['Anek_Bangla']"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Default Storefront Language
                </label>
                <select
                  value={form.defaultLanguage || 'en'}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      defaultLanguage: e.target.value as 'en' | 'bn',
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
                >
                  <option value="en">English (EN)</option>
                  <option value="bn">Bangla (বাংলা)</option>
                </select>
              </div>
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-white/15 cursor-pointer">
                <span className="text-sm font-medium">Opening Intro Animation Flag</span>
                <input
                  type="checkbox"
                  checked={Boolean(form.openingIntroEnabled)}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, openingIntroEnabled: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#d4af37]"
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'invoice' && (
          <div className="space-y-4 max-w-2xl">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Invoice Top Header
              </label>
              <input
                type="text"
                value={form.invoiceHeader || ''}
                onChange={(e) => setForm((f) => ({ ...f, invoiceHeader: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Invoice Footer Note
              </label>
              <input
                type="text"
                value={form.invoiceFooter || ''}
                onChange={(e) => setForm((f) => ({ ...f, invoiceFooter: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Rental Return Terms & Policy
              </label>
              <textarea
                rows={3}
                value={form.invoiceTerms || ''}
                onChange={(e) => setForm((f) => ({ ...f, invoiceTerms: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-sm"
              />
            </div>
          </div>
        )}

        {tab === 'team' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSendInvite}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3"
            >
              <h3 className="text-sm font-bold flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#d4af37]" />
                Invite Team Member by Email
              </h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Full Name"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1630] text-sm"
                />
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1630] text-sm"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as AdminRole)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0b1630] text-sm"
                >
                  <option value="manager">Manager (Catalog + Orders)</option>
                  <option value="staff">Staff (Orders + Rentals)</option>
                  <option value="owner">Owner (Full Access)</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-sm font-bold"
                >
                  Create Invite
                </button>
              </div>
            </form>

            <div>
              <h3 className="text-sm font-bold mb-3">Active Admin Team ({admins.length})</h3>
              <div className="divide-y divide-slate-100 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-2xl">
                {admins.map((m) => (
                  <div
                    key={m.uid}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-sm">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <select
                        value={m.role}
                        onChange={(e) =>
                          void handleUpdateAdmin(m, { role: e.target.value as AdminRole })
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold"
                      >
                        <option value="owner">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="staff">Staff</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleUpdateAdmin(m, { active: !m.active })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          m.active
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-red-500/15 text-red-600'
                        }`}
                      >
                        {m.active ? 'Active' : 'Suspended'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {invites.length > 0 && (
              <div>
                <h3 className="text-sm font-bold mb-3">Pending Invitations ({invites.length})</h3>
                <div className="divide-y divide-slate-100 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-2xl">
                  {invites.map((inv) => (
                    <div
                      key={inv.email}
                      className="p-4 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold">{inv.name}</p>
                        <p className="text-xs text-slate-500">
                          {inv.email} • Role: <span className="uppercase font-bold">{inv.role}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveInvite(inv.email)}
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'logs' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Recent Admin Activity Audit Trail</h3>
            <div className="divide-y divide-slate-100 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-2xl max-h-[480px] overflow-y-auto">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#0b1630] dark:text-white">
                      {log.summary}
                    </span>
                    <p className="text-slate-500 mt-0.5">
                      {log.actorEmail} ({log.actorRole}) • {log.action}
                    </p>
                  </div>
                  <span className="text-slate-400 font-mono">
                    {log.targetType}:{log.targetId}
                  </span>
                </div>
              ))}
              {logs.length === 0 && (
                <p className="p-8 text-center text-xs text-slate-400">No activity recorded yet.</p>
              )}
            </div>
          </div>
        )}

        {tab === 'data' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/15 space-y-3">
              <h3 className="font-bold text-base">Load Sample Data</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Seeds 8 convocation products, 4 categories, 12 universities, 3 hero banners,
                coupons, and 5 realistic orders (including active & overdue rentals) into
                Firestore so every dashboard chart works immediately.
              </p>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedSample()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-xs font-bold disabled:opacity-60"
              >
                {seeding ? 'Seeding Firestore...' : 'Load Sample Data Now'}
              </button>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/15 space-y-3">
              <h3 className="font-bold text-base">Export Full JSON Backup</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Downloads a timestamped JSON archive of products, categories, universities, banners,
                coupons, orders, bulk quotes, customers, and reviews.
              </p>
              <button
                type="button"
                disabled={backingUp}
                onClick={() => void handleExportBackup()}
                className="px-4 py-2.5 rounded-xl bg-[#0b1630] text-[#f5d77a] text-xs font-bold disabled:opacity-60"
              >
                {backingUp ? 'Exporting...' : 'Download JSON Backup'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
