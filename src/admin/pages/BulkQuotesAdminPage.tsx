import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  MessageCircle,
  Phone,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAdmin } from '../context/AdminContext';
import { BulkQuotePayload, BulkQuoteStatus } from '../../types/store';

const COLUMNS: { key: BulkQuoteStatus; label: string; accent: string }[] = [
  { key: 'new', label: 'New', accent: 'bg-sky-500' },
  { key: 'reviewed', label: 'Contacted', accent: 'bg-amber-500' },
  { key: 'quoted', label: 'Quoted', accent: 'bg-indigo-500' },
  { key: 'won', label: 'Won', accent: 'bg-emerald-500' },
  { key: 'lost', label: 'Lost', accent: 'bg-rose-500' },
];

export const BulkQuotesAdminPage: React.FC = () => {
  const { adminRole, notify, recordAudit } = useAdmin();
  const [quotes, setQuotes] = useState<BulkQuotePayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [activeQuote, setActiveQuote] = useState<BulkQuotePayload | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const loadQuotes = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'bulkQuotes'), orderBy('createdAt', 'desc'), limit(200))
      );
      setQuotes(snap.docs.map((d) => d.data() as BulkQuotePayload));
    } catch {
      notify('Failed to load bulk quotes.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQuotes();
  }, []);

  const moveStatus = async (quote: BulkQuotePayload, nextStatus: BulkQuoteStatus) => {
    if (quote.status === nextStatus) return;
    try {
      await updateDoc(doc(db, 'bulkQuotes', quote.id), {
        status: nextStatus,
        notes: quote.notes || '',
      });
      setQuotes((prev) =>
        prev.map((q) => (q.id === quote.id ? { ...q, status: nextStatus } : q))
      );
      if (activeQuote?.id === quote.id) {
        setActiveQuote({ ...quote, status: nextStatus });
      }
      recordAudit(
        'quote_status',
        'bulkQuote',
        quote.id,
        `Moved ${quote.institutionName} quote to ${nextStatus}`
      );
      notify(`Quote moved to ${nextStatus}`);
    } catch {
      notify('Could not update quote stage.', 'error');
    }
  };

  const handleSaveNotes = async () => {
    if (!activeQuote) return;
    setSavingNote(true);
    try {
      const cleanNotes = notesDraft.slice(0, 1000);
      await updateDoc(doc(db, 'bulkQuotes', activeQuote.id), {
        status: activeQuote.status,
        notes: cleanNotes,
      });
      setQuotes((prev) =>
        prev.map((q) => (q.id === activeQuote.id ? { ...q, notes: cleanNotes } : q))
      );
      setActiveQuote({ ...activeQuote, notes: cleanNotes });
      notify('Notes saved');
    } catch {
      notify('Could not save notes.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async (q: BulkQuotePayload) => {
    if (adminRole !== 'owner') return;
    try {
      await deleteDoc(doc(db, 'bulkQuotes', q.id));
      setQuotes((prev) => prev.filter((item) => item.id !== q.id));
      if (activeQuote?.id === q.id) setActiveQuote(null);
      recordAudit('quote_delete', 'bulkQuote', q.id, `Deleted quote for ${q.institutionName}`);
      notify('Quote deleted');
    } catch {
      notify('Could not delete quote.', 'error');
    }
  };

  const filtered = quotes.filter((q) => {
    const s = search.trim().toLowerCase();
    if (!s) return true;
    return (
      q.institutionName.toLowerCase().includes(s) ||
      q.contactName.toLowerCase().includes(s) ||
      q.phone.toLowerCase().includes(s)
    );
  });

  const normalizeWhatsApp = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('880')) return digits;
    if (digits.startsWith('0')) return `88${digits}`;
    return digits;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            University Bulk Quotes Pipeline
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag cards across columns to track university and institution inquiries.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search university or phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0b1630]/80 border border-slate-200 dark:border-white/10 text-base sm:text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {COLUMNS.map((col) => (
            <div key={col.key} className="h-80 rounded-[20px] bg-white dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
          {COLUMNS.map((col) => {
            const items = filtered.filter((q) => {
              if (col.key === 'lost' && q.status === 'closed') return true;
              return q.status === col.key;
            });

            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!draggedId) return;
                  const targetQuote = quotes.find((q) => q.id === draggedId);
                  setDraggedId(null);
                  if (targetQuote) void moveStatus(targetQuote, col.key);
                }}
                className="bg-slate-100/80 dark:bg-white/[0.04] rounded-[20px] border border-slate-200/80 dark:border-white/10 p-3.5 min-h-[320px] flex flex-col gap-3"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.accent}`} />
                    <h2 className="text-sm font-bold text-[#0b1630] dark:text-white">{col.label}</h2>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-white/10 text-slate-600 dark:text-slate-300">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-300/80 dark:border-white/10 rounded-2xl py-8">
                    Drop quote here
                  </div>
                ) : (
                  <div className="space-y-3">
                    {items.map((q) => (
                      <div
                        key={q.id}
                        draggable
                        onDragStart={() => setDraggedId(q.id)}
                        onClick={() => {
                          setActiveQuote(q);
                          setNotesDraft(q.notes || '');
                        }}
                        className="bg-white dark:bg-[#0b1630] rounded-2xl p-3.5 border border-slate-200/70 dark:border-white/10 shadow-sm hover:shadow-md cursor-pointer transition space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0b1630] dark:text-white">
                            <Building2 className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
                            <span className="line-clamp-2">{q.institutionName}</span>
                          </div>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                          <p className="font-medium text-slate-700 dark:text-slate-200">
                            {q.contactName} • {q.phone}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#0b1630] dark:text-[#f5d77a]">
                              {q.quantity} sets ({q.orderMode.toUpperCase()})
                            </span>
                            {q.eventDate && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {q.eventDate}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Mobile-friendly stage selector */}
                        <div
                          className="pt-2 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={q.status === 'closed' ? 'lost' : q.status}
                            onChange={(e) => void moveStatus(q, e.target.value as BulkQuoteStatus)}
                            className="text-xs px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/10 border border-transparent focus:border-[#d4af37]"
                          >
                            {COLUMNS.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <a
                            href={`https://wa.me/${normalizeWhatsApp(q.phone)}?text=${encodeURIComponent(
                              `Assalamu Alaikum ${q.contactName}, thank you for requesting a bulk convocation quote for ${q.institutionName} (${q.quantity} units) from Elite Convocation.`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Quote Detail Modal */}
      {activeQuote && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b1630] rounded-[20px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#0b1630] dark:text-white">
                  {activeQuote.institutionName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Contact: {activeQuote.contactName} • {activeQuote.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuote(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 dark:bg-white/5 p-3.5 rounded-2xl">
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Quantity</p>
                  <p className="font-bold">{activeQuote.quantity} pcs</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Mode</p>
                  <p className="font-bold uppercase">{activeQuote.orderMode}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Event Date</p>
                  <p className="font-bold">{activeQuote.eventDate || 'TBD'}</p>
                </div>
              </div>

              {activeQuote.requirements && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">Requirements</p>
                  <p className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                    {activeQuote.requirements}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Pipeline Notes & Quote Price
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Quoted ৳1,850/set, sample dispatched..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${activeQuote.phone}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                  <a
                    href={`https://wa.me/${normalizeWhatsApp(activeQuote.phone)}?text=${encodeURIComponent(
                      `Hello ${activeQuote.contactName}, following up on your bulk convocation request for ${activeQuote.institutionName}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Reply on WhatsApp
                  </a>
                  {adminRole === 'owner' && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(activeQuote)}
                      className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                      title="Delete Quote"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={savingNote}
                  onClick={() => void handleSaveNotes()}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f5d77a] text-[#05070f] text-xs font-bold"
                >
                  {savingNote ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
