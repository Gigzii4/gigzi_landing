import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod, postMethod } from '../utils/apiService';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Clock,
  User,
  X,
  AlertCircle,
  CheckCircle2,
  Phone,
  IndianRupee,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  InvoiceButton,
  CompletionAndReview,
  RequestCancellationButton,
  ReportProblemButton,
} from './order/OrderActions';

const DEFAULT_GIGZI_PHONE = '+917021910311';

const STATUS_STEPS = [
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'left_for_event', label: 'En Route' },
  { key: 'on_going', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (String(phone).startsWith('+')) return String(phone).replace(/\s/g, '');
  return `+${digits}`;
}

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

function formatCategory(category) {
  if (!category) return null;
  if (typeof category === 'object') return category.name || null;
  return String(category);
}

function formatStatus(status) {
  if (!status) return 'Pending';
  return String(status).replace(/_/g, ' ');
}

function statusBadgeClass(status) {
  switch (String(status || '').toLowerCase()) {
    case 'completed':
      return 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30';
    case 'cancelled':
      return 'bg-rose-500/20 text-rose-100 border-rose-400/30';
    case 'confirmed':
    case 'left_for_event':
    case 'on_going':
      return 'bg-sky-500/20 text-sky-100 border-sky-400/30';
    case 'pending':
      return 'bg-amber-500/20 text-amber-100 border-amber-400/30';
    default:
      return 'bg-white/15 text-white border-white/20';
  }
}

function slotLabel(slotNumber) {
  return 'Full day';
}

function DetailItem({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex gap-3">
      <div className="w-10 h-10 rounded-xl bg-brand-600/6 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-ink" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 mb-0.5">{label}</p>
        <p className="text-[15px] font-semibold text-slate-900 leading-snug break-words">{value}</p>
      </div>
    </div>
  );
}

export default function OrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuthStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');
  const [supportContact, setSupportContact] = useState(null);

  useEffect(() => {
    fetchOrderDetails();
    checkEligibility();
    fetchSupportContact();
  }, [id, token]);

  const fetchSupportContact = async () => {
    try {
      const response = await getMethod('/client/booking/contact-settings');
      const payload = response?.data ?? (response?.success === false ? null : response);
      setSupportContact(payload || null);
    } catch (error) {
      console.error('Error fetching contact settings:', error);
      setSupportContact(null);
    }
  };

  const fetchOrderDetails = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await getMethod(`/client/order/getOrderDetails/${id}`, token);
      if (response?.success && (response?.order || response?.data)) {
        setOrder(response.order || response.data);
      }
    } catch (error) {
      console.error('Error fetching order details:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkEligibility = async () => {
    if (!token) return;
    try {
      const response = await getMethod(`/client/order/cancel/${id}/eligibility`, token);
      if (response?.success && response?.data) {
        setEligibility(response.data);
      }
    } catch (error) {
      console.error('Error checking eligibility:', error);
    }
  };

  const handleCancel = async () => {
    if (!cancellationReason.trim()) {
      alert('Please provide a reason for cancellation');
      return;
    }

    try {
      setCancelling(true);
      const response = await postMethod(
        `/client/order/cancel/${id}`,
        { cancellationReason: cancellationReason.trim() },
        token
      );

      if (response?.success) {
        const refundNote = response.data?.refund?.refundAmount
          ? ` Refund: ₹${response.data.refund.refundAmount}`
          : '';
        alert(`Order cancelled successfully.${refundNote}`);
        setShowCancelModal(false);
        setCancellationReason('');
        fetchOrderDetails();
        navigate('/orders');
      } else {
        alert(response?.error || response?.message || 'Failed to cancel order');
      }
    } catch (error) {
      console.error('Error cancelling order:', error);
      alert(error?.response?.data?.error || error?.message || 'Failed to cancel order');
    } finally {
      setCancelling(false);
    }
  };

  const artistName = useMemo(() => {
    if (!order) return 'Artist';
    return (
      order.artistName ||
      order.artist?.name ||
      order.artistId?.artistProfile?.name ||
      order.artistId?.name ||
      'Artist'
    );
  }, [order]);

  const artistInitial = artistName.charAt(0).toUpperCase();
  const eventDate = order?.eventDate || order?.slotId?.Date;
  const addressText = formatAddress(order?.eventLocation || order?.address);
  const categoryName = formatCategory(order?.eventCategory);
  const amount = order?.amount ?? order?.totalAmount;
  const gigziPhone = normalizePhone(supportContact?.supportPhone) || DEFAULT_GIGZI_PHONE;
  const isActive = order?.status !== 'cancelled' && order?.status !== 'completed';
  const canCancel = eligibility?.allowed && isActive;
  // Policy blocks self-cancel: offer a cancellation request to support instead of a dead end.
  const canRequestCancel =
    isActive && order?.paymentStatus === 'paid' && eligibility && !eligibility.allowed;
  const isPaidAndDone = order?.status === 'completed' && order?.paymentStatus === 'paid';

  const statusIndex = useMemo(() => {
    if (!order?.status || order.status === 'cancelled') return -1;
    const idx = STATUS_STEPS.findIndex((s) => s.key === order.status);
    return idx === -1 ? 0 : idx;
  }, [order?.status]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-11 w-11 rounded-full border-2 border-brand-700/20 border-t-brand-700 animate-spin" />
          <p className="text-slate-500 mt-4 text-sm">Loading your booking…</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-200/80 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-slate-500" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Order not found</h3>
          <p className="text-slate-500 text-sm mb-6">
            This booking may have been removed or you don’t have access.
          </p>
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="bg-brand-600 text-white px-6 py-3 rounded-full font-semibold hover:opacity-90"
          >
            Back to Orders
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 20%, rgba(255,255,255,0.16), transparent 42%), radial-gradient(circle at 90% 10%, rgba(110,231,183,0.12), transparent 35%)',
          }}
        />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-10 sm:pb-12">
          <div className="flex items-center justify-between gap-3 mb-8">
            <Link
              to="/orders"
              className="inline-flex items-center text-white/80 hover:text-white text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Orders
            </Link>
            <a
              href={`tel:${gigziPhone}`}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white px-4 py-2 text-sm font-semibold shadow-lg shadow-emerald-900/20 transition"
            >
              <Phone className="w-4 h-4" />
              Call Gigzi
            </a>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-2xl font-bold shrink-0 backdrop-blur">
              {artistInitial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white/65 text-xs font-medium tracking-wide uppercase mb-1">
                Booking with
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight truncate">
                {artistName}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusBadgeClass(
                    order.status
                  )}`}
                >
                  {formatStatus(order.status)}
                </span>
                <span className="text-white/60 text-xs font-mono">
                  #{String(order._id).slice(-8).toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {amount != null && (
            <div className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur">
              <IndianRupee className="w-4 h-4 text-emerald-200" />
              <div>
                <p className="text-[11px] text-white/60 leading-none mb-1">Amount paid</p>
                <p className="text-xl font-bold leading-none">
                  ₹{Number(amount).toLocaleString('en-IN')}
                </p>
              </div>
              {order.paymentStatus && (
                <span
                  className={`ml-3 text-xs font-semibold capitalize ${
                    order.paymentStatus === 'paid' ? 'text-emerald-200' : 'text-amber-200'
                  }`}
                >
                  {order.paymentStatus}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-5 pb-14 space-y-4 relative z-10">
        {/* Status tracker */}
        {order.status !== 'cancelled' && (
          <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-5">
              <Sparkles className="w-4 h-4 text-ink" />
              <h2 className="text-sm font-bold text-slate-900 tracking-wide uppercase">
                Order progress
              </h2>
            </div>
            <div className="flex items-center justify-between gap-1">
              {STATUS_STEPS.map((step, index) => {
                const done = statusIndex > index;
                const active = statusIndex === index;
                return (
                  <div key={step.key} className="flex-1 flex flex-col items-center min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition ${
                        done
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : active
                            ? 'bg-brand-600 border-brand-700 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : index + 1}
                    </div>
                    <p
                      className={`mt-2 text-[10px] sm:text-xs text-center font-medium leading-tight ${
                        active || done ? 'text-slate-800' : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Event + payment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900 tracking-wide uppercase">
              Event details
            </h2>
            <DetailItem icon={User} label="Artist" value={artistName} />
            <DetailItem icon={Sparkles} label="Category" value={categoryName} />
            <DetailItem icon={Calendar} label="Date" value={formatDate(eventDate)} />
            <DetailItem
              icon={Clock}
              label="Time"
              value={
                order.eventTime ||
                slotLabel(order.slotId?.slotNumber) ||
                null
              }
            />
            {order.durationHours != null && order.durationHours !== '' && (
              <DetailItem
                icon={Clock}
                label="Duration"
                value={`${order.durationHours} ${Number(order.durationHours) === 1 ? 'hour' : 'hours'}`}
              />
            )}
            <DetailItem icon={MapPin} label="Address" value={addressText} />
          </div>

          <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900 tracking-wide uppercase">
              Payment
            </h2>
            <DetailItem
              icon={IndianRupee}
              label="Total amount"
              value={
                amount != null
                  ? `₹${Number(amount).toLocaleString('en-IN')}`
                  : null
              }
            />
            {order.tip > 0 && (
              <DetailItem
                icon={IndianRupee}
                label="Tip to artist"
                value={`₹${Number(order.tip).toLocaleString('en-IN')}`}
              />
            )}
            <DetailItem
              icon={CheckCircle2}
              label="Payment status"
              value={order.paymentStatus ? formatStatus(order.paymentStatus) : null}
            />
            {order.razorpayOrderId && (
              <DetailItem
                icon={Shield}
                label="Transaction"
                value={`…${String(order.razorpayOrderId).slice(-12)}`}
              />
            )}
            {order.createdAt && (
              <DetailItem
                icon={Calendar}
                label="Booked on"
                value={formatDate(order.createdAt)}
              />
            )}
          </div>
        </div>

        {/* Cancellation notice */}
        {order.status === 'cancelled' && (
          <div className="rounded-3xl border border-rose-100 bg-rose-50 p-5">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-rose-900">This order was cancelled</p>
                {order.cancellationReason && (
                  <p className="text-sm text-rose-700 mt-1">
                    Reason: {order.cancellationReason}
                  </p>
                )}
                {order.refundPercentage != null && (
                  <p className="text-sm text-rose-700 mt-1">
                    Refund: {order.refundPercentage}%
                    {order.refundStatus ? ` · ${formatStatus(order.refundStatus)}` : ''}
                  </p>
                )}
                {order.cancelledAt && (
                  <p className="text-xs text-rose-600 mt-1">
                    {new Date(order.cancelledAt).toLocaleString('en-IN')}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {eligibility &&
          order.status !== 'cancelled' &&
          order.status !== 'completed' && (
            <div
              className={`rounded-3xl border p-5 ${
                eligibility.allowed
                  ? 'border-sky-100 bg-sky-50'
                  : 'border-amber-100 bg-amber-50'
              }`}
            >
              <div className="flex gap-3">
                {eligibility.allowed ? (
                  <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p
                    className={`font-semibold ${
                      eligibility.allowed ? 'text-sky-900' : 'text-amber-900'
                    }`}
                  >
                    {eligibility.allowed
                      ? 'Cancellation available'
                      : 'Cancellation not available'}
                  </p>
                  <p
                    className={`text-sm mt-1 ${
                      eligibility.allowed ? 'text-sky-700' : 'text-amber-700'
                    }`}
                  >
                    {eligibility.message}
                    {eligibility.allowed && eligibility.refundPercentage != null
                      ? ` Refund: ${eligibility.refundPercentage}%.`
                      : ''}
                  </p>
                </div>
              </div>
            </div>
          )}

        <CompletionAndReview order={order} token={token} onChanged={fetchOrderDetails} />

        {/* Gigzi help */}
        <div className="rounded-3xl bg-hero text-white p-5 sm:p-6 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-start gap-3 flex-1">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <p className="font-bold text-lg">
                  {supportContact?.supportName || 'Gigzi Support'}
                </p>
                <p className="text-white/70 text-sm mt-1">
                  {supportContact?.supportNote ||
                    'Need help with this booking? Call Gigzi — artist numbers stay private.'}
                </p>
                <p className="text-white/50 text-xs mt-2 font-mono">{gigziPhone}</p>
              </div>
            </div>
            <a
              href={`tel:${gigziPhone}`}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white px-5 py-3 font-semibold shrink-0 transition"
            >
              <Phone className="w-4 h-4" />
              Call Gigzi
            </a>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {isPaidAndDone && <InvoiceButton order={order} token={token} />}
          {canRequestCancel && (
            <RequestCancellationButton
              order={order}
              token={token}
              eligibility={eligibility}
              eventDateText={formatDate(eventDate)}
            />
          )}
          {!isActive && <ReportProblemButton order={order} token={token} />}
          <Link
            to="/orders"
            className="flex-1 text-center rounded-2xl border border-slate-200 bg-white px-5 py-3.5 font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            All orders
          </Link>
          {canCancel && (
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white px-5 py-3.5 font-semibold transition"
            >
              <X className="w-4 h-4" />
              Cancel booking
            </button>
          )}
        </div>
      </div>

      {/* Cancel modal */}
      {showCancelModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-slate-900 mb-1">Cancel booking?</h2>
            <p className="text-sm text-slate-500 mb-4">
              This can’t be undone. Refunds follow Gigzi’s cancellation policy.
            </p>

            {eligibility && (
              <div className="bg-sky-50 border border-sky-100 rounded-2xl p-4 mb-4">
                <p className="text-sm text-sky-900">
                  <strong>Refund:</strong> {eligibility.refundPercentage || 0}% will be processed.
                </p>
                {eligibility.message && (
                  <p className="text-xs text-sky-700 mt-1">{eligibility.message}</p>
                )}
              </div>
            )}

            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Reason for cancellation
            </label>
            <textarea
              value={cancellationReason}
              onChange={(e) => setCancellationReason(e.target.value)}
              placeholder="Tell us why you’re cancelling…"
              className="w-full px-4 py-3 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-700/30 min-h-[110px] text-slate-900"
            />

            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => {
                  setShowCancelModal(false);
                  setCancellationReason('');
                }}
                className="flex-1 px-5 py-3 rounded-2xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
                disabled={cancelling}
              >
                Keep booking
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling || !cancellationReason.trim()}
                className="flex-1 bg-rose-600 text-white py-3 rounded-2xl font-semibold hover:bg-rose-500 disabled:opacity-50"
              >
                {cancelling ? 'Cancelling…' : 'Confirm cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
