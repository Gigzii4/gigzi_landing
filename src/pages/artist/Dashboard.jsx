import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { getMethod, putMethod } from '../../utils/apiService';
import {
  Package,
  Calendar,
  Wallet,
  Images,
  Clock3,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';

const STATUS_OPTIONS = ['pending', 'confirmed', 'left_for_event', 'on_going', 'completed', 'cancelled'];

const FILTERS = [
  { key: 'active', label: 'Active' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'on_going', label: 'On going' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
];

function formatDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatStatus(status) {
  if (!status) return 'Pending';
  return String(status).replace(/_/g, ' ');
}

function formatCategory(category) {
  if (!category) return null;
  if (typeof category === 'object') return category.name || null;
  return String(category);
}

function formatAddress(address) {
  if (!address) return null;
  if (typeof address === 'string') return address.trim() || null;
  if (typeof address === 'object') {
    return [address.street, address.city, address.state, address.pincode]
      .filter(Boolean)
      .join(', ') || null;
  }
  return null;
}

function clientNameOf(order) {
  return (
    order.userId?.name ||
    order.clientName ||
    order.userName ||
    (typeof order.userId === 'string' ? 'Client' : null) ||
    'Client'
  );
}

function isActiveStatus(status) {
  const s = String(status || '').toLowerCase();
  return s && s !== 'completed' && s !== 'cancelled' && s !== 'canceled';
}

function statusSelectClass(status) {
  switch (String(status || '').toLowerCase()) {
    case 'completed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'cancelled':
    case 'canceled':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'confirmed':
    case 'left_for_event':
    case 'on_going':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'pending':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function ArtistDashboard() {
  const { token, username } = useAuthStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [filter, setFilter] = useState('active');
  const [query, setQuery] = useState('');

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await getMethod('/artist/order/getMyOrders', token);
      if (response?.success && response?.data) {
        setOrders(Array.isArray(response.data) ? response.data : []);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      setUpdatingId(orderId);
      const response = await putMethod(
        `/artist/order/updateOrderStatus/${orderId}`,
        { status: newStatus },
        token
      );
      if (response?.error) {
        alert(response.error);
        return;
      }
      if (response?.success === false) {
        alert(response?.error || response?.message || 'Failed to update status');
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status: newStatus } : o))
      );
    } catch (error) {
      console.error('Error updating order status:', error);
      alert('Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = useMemo(() => {
    const active = orders.filter((o) => isActiveStatus(o.status)).length;
    const pending = orders.filter((o) => String(o.status).toLowerCase() === 'pending').length;
    const completed = orders.filter((o) => String(o.status).toLowerCase() === 'completed').length;
    return { active, pending, completed, all: orders.length };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    let list = orders;
    if (filter === 'active') list = list.filter((o) => isActiveStatus(o.status));
    else if (filter === 'all') list = orders;
    else list = list.filter((o) => String(o.status).toLowerCase() === filter);

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((o) => {
        const name = clientNameOf(o).toLowerCase();
        const cat = (formatCategory(o.eventCategory) || '').toLowerCase();
        const id = String(o._id || '').toLowerCase();
        return name.includes(q) || cat.includes(q) || id.includes(q);
      });
    }
    return list;
  }, [orders, filter, query]);

  const firstName = (username?.trim() || 'Artist').split(/\s+/)[0];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F6FA]">
      {/* Compact header — orders first */}
      <header className="bg-gradient-to-r from-[#021d5c] to-[#3d4db8] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-white/65 text-sm">{greeting()}, {firstName}</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Your orders</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/artist/portfolio')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-xs font-semibold transition"
              >
                <Images className="w-3.5 h-3.5" />
                Portfolio
              </button>
              <button
                type="button"
                onClick={() => navigate('/artist/slots')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-xs font-semibold transition"
              >
                <Calendar className="w-3.5 h-3.5" />
                Slots
              </button>
              <button
                type="button"
                onClick={() => navigate('/artist/wallet')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-xs font-semibold transition"
              >
                <Wallet className="w-3.5 h-3.5" />
                Wallet
              </button>
              <button
                type="button"
                onClick={fetchData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-xs font-semibold transition disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 min-w-[88px]">
              <p className="text-[11px] text-white/60">Active</p>
              <p className="text-xl font-bold tabular-nums">{counts.active}</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 min-w-[88px]">
              <p className="text-[11px] text-white/60">Pending</p>
              <p className="text-xl font-bold tabular-nums">{counts.pending}</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 min-w-[88px]">
              <p className="text-[11px] text-white/60">Done</p>
              <p className="text-xl font-bold tabular-nums">{counts.completed}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 -mt-3 pb-12 relative z-10">
        {/* Search + filters */}
        <div className="bg-white rounded-2xl border border-[#EEF0F6] shadow-sm p-3 sm:p-4 mb-4">
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by client, category, or order ID"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#021d5c]/20 focus:border-[#021d5c]/30"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              const count =
                f.key === 'active'
                  ? counts.active
                  : f.key === 'all'
                    ? counts.all
                    : orders.filter((o) => String(o.status).toLowerCase() === f.key).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#021d5c] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {f.label}
                  <span
                    className={`text-[11px] rounded-full px-1.5 py-0.5 tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile tools row */}
        <div className="flex sm:hidden gap-2 mb-4 overflow-x-auto">
          {[
            { label: 'Portfolio', path: '/artist/portfolio', icon: Images },
            { label: 'Slots', path: '/artist/slots', icon: Calendar },
            { label: 'Wallet', path: '/artist/wallet', icon: Wallet },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.path}
                type="button"
                onClick={() => navigate(t.path)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white border border-[#EEF0F6] px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <Icon className="w-3.5 h-3.5 text-[#021d5c]" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Orders list — main focus */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-white border border-[#EEF0F6] animate-pulse" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-16 px-6 bg-white rounded-2xl border border-[#EEF0F6]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
              <Package className="w-6 h-6 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No orders here</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              {orders.length === 0
                ? 'New client bookings will appear in this list.'
                : 'Try another filter or clear your search.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-500 px-0.5">
              {filteredOrders.length} order{filteredOrders.length === 1 ? '' : 's'}
            </p>
            {filteredOrders.map((order) => {
              const name = clientNameOf(order);
              const category = formatCategory(order.eventCategory);
              const dateText = formatDate(order.eventDate || order.slotId?.Date);
              const address = formatAddress(order.eventLocation || order.address);
              const amount = order.amount ?? order.totalAmount;
                  const timeText = order.eventTime || 'Full day';

              return (
                <article
                  key={order._id}
                  className="rounded-2xl border border-[#EEF0F6] bg-white p-4 sm:p-5 hover:border-[#021d5c]/20 hover:shadow-sm transition"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="h-12 w-12 shrink-0 rounded-2xl bg-gradient-to-br from-[#021d5c] to-[#3d4db8] text-white flex items-center justify-center font-bold">
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900 text-base truncate">{name}</h3>
                          {category && (
                            <span className="inline-flex rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[11px] font-semibold">
                              {category}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                          #{String(order._id).slice(-8).toUpperCase()}
                        </p>
                        <div className="mt-2.5 space-y-1">
                          {dateText && (
                            <div className="flex items-center text-sm text-slate-600">
                              <Calendar className="w-3.5 h-3.5 mr-1.5 text-[#021d5c]/70 shrink-0" />
                              <span className="truncate">{dateText}</span>
                              {timeText ? <span className="text-slate-400 ml-1">· {timeText}</span> : null}
                            </div>
                          )}
                          {address && (
                            <div className="flex items-center text-sm text-slate-600">
                              <MapPin className="w-3.5 h-3.5 mr-1.5 text-[#021d5c]/70 shrink-0" />
                              <span className="truncate">{address}</span>
                            </div>
                          )}
                          {!dateText && !address && (
                            <div className="flex items-center text-sm text-slate-500">
                              <Clock3 className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                              Event details pending
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 sm:min-w-[220px] sm:pl-4 sm:border-l sm:border-slate-100">
                      <div className="sm:text-right">
                        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-medium">
                          Amount
                        </p>
                        <p className="text-lg font-bold text-slate-900 tabular-nums">
                          {amount != null ? `₹${Number(amount).toLocaleString('en-IN')}` : '—'}
                        </p>
                      </div>
                      <select
                        value={order.status || 'pending'}
                        onChange={(e) => handleStatusChange(order._id, e.target.value)}
                        disabled={updatingId === order._id || order.status === 'cancelled'}
                        aria-label={`Update status for ${name}`}
                        className={`text-xs capitalize px-3 py-2 rounded-full border font-semibold cursor-pointer outline-none focus:ring-2 focus:ring-[#021d5c]/20 disabled:cursor-not-allowed disabled:opacity-70 max-w-[148px] ${statusSelectClass(
                          order.status
                        )}`}
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {formatStatus(status)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
