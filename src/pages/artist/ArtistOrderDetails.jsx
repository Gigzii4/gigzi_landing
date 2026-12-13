import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  IndianRupee,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Tag,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { PageHeader, PageBody, Spinner, ErrorState, EmptyState, card, primaryBtn, secondaryBtn } from '../../components/ui/PageShell';
import { Badge, PhotoOrInitials } from '../../components/ui/kit';
import { getEventCategories } from '../../utils/artistOnboarding';
import { formatDate, formatPrice } from '../../utils/format';
import {
  ORDER_FLOW,
  STATUS_LABEL,
  artistEarningOf,
  cancelOrder,
  eventDateOf,
  getCancelEligibility,
  getMyOrder,
  getSupportContact,
  nextStepOf,
  updateOrderStatus,
} from '../../utils/artistApi';

const addressText = (a) => {
  if (!a) return '';
  if (typeof a === 'string') return a.trim();
  return [a.houseNo || a.house, a.street || a.line1, a.landmark, a.area, a.city, a.state, a.pincode || a.zip]
    .filter(Boolean)
    .join(', ');
};

const STATUS_TONE = { completed: 'mint', cancelled: 'accent', canceled: 'accent', pending: 'sun' };

export default function ArtistOrderDetails() {
  const { id } = useParams();
  const { token } = useAuthStore();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [categories, setCategories] = useState([]);
  const [support, setSupport] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrder(await getMyOrder(token, id));
    } catch (e) {
      setError(e?.message || 'Could not load this booking');
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    load();
    getEventCategories().then(setCategories).catch(() => {});
    getSupportContact().then(setSupport);
  }, [load]);

  const categoryName = useMemo(() => {
    const c = order?.eventCategory;
    if (!c) return null;
    if (typeof c === 'object') return c.name || null;
    return categories.find((x) => String(x._id) === String(c))?.name || null;
  }, [order, categories]);

  if (loading) return <Spinner label="Loading booking…" />;
  if (error) return <PageBody><div className="pt-8"><ErrorState message={error} onRetry={load} /></div></PageBody>;
  if (!order) {
    return (
      <>
        <PageHeader title="Booking not found" backTo="/artist/dashboard" />
        <PageBody>
          <EmptyState
            icon={CalendarDays}
            title="We couldn't find this booking"
            text="It may belong to another account, or it was removed."
            action={<Link to="/artist/dashboard" className={primaryBtn}>Back to bookings</Link>}
          />
        </PageBody>
      </>
    );
  }

  const status = String(order.status || 'pending').toLowerCase();
  const cancelled = status === 'cancelled' || status === 'canceled';
  const paid = String(order.paymentStatus || '').toLowerCase() === 'paid';
  const step = nextStepOf(order);
  const stepIndex = ORDER_FLOW.indexOf(status);
  const clientName = String(order.userId?.name || order.clientName || 'Client');
  const address = addressText(order.address || order.eventLocation);
  const showAddress = paid && !cancelled && stepIndex >= 1 && !!address;
  const earning = artistEarningOf(order);
  const tip = Number(order.tip || 0);
  const canCancel = paid && !cancelled && status !== 'completed';

  const advance = async () => {
    if (!step || step.blocked) return;
    if (step.status === 'completed' && !window.confirm('Mark this event as completed?')) return;
    setBusy(true);
    setActionError('');
    try {
      const updated = await updateOrderStatus(token, order._id, step.status);
      setOrder((o) => ({ ...o, status: updated?.status || step.status }));
    } catch (e) {
      setActionError(e?.message || 'Could not update the booking.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader
        title={categoryName ? `${categoryName} booking` : 'Booking'}
        subtitle={`#${String(order._id).slice(-8).toUpperCase()} · ${formatDate(eventDateOf(order)) || 'Date to be confirmed'}`}
        backTo="/artist/dashboard"
        right={<Badge tone={STATUS_TONE[status] || 'brand'} className="text-xs">{STATUS_LABEL[status] || status}</Badge>}
      />
      <PageBody>
        <div className="space-y-4">
          {/* Progress */}
          {!cancelled ? (
            <div className={`${card} p-5`}>
              <ol className="flex items-center">
                {ORDER_FLOW.map((s, i) => {
                  const done = stepIndex >= i;
                  return (
                    <li key={s} className="flex-1 flex flex-col items-center text-center relative">
                      {i > 0 && (
                        <span className={`absolute top-3.5 right-1/2 w-full h-0.5 ${stepIndex >= i ? 'bg-brand-600' : 'bg-line'}`} aria-hidden />
                      )}
                      <span className={`relative w-7 h-7 rounded-full grid place-items-center text-xs font-bold ${done ? 'bg-brand-600 text-white' : 'bg-white border-2 border-line text-ink-soft'}`}>
                        {done ? <Check className="w-4 h-4" /> : i + 1}
                      </span>
                      <span className={`mt-1.5 text-[10px] sm:text-xs leading-tight ${i === stepIndex ? 'font-bold text-ink' : 'text-ink-soft'}`}>
                        {STATUS_LABEL[s]}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="rounded-3xl border border-accent/25 bg-accent-50 p-5">
              <p className="font-bold text-accent-600 flex items-center gap-2"><XCircle className="w-5 h-5" />This booking was cancelled</p>
              {order.cancellationReason && <p className="text-sm text-ink mt-2">Reason: {order.cancellationReason}</p>}
              {order.cancelledBy === 'artist' && order.penaltyApplied && (
                <p className="text-sm text-ink-soft mt-1">A late-cancellation penalty applies to your account.</p>
              )}
            </div>
          )}

          {/* Next step */}
          {step && (
            <div className="rounded-3xl bg-hero text-white p-5 sm:p-6">
              <p className="text-xs uppercase tracking-[0.14em] font-bold text-white/60">Next step</p>
              {step.blocked ? (
                <p className="mt-2 flex items-start gap-2 text-white/85"><Clock className="w-5 h-5 shrink-0 mt-0.5" />{step.blocked}</p>
              ) : (
                <>
                  <p className="mt-1 text-white/75 text-sm">{step.hint}</p>
                  <button
                    type="button"
                    onClick={advance}
                    disabled={busy}
                    className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold shadow-glow hover:bg-accent-600 disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
                    {step.label}
                  </button>
                </>
              )}
              {actionError && <p className="mt-3 text-sm bg-white/10 rounded-xl px-3 py-2">{actionError}</p>}
            </div>
          )}

          {/* Event + earnings */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className={`${card} p-5 space-y-3`}>
              <h2 className="font-extrabold text-ink">Event</h2>
              <Row icon={CalendarDays} label="Date" value={formatDate(eventDateOf(order)) || 'To be confirmed'} />
              <Row icon={Clock} label="Time" value={[order.eventTime || 'Full day', order.durationHours ? `${order.durationHours} h` : null].filter(Boolean).join(' · ')} />
              {categoryName && <Row icon={Tag} label="Category" value={categoryName} />}
            </div>
            <div className={`${card} p-5 space-y-3`}>
              <h2 className="font-extrabold text-ink">Your earnings</h2>
              <p className="text-3xl font-extrabold text-ink tabular-nums">{formatPrice(earning)}</p>
              {tip > 0 && <p className="text-sm text-emerald-700 font-semibold">Includes {formatPrice(tip)} tip. 100% goes to you</p>}
              <Row icon={IndianRupee} label="Payment" value={paid ? 'Paid by client' : 'Not paid yet'} />
            </div>
          </div>

          {/* Client */}
          <div className={`${card} p-5`}>
            <h2 className="font-extrabold text-ink mb-3">Client & venue</h2>
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl overflow-hidden shrink-0">
                <PhotoOrInitials name={clientName} className="w-full h-full" textClass="text-sm" />
              </span>
              <p className="font-bold text-ink capitalize">{clientName.toLowerCase()}</p>
            </div>
            {showAddress ? (
              <div className="mt-4 rounded-2xl bg-surface p-4">
                <p className="flex items-start gap-2 text-sm text-ink"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-brand-600" />{address}</p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600"
                >
                  Open in Google Maps <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ) : (
              <p className="mt-4 flex items-start gap-2 text-sm text-ink-soft">
                <Lock className="w-4 h-4 mt-0.5 shrink-0" />
                {cancelled ? 'The venue is hidden for cancelled bookings.' : (paid ? 'The venue address appears here once you accept.' : 'The venue address appears here once the client has paid.')}
              </p>
            )}
          </div>

          {/* Help */}
          {support && (
            <div className={`${card} p-5`}>
              <h2 className="font-extrabold text-ink">Need help with this booking?</h2>
              <p className="text-sm text-ink-soft mt-1">{support.note || 'Gigzi support can reach the client and sort things out for you.'}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={`tel:${support.phone}`} className={secondaryBtn}><Phone className="w-4 h-4" />Call {support.name}</a>
                <a href={`mailto:${support.email}?subject=${encodeURIComponent(`Booking ${String(order._id).slice(-8).toUpperCase()}`)}`} className={secondaryBtn}>
                  <Mail className="w-4 h-4" />Email
                </a>
              </div>
            </div>
          )}

          {canCancel && (
            <button type="button" onClick={() => setCancelOpen(true)} className="w-full text-center text-sm font-bold text-accent-600 py-3 hover:underline">
              Can't make it? Cancel this booking
            </button>
          )}
        </div>
      </PageBody>

      {cancelOpen && (
        <CancelSheet
          token={token}
          order={order}
          onClose={() => setCancelOpen(false)}
          onCancelled={(o) => {
            setOrder((prev) => ({ ...prev, ...(o || {}), status: 'cancelled' }));
            setCancelOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Row({ icon, label, value }) {
  const Icon = icon;
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="inline-flex items-center gap-2 text-ink-soft"><Icon className="w-4 h-4" />{label}</span>
      <span className="font-semibold text-ink text-right">{value}</span>
    </div>
  );
}

function CancelSheet({ token, order, onClose, onCancelled }) {
  const [info, setInfo] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    getCancelEligibility(token, order._id)
      .then(setInfo)
      .catch((e) => setInfo({ allowed: false, message: e?.message || 'Could not check cancellation rules.' }));
  }, [token, order._id]);

  const submit = async () => {
    if (reason.trim().length < 5) return setErr('Please tell the client why (at least a few words).');
    setBusy(true);
    setErr('');
    try {
      const res = await cancelOrder(token, order._id, reason.trim());
      onCancelled(res.order);
    } catch (e) {
      setErr(e?.message || 'Could not cancel.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="bg-white w-full sm:max-w-md rounded-t-4xl sm:rounded-4xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <h2 className="text-xl font-extrabold text-ink">Cancel this booking?</h2>
        {!info ? (
          <div className="py-8 grid place-items-center"><Loader2 className="w-6 h-6 animate-spin text-brand-600" /></div>
        ) : info.allowed ? (
          <>
            <p className="text-sm text-ink-soft mt-2">
              The client gets a {info.refundPercentage ?? 100}% refund.
              {info.penaltyApplied ? ' Because it is less than 48 hours to the event, a penalty applies to your account.' : ''}
            </p>
            {info.penaltyApplied && (
              <p className="mt-3 flex items-start gap-2 text-sm rounded-2xl bg-sun-50 text-[#7a4d00] p-3">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />Late cancellations hurt your ranking. Please contact support first if you can.
              </p>
            )}
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (shared with the client)"
              className="mt-4 w-full rounded-2xl border-2 border-line p-3.5 text-sm focus:border-brand-500 focus:outline-none resize-none"
            />
          </>
        ) : (
          <p className="mt-3 flex items-start gap-2 text-sm rounded-2xl bg-surface p-3 text-ink">
            <Lock className="w-4 h-4 mt-0.5 shrink-0" />{info.message || 'This booking can no longer be cancelled. Contact support for help.'}
          </p>
        )}
        {err && <p className="mt-3 text-sm text-accent-600">{err}</p>}
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className={`${secondaryBtn} flex-1`}>Keep booking</button>
          {info?.allowed && (
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-accent text-white font-bold px-5 py-2.5 hover:bg-accent-600 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}Cancel booking
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
