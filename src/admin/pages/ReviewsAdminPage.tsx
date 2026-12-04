import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  MessageSquareQuote,
  Reply,
  Star,
  Trash2,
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
import { ReviewRecord } from '../../types/store';

export const ReviewsAdminPage: React.FC = () => {
  const { notify, recordAudit } = useAdmin();
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'hidden'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(150))
      );
      const list = snap.docs.map((d) => d.data() as ReviewRecord);
      setReviews(list);
      const drafts: Record<string, string> = {};
      list.forEach((r) => {
        if (r.reply) drafts[r.id] = r.reply;
      });
      setReplyDrafts(drafts);
    } catch {
      notify('Failed to load reviews.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReviews();
  }, []);

  const updateReviewStatus = async (r: ReviewRecord, status: ReviewRecord['status']) => {
    try {
      await updateDoc(doc(db, 'reviews', r.id), {
        status,
        reply: r.reply || '',
      });
      setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)));
      recordAudit('review_moderate', 'review', r.id, `Marked review from ${r.customerName} as ${status}`);
      notify(`Review ${status}`);
    } catch {
      notify('Could not update review status.', 'error');
    }
  };

  const handleSaveReply = async (r: ReviewRecord) => {
    const reply = (replyDrafts[r.id] || '').trim().slice(0, 600);
    try {
      await updateDoc(doc(db, 'reviews', r.id), {
        status: r.status,
        reply,
      });
      setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, reply } : x)));
      setActiveReplyId(null);
      notify('Reply published');
    } catch {
      notify('Could not save reply.', 'error');
    }
  };

  const handleDelete = async (r: ReviewRecord) => {
    try {
      await deleteDoc(doc(db, 'reviews', r.id));
      setReviews((prev) => prev.filter((x) => x.id !== r.id));
      recordAudit('review_delete', 'review', r.id, `Deleted review from ${r.customerName}`);
      notify('Review deleted');
    } catch {
      notify('Could not delete review.', 'error');
    }
  };

  const filtered = reviews.filter(
    (r) => statusFilter === 'all' || r.status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0b1630] dark:text-white">
            Customer Reviews
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Approve graduate feedback, hide spam, and post official store replies.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-white/10">
          {(['all', 'pending', 'approved', 'hidden'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                statusFilter === tab
                  ? 'bg-white dark:bg-[#0b1630] text-[#0b1630] dark:text-[#f5d77a] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 rounded-[20px] bg-white dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] border border-slate-200/80 dark:border-white/10 p-12 text-center space-y-2">
          <MessageSquareQuote className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="font-semibold text-[#0b1630] dark:text-white">No reviews found</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submitted product reviews will appear here for moderation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="bg-white dark:bg-[#0b1630]/80 rounded-[20px] p-5 border border-slate-200/80 dark:border-white/10 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#0b1630] dark:text-white">{r.customerName}</p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                        r.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : r.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Product: {r.productName || r.productId}
                  </p>
                </div>

                <div className="flex items-center gap-1 text-[#d4af37]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < r.rating ? 'fill-[#d4af37]' : 'text-slate-300'}`}
                    />
                  ))}
                </div>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-200">{r.comment}</p>

              {r.reply && activeReplyId !== r.id && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-400/20 text-xs">
                  <span className="font-bold text-[#0b1630] dark:text-[#f5d77a]">
                    Elite Convocation Reply:
                  </span>{' '}
                  <span className="text-slate-700 dark:text-slate-200">{r.reply}</span>
                </div>
              )}

              {activeReplyId === r.id && (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={replyDrafts[r.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder="Write official store response..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-base sm:text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveReplyId(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveReply(r)}
                      className="px-4 py-1.5 rounded-lg bg-[#0b1630] text-[#f5d77a] text-xs font-bold"
                    >
                      Post Reply
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center gap-2">
                {r.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => void updateReviewStatus(r, 'approved')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                )}
                {r.status !== 'hidden' && (
                  <button
                    type="button"
                    onClick={() => void updateReviewStatus(r, 'hidden')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-semibold"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveReplyId(r.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold"
                >
                  <Reply className="w-3.5 h-3.5" />
                  {r.reply ? 'Edit Reply' : 'Reply'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(r)}
                  className="ml-auto p-1.5 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
