import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquareText, Star } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { PageHeader, PageBody, Spinner, ErrorState, EmptyState, card } from '../../components/ui/PageShell';
import { Chip, PhotoOrInitials } from '../../components/ui/kit';
import { getArtistProfile } from '../../utils/artistOnboarding';
import { getArtistReviews } from '../../utils/artistApi';
import { timeAgo } from '../../utils/format';

/** "Priya Sharma" -> "Priya S." — reviewers' full names and emails stay private. */
const displayName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Gigzi client';
  const first = parts[0][0].toUpperCase() + parts[0].slice(1).toLowerCase();
  return parts.length > 1 ? `${first} ${parts[parts.length - 1][0].toUpperCase()}.` : first;
};

const ratingOfReview = (r) => Math.max(0, Math.min(5, Math.round(Number(r.rating) || 0)));

function Stars({ value, size = 'w-4 h-4' }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${size} ${i <= value ? 'fill-sun text-sun' : 'text-line'}`} />
      ))}
    </span>
  );
}

export default function Reviews() {
  const { token } = useAuthStore();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const me = await getArtistProfile(token);
      if (!me?._id) throw new Error('Could not load your profile');
      const { reviews: list } = await getArtistReviews(me._id);
      setReviews(list);
    } catch (e) {
      setError(e?.message || 'Could not load reviews');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = useMemo(() => {
    const dist = [0, 0, 0, 0, 0];
    let sum = 0;
    reviews.forEach((r) => {
      const v = ratingOfReview(r);
      if (v >= 1) dist[v - 1] += 1;
      sum += Number(r.rating) || 0;
    });
    return { avg: reviews.length ? sum / reviews.length : 0, dist };
  }, [reviews]);

  const shown = filter ? reviews.filter((r) => ratingOfReview(r) === filter) : reviews;

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader title="Reviews" subtitle="What clients say about you" backTo="/artist/profile" />
      <PageBody>
        {loading ? (
          <Spinner label="Loading reviews…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title="No reviews yet"
            text="Clients can review you after a completed gig. Great first gigs lead to great first reviews."
          />
        ) : (
          <div className="space-y-4">
            <section className={`${card} p-5 sm:p-6 flex flex-col sm:flex-row gap-6`}>
              <div className="text-center sm:text-left sm:pr-6 sm:border-r border-line shrink-0">
                <p className="text-5xl font-extrabold text-ink tabular-nums">{summary.avg.toFixed(1)}</p>
                <Stars value={Math.round(summary.avg)} size="w-5 h-5" />
                <p className="text-sm text-ink-soft mt-1">{reviews.length} review{reviews.length === 1 ? '' : 's'}</p>
              </div>
              <ul className="flex-1 space-y-1.5">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = summary.dist[n - 1];
                  return (
                    <li key={n} className="flex items-center gap-3 text-sm">
                      <span className="w-8 text-ink font-semibold">{n} ★</span>
                      <span className="flex-1 h-2 rounded-full bg-surface">
                        <span className="block h-2 rounded-full bg-sun" style={{ width: `${(count / reviews.length) * 100}%` }} />
                      </span>
                      <span className="w-8 text-right text-ink-soft tabular-nums">{count}</span>
                    </li>
                  );
                })}
              </ul>
            </section>

            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              <Chip active={filter === 0} onClick={() => setFilter(0)}>All</Chip>
              {[5, 4, 3, 2, 1].map((n) => (
                <Chip key={n} active={filter === n} onClick={() => setFilter(n)}>{n} ★ ({summary.dist[n - 1]})</Chip>
              ))}
            </div>

            {shown.length === 0 ? (
              <p className="text-center text-sm text-ink-soft py-8">No {filter}-star reviews.</p>
            ) : (
              <ul className="space-y-3">
                {shown.map((r) => {
                  const name = displayName(r.userId?.name);
                  return (
                    <li key={r._id} className={`${card} p-5`}>
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl overflow-hidden shrink-0">
                          <PhotoOrInitials name={name} className="w-full h-full" textClass="text-sm" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-ink truncate">{name}</p>
                          <p className="text-xs text-ink-soft">{timeAgo(r.createdAt)}</p>
                        </div>
                        <Stars value={ratingOfReview(r)} />
                      </div>
                      {r.comment || r.review ? (
                        <p className="mt-3 text-sm text-ink leading-relaxed whitespace-pre-line">{r.comment || r.review}</p>
                      ) : (
                        <p className="mt-3 text-sm text-ink-soft italic">Rated without a comment.</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="text-center text-xs text-ink-soft pt-2">Replying to reviews isn't available yet.</p>
          </div>
        )}
      </PageBody>
    </div>
  );
}
