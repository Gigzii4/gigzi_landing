import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getMethod } from '../utils/apiService';
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
} from 'lucide-react';

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function statusStyle(status) {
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
      return 'bg-gray-50 text-gray-700 border-gray-100';
  }
}

function statusLabel(status) {
  if (!status) return 'Unknown';
  return String(status).replace(/_/g, ' ');
}

export default function TrackOrder() {
  const { id, token: tokenParam } = useParams();
  const [searchParams] = useSearchParams();
  const token = tokenParam || searchParams.get('t') || searchParams.get('token') || '';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!id || !token) {
        setError('This tracking link is incomplete. Open the full link from your WhatsApp message.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        // Prefer path token API; also works with ?t=
        const res = await getMethod(`/client/order/public/track/${id}/${token}`);
        if (cancelled) return;
        if (res?.success && res?.data) {
          setOrder(res.data);
        } else {
          setError(res?.error || 'Unable to load this booking');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Unable to load this booking');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id, token]);

  return (
    <div className="min-h-screen bg-[#F4F6FB]">
      <header className="bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] text-white">
        <div className="max-w-lg mx-auto px-4 pt-8 pb-16">
          <Link to="/" className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm mb-6">
            <span className="font-bold tracking-wide uppercase text-white">Gigzi</span>
          </Link>
          <p className="text-white/70 text-sm mb-1">Booking details</p>
          <h1 className="text-2xl font-bold">Your event booking</h1>
          <p className="text-white/75 text-sm mt-2">
            No login needed — this secure link is only for your booking.
          </p>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 -mt-10 pb-16 relative z-10">
        {loading ? (
          <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-lg p-10 text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-[#021d5c]" />
            <p className="text-gray-500 text-sm mt-4">Loading booking…</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-lg p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-rose-50 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-7 h-7 text-rose-500" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">Can&apos;t open booking</h2>
            <p className="text-gray-500 text-sm mb-6">{error}</p>
            <Link
              to="/login"
              className="inline-flex bg-[#021d5c] text-white px-5 py-2.5 rounded-full text-sm font-semibold"
            >
              Login to Gigzi
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-lg p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Status</p>
                  <span
                    className={`inline-flex mt-1.5 px-3 py-1 rounded-full text-xs font-bold border capitalize ${statusStyle(
                      order.status
                    )}`}
                  >
                    {statusLabel(order.status)}
                  </span>
                </div>
                {order.paymentStatus === 'paid' ? (
                  <span className="inline-flex items-center text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Paid
                  </span>
                ) : (
                  <span className="inline-flex items-center text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                    Unpaid
                  </span>
                )}
              </div>

              {order.category?.name ? (
                <div className="flex items-center gap-2 text-sm text-[#021d5c] font-semibold mb-4">
                  <Sparkles className="w-4 h-4" />
                  {order.category.name}
                </div>
              ) : null}

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F7F8FC] border border-[#EEF0F6]">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#021d5c] shrink-0">
                  {order.artist?.photo && !photoFailed ? (
                    <img
                      src={order.artist.photo}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={() => setPhotoFailed(true)}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white font-bold text-lg">
                      {(order.artist?.name || 'A').charAt(0)}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-gray-400 font-medium">Artist</p>
                  <p className="font-bold text-gray-900 truncate">{order.artist?.name || '—'}</p>
                  {order.artist?.city ? (
                    <p className="text-xs text-gray-500 mt-0.5">{order.artist.city}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-5 space-y-4">
              <h2 className="text-sm font-bold text-[#021d5c] uppercase tracking-wide">
                Event details
              </h2>

              <DetailRow
                icon={User}
                label="Booked for"
                value={order.client?.name || '—'}
              />
              <DetailRow
                icon={Calendar}
                label="Date"
                value={formatDate(order.slot?.date)}
              />
              <DetailRow
                icon={Clock}
                label="Time"
                value={
                  order.eventTime ||
                  order.slot?.label ||
                  '—'
                }
              />
              <DetailRow
                icon={Clock}
                label="Duration"
                value={
                  order.durationHours
                    ? `${order.durationHours} hour${order.durationHours === 1 ? '' : 's'}`
                    : '—'
                }
              />
              <DetailRow
                icon={MapPin}
                label="Address"
                value={order.address || '—'}
              />
              <DetailRow
                icon={IndianRupee}
                label="Amount"
                value={order.amount != null ? `₹${order.amount}` : '—'}
              />
            </div>

            <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-5 text-center">
              <p className="text-gray-500 text-xs mb-3">
                Order ID · {String(order.orderId).slice(-8).toUpperCase()}
              </p>
              <Link
                to="/login"
                className="inline-flex w-full justify-center bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3 rounded-full text-sm font-semibold"
              >
                Open Gigzi app / login
              </Link>
              <p className="text-gray-400 text-[11px] mt-3">
                Login to manage cancellation, chat support, and invoices.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function DetailRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-xl bg-[#F3F5FB] flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-[#021d5c]" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide">{label}</p>
        <p className="text-sm text-gray-900 font-medium mt-0.5 break-words">{value}</p>
      </div>
    </div>
  );
}
