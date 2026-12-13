import { useCallback, useEffect, useState } from 'react';
import { Star, Loader2, MessageSquare } from 'lucide-react';
import { getMethod } from '../../utils/apiService';
import { formatDate } from '../../utils/format';

const PAGE_SIZE = 5;

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'G';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

// Show first name + last initial only; reviewer details beyond that stay private.
function displayName(review) {
  const full = review?.userId?.name || review?.user?.name || '';
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Gigzi customer';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

function StarRow({ value, size = 'w-4 h-4' }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-sun text-sun' : 'text-slate-200'}`} />
      ))}
    </span>
  );
}

/** Public reviews for an artist. Calls onStats({ average, total }) once loaded. */
export default function ArtistReviews({ artistId, onStats }) {
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    async (nextPage) => {
      try {
        nextPage === 1 ? setLoading(true) : setLoadingMore(true);
        const res = await getMethod(`/client/reviews/artist/${artistId}/reviews`, null, { page: nextPage, limit: PAGE_SIZE });
        const list = Array.isArray(res?.data) ? res.data : [];
        const merged = nextPage === 1 ? list : null;
        setReviews((prev) => merged || [...prev, ...list]);
        setPage(nextPage);
        setHasMore(Boolean(res?.pagination?.hasNextPage));
        const totalItems = res?.pagination?.totalItems ?? list.length;
        setTotal(totalItems);
        if (nextPage === 1 && onStats) {
          const avg = list.length ? list.reduce((s, r) => s + (Number(r.rating) || 0), 0) / list.length : 0;
          onStats({ average: avg, total: totalItems });
        }
      } catch {
        if (nextPage === 1) setReviews([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [artistId, onStats]
  );

  useEffect(() => {
    if (artistId) load(1);
  }, [artistId, load]);

  const average = reviews.length ? reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length : 0;

  return (
    <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-ink">Reviews</h2>
        {total > 0 && (
          <span className="inline-flex items-center gap-2 text-sm text-slate-600">
            <StarRow value={average} />
            <b className="text-slate-900">{average.toFixed(1)}</b> · {total} review{total === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {loading ? (
        <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-brand-600" /></div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-line p-6 text-center">
          <MessageSquare className="w-7 h-7 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-600 text-sm font-medium">No reviews yet</p>
          <p className="text-gray-400 text-xs mt-1">Be the first to book and review this artist</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {reviews.map((r) => (
            <li key={r._id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-600 to-brand-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {initials(displayName(r))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-slate-900 truncate">{displayName(r)}</p>
                    <span className="text-xs text-slate-400 shrink-0">{formatDate(r.createdAt)}</span>
                  </div>
                  <StarRow value={Number(r.rating) || 0} size="w-3.5 h-3.5" />
                  {r.comment && <p className="mt-1.5 text-sm text-slate-600 whitespace-pre-wrap break-words">{r.comment}</p>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <button
          type="button"
          onClick={() => load(page + 1)}
          disabled={loadingMore}
          className="mt-4 w-full py-2.5 rounded-full border border-brand-700/15 text-sm font-semibold text-ink hover:bg-surface disabled:opacity-60"
        >
          {loadingMore ? 'Loading…' : `Show more reviews`}
        </button>
      )}
    </div>
  );
}
