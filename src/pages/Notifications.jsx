import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod, putMethod } from '../utils/apiService';
import { Bell, Package, CreditCard, CalendarDays, Settings2, Megaphone, LifeBuoy, ChevronRight } from 'lucide-react';
import { PageHeader, PageBody, Spinner, EmptyState, ErrorState, secondaryBtn } from '../components/ui/PageShell';
import { timeAgo } from '../utils/format';

const PAGE_SIZE = 20;

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'order', label: 'Orders' },
  { key: 'payment', label: 'Payments' },
];

const TYPE_ICON = {
  order: Package,
  payment: CreditCard,
  booking: CalendarDays,
  system: Settings2,
  promotion: Megaphone,
};

/** Where tapping a notification should go. The backend nests ids under `data`. */
function targetOf(n, isArtist) {
  const d = n?.data || {};
  if (isArtist) {
    const orderId = d.orderId || n.orderId;
    if (orderId) return `/artist/orders/${orderId}`;
    if (d.action === 'view_wallet') return '/artist/wallet';
    if (d.action === 'view_reviews' || d.type === 'review') return '/artist/reviews';
    if (d.action === 'view_profile') return '/artist/profile';
    if (n.type === 'booking') return '/artist/slots';
    return null;
  }
  if (d.ticketId) return `/support/tickets/${d.ticketId}`;
  const orderId = d.orderId || n.orderId;
  if (orderId) return `/orders/${orderId}`;
  return null;
}

export default function Notifications() {
  const { token, role } = useAuthStore();
  const isArtist = role === 'artist';
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const response = await getMethod('/client/notifications/unread-count', token);
      setUnreadCount(response?.data?.count || 0);
    } catch {
      /* badge is optional */
    }
  }, [token]);

  const load = useCallback(
    async (nextPage = 1) => {
      if (!token) return;
      try {
        setError('');
        nextPage === 1 ? setLoading(true) : setLoadingMore(true);
        const params = { page: nextPage, limit: PAGE_SIZE };
        if (filter === 'unread') params.isRead = 'false';
        else if (filter !== 'all') params.type = filter;
        const response = await getMethod('/client/notifications', token, params);
        const list = Array.isArray(response?.data) ? response.data : [];
        setNotifications((prev) => (nextPage === 1 ? list : [...prev, ...list]));
        setPage(nextPage);
        setHasMore(response?.pagination ? Boolean(response.pagination.hasNextPage) : list.length === PAGE_SIZE);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [token, filter]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  useEffect(() => {
    if (token) fetchUnreadCount();
  }, [token, fetchUnreadCount]);

  const markAsRead = async (id) => {
    const res = await putMethod(`/client/notifications/${id}/read`, {}, token);
    if (res?.error) return;
    setNotifications((list) => list.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllAsRead = async () => {
    const res = await putMethod('/client/notifications/read-all', {}, token);
    if (res?.error) return;
    setNotifications((list) => (filter === 'unread' ? [] : list.map((n) => ({ ...n, isRead: true }))));
    setUnreadCount(0);
  };

  const open = async (n) => {
    if (!n.isRead) markAsRead(n._id);
    const to = targetOf(n, isArtist);
    if (to) navigate(to);
  };

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
        backTo="/account"
        right={
          unreadCount > 0 && (
            <button onClick={markAllAsRead} className="shrink-0 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-full text-sm font-semibold">
              Mark all read
            </button>
          )
        }
      />

      <PageBody>
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border transition ${
                filter === f.key ? 'bg-brand-600 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {f.label}
              {f.key === 'unread' && unreadCount > 0 && (
                <span className={`rounded-full px-1.5 text-[11px] ${filter === f.key ? 'bg-white/20' : 'bg-brand-600 text-white'}`}>{unreadCount}</span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <Spinner label="Loading notifications…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load(1)} />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            text="Booking confirmations, payment updates and support replies will show up here."
          />
        ) : (
          <ul className="space-y-3">
            {notifications.map((n) => {
              const Icon = n?.data?.ticketId ? LifeBuoy : TYPE_ICON[n.type] || Bell;
              const to = targetOf(n, isArtist);
              return (
                <li key={n._id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={`w-full text-left bg-white rounded-2xl p-4 sm:p-5 border transition flex items-start gap-4 ${
                      n.isRead ? 'border-line' : 'border-brand-600/30 bg-surface'
                    } ${to ? 'hover:shadow-md' : 'cursor-default'}`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600/10">
                      <Icon className="w-5 h-5 text-brand-600" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={`text-sm ${n.isRead ? 'font-semibold text-slate-700' : 'font-bold text-slate-900'}`}>
                          {n.title || 'Notification'}
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                          {!n.isRead && <span className="h-2 w-2 rounded-full bg-brand-600" aria-label="Unread" />}
                        </span>
                      </span>
                      {n.message && <span className="block text-sm text-slate-600 mt-1">{n.message}</span>}
                    </span>
                    {to && <ChevronRight className="w-4 h-4 text-slate-300 self-center shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {hasMore && !loading && (
          <div className="text-center pt-4">
            <button type="button" onClick={() => load(page + 1)} disabled={loadingMore} className={secondaryBtn}>
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </PageBody>
    </div>
  );
}
