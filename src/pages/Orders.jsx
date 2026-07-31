import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod } from '../utils/apiService';
import {
  Package,
  Calendar,
  MapPin,
  Clock,
  ChevronRight,
  Sparkles,
  Search,
} from 'lucide-react';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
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

function artistNameOf(order) {
  return (
    order.artistName ||
    order.artist?.name ||
    order.artistId?.artistProfile?.name ||
    order.artistId?.name ||
    'Artist booking'
  );
}

function statusBadge(status) {
  switch (String(status || '').toLowerCase()) {
    case 'completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    case 'cancelled':
      return 'bg-rose-50 text-rose-700 border-rose-100';
    case 'confirmed':
    case 'left_for_event':
    case 'on_going':
      return 'bg-sky-50 text-sky-700 border-sky-100';
    case 'pending':
      return 'bg-amber-50 text-amber-700 border-amber-100';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-100';
  }
}

function isActiveStatus(status) {
  const s = String(status || '').toLowerCase();
  return s && s !== 'completed' && s !== 'cancelled';
}

function OrderCard({ order, onOpen }) {
  const name = artistNameOf(order);
  const initial = name.charAt(0).toUpperCase();
  const category = formatCategory(order.eventCategory);
  const dateText = formatDate(order.eventDate || order.slotId?.Date);
  const address = formatAddress(order.eventLocation || order.address);
  const amount = order.amount ?? order.totalAmount;
  const timeText =
    order.eventTime ||
    (order.slotId?.slotNumber === 1
      ? 'Morning / Afternoon'
      : order.slotId?.slotNumber === 2
        ? 'Evening'
        : null);

  return (
    <button
      type="button"
      onClick={() => onOpen(order._id)}
      className="w-full text-left group bg-white rounded-3xl border border-[#EEF0F6] shadow-sm hover:shadow-md hover:border-[#021d5c]/15 transition overflow-hidden"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#021d5c] to-[#3d4db8] text-white flex items-center justify-center text-lg font-bold shrink-0 shadow-sm">
            {initial}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 truncate group-hover:text-[#021d5c] transition">
                  {name}
                </h3>
                {category && (
                  <p className="text-sm text-slate-500 mt-0.5 truncate">{category}</p>
                )}
              </div>
              <span
                className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${statusBadge(
                  order.status
                )}`}
              >
                {formatStatus(order.status)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {dateText && (
                <div className="flex items-center text-sm text-slate-600">
                  <Calendar className="w-4 h-4 mr-2 text-[#021d5c]/70 shrink-0" />
                  <span className="truncate">{dateText}</span>
                </div>
              )}
              {timeText && (
                <div className="flex items-center text-sm text-slate-600">
                  <Clock className="w-4 h-4 mr-2 text-[#021d5c]/70 shrink-0" />
                  <span className="truncate">{timeText}</span>
                </div>
              )}
              {address && (
                <div className="flex items-center text-sm text-slate-600 sm:col-span-2">
                  <MapPin className="w-4 h-4 mr-2 text-[#021d5c]/70 shrink-0" />
                  <span className="truncate">{address}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">
              Amount
            </p>
            <p className="text-lg font-bold text-slate-900">
              {amount != null ? `₹${Number(amount).toLocaleString('en-IN')}` : '—'}
            </p>
          </div>
          <span className="inline-flex items-center text-sm font-semibold text-[#021d5c] group-hover:gap-2 transition-all">
            View details
            <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-0.5 transition" />
          </span>
        </div>
      </div>
    </button>
  );
}

export default function Orders() {
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const fetchOrders = async () => {
      if (!token) return;
      try {
        setLoading(true);
        const response = await getMethod('/client/order/getUserOrders', token);
        if (response?.success && response?.data) {
          setOrders(Array.isArray(response.data) ? response.data : []);
        }
      } catch (error) {
        console.error('Error fetching orders:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [token]);

  const counts = useMemo(() => {
    const all = orders.length;
    const active = orders.filter((o) => isActiveStatus(o.status)).length;
    const completed = orders.filter(
      (o) => String(o.status).toLowerCase() === 'completed'
    ).length;
    const cancelled = orders.filter(
      (o) => String(o.status).toLowerCase() === 'cancelled'
    ).length;
    return { all, active, completed, cancelled };
  }, [orders]);

  const filtered = useMemo(() => {
    let list = orders;
    if (filter === 'active') list = list.filter((o) => isActiveStatus(o.status));
    if (filter === 'completed') {
      list = list.filter((o) => String(o.status).toLowerCase() === 'completed');
    }
    if (filter === 'cancelled') {
      list = list.filter((o) => String(o.status).toLowerCase() === 'cancelled');
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((o) => {
        const name = artistNameOf(o).toLowerCase();
        const cat = (formatCategory(o.eventCategory) || '').toLowerCase();
        const id = String(o._id || '').toLowerCase();
        return name.includes(q) || cat.includes(q) || id.includes(q);
      });
    }
    return list;
  }, [orders, filter, query]);

  return (
    <div className="min-h-screen bg-[#F4F6FB]">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 20%, rgba(255,255,255,0.16), transparent 42%), radial-gradient(circle at 88% 8%, rgba(110,231,183,0.12), transparent 34%)',
          }}
        />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-10 sm:pb-12">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <p className="text-white/65 text-sm font-medium mb-1">Your bookings</p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">My Orders</h1>
              <p className="text-white/75 text-sm mt-2">
                Track status, open details, or get help from Gigzi.
              </p>
            </div>
            <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-white/10 border border-white/15 items-center justify-center">
              <Package className="w-7 h-7 text-white/90" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-md">
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-3 backdrop-blur">
              <p className="text-[11px] text-white/60">Total</p>
              <p className="text-xl font-bold">{counts.all}</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-3 backdrop-blur">
              <p className="text-[11px] text-white/60">Active</p>
              <p className="text-xl font-bold">{counts.active}</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-3 backdrop-blur">
              <p className="text-[11px] text-white/60">Done</p>
              <p className="text-xl font-bold">{counts.completed}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-5 pb-14 relative z-10">
        {/* Search + filters */}
        <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-3 sm:p-4 mb-4">
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by artist, category, or order ID"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#021d5c]/20 focus:border-[#021d5c]/30"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              const count = counts[f.key] ?? counts.all;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#021d5c] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {f.label}
                  <span
                    className={`text-[11px] rounded-full px-1.5 py-0.5 ${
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

        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="h-40 rounded-3xl bg-white border border-[#EEF0F6] animate-pulse"
              />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-16 px-6 bg-white rounded-3xl border border-[#EEF0F6] shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-[#021d5c]/8 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-8 h-8 text-[#021d5c]" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">No bookings yet</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-sm mx-auto">
              When you book an artist, your orders will show up here with status and details.
            </p>
            <Link
              to="/home"
              className="inline-flex items-center justify-center bg-[#021d5c] text-white px-6 py-3 rounded-full font-semibold hover:opacity-90"
            >
              Browse artists
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 px-6 bg-white rounded-3xl border border-[#EEF0F6] shadow-sm">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-900 mb-1">No matches</h3>
            <p className="text-slate-500 text-sm mb-4">
              Try another filter or clear your search.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
              className="text-[#021d5c] font-semibold text-sm hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                onOpen={(id) => navigate(`/orders/${id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
