import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Loader2, Star, X, CheckCircle2, LifeBuoy, MessageSquareWarning } from 'lucide-react';
import { getMethod, postMethod, API_BASE_URL } from '../../utils/apiService';
import { createTicket } from '../../utils/supportApi';
import { formatDate } from '../../utils/format';

/* Actions on the order page that the web was missing compared with the app:
 * invoice download, review the artist, confirm completion, cancellation request
 * when the policy doesn't allow self-cancel, and reporting a problem. */

const cardCls = 'bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6';

export const artistIdOf = (order) => order?.artistId?._id || order?.artistId || null;

function Sheet({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Downloads the PDF invoice. A plain link can't be used: the endpoint needs the Bearer token. */
export function InvoiceButton({ order, token }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    try {
      setBusy(true);
      const res = await fetch(`${API_BASE_URL}/client/order/invoice/${order._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || body.message || 'Invoice is not available yet.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gigzi-invoice-${order.razorpayOrderId || order._id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition"
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
      Download invoice
    </button>
  );
}

function Stars({ value, onChange, size = 'w-8 h-8' }) {
  return (
    <div className="flex gap-1" role={onChange ? 'radiogroup' : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star className={`${size} ${n <= value ? 'fill-sun text-sun' : 'text-slate-300'}`} />;
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="p-0.5">
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </div>
  );
}

/** Confirm completion + rate the artist. Only for completed, paid orders. */
export function CompletionAndReview({ order, token, onChanged }) {
  const artistId = artistIdOf(order);
  const eligible = order?.status === 'completed' && order?.paymentStatus === 'paid';
  const [review, setReview] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  const loadReview = useCallback(async () => {
    try {
      const res = await getMethod(`/client/reviews/order/${order._id}/reviews`, token);
      const list = Array.isArray(res?.data) ? res.data : [];
      setReview(list.find((r) => r.reviewType === 'artist') || null);
    } catch {
      setReview(null);
    } finally {
      setLoaded(true);
    }
  }, [order._id, token]);

  useEffect(() => {
    if (eligible) loadReview();
  }, [eligible, loadReview]);

  if (!eligible) return null;

  const confirmComplete = async () => {
    try {
      setConfirming(true);
      const res = await postMethod('/client/order/markOrderComplete', { orderId: order._id, artistId }, token);
      if (res?.error || res?.success === false) throw new Error(res.error || res.message || 'Could not confirm');
      onChanged?.();
    } catch (e) {
      alert(e.message);
    } finally {
      setConfirming(false);
    }
  };

  const submit = async () => {
    if (!rating) return;
    try {
      setBusy(true);
      setError('');
      const res = await postMethod(
        '/client/reviews/review',
        { orderId: order._id, reviewType: 'artist', artistId, rating, comment: comment.trim() },
        token
      );
      if (res?.error || res?.success === false) throw new Error(res.error || res.message || 'Could not submit review');
      setOpen(false);
      await loadReview();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!order.mark_completed_by_user && (
        <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex gap-3 flex-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-emerald-900">Did everything go well?</p>
              <p className="text-sm text-emerald-700 mt-0.5">Confirm the event is done so the artist gets paid.</p>
            </div>
          </div>
          <button type="button" onClick={confirmComplete} disabled={confirming} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-3 font-semibold disabled:opacity-60">
            {confirming && <Loader2 className="w-4 h-4 animate-spin" />} Confirm completed
          </button>
        </div>
      )}

      {loaded && artistId && (
        <div className={cardCls}>
          <h2 className="text-sm font-bold text-slate-900 tracking-wide uppercase mb-4">Your review</h2>
          {review ? (
            <div>
              <Stars value={review.rating} size="w-5 h-5" />
              {review.comment && <p className="mt-2 text-slate-700 text-sm whitespace-pre-wrap">{review.comment}</p>}
              <p className="mt-2 text-xs text-slate-400">Posted {formatDate(review.createdAt)}</p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <p className="flex-1 text-sm text-slate-600">How was the artist? Your rating helps others book with confidence.</p>
              <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white px-5 py-3 font-semibold">
                <Star className="w-4 h-4" /> Rate artist
              </button>
            </div>
          )}
        </div>
      )}

      {open && (
        <Sheet title="Rate your artist" onClose={() => !busy && setOpen(false)}>
          <div className="flex justify-center my-4"><Stars value={rating} onChange={setRating} /></div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell others about your experience (optional)"
            rows={4}
            className="w-full px-4 py-3 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-700/30 text-sm"
          />
          {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
          <button type="button" onClick={submit} disabled={!rating || busy} className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 text-white py-3 font-semibold disabled:opacity-50">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Submit review
          </button>
        </Sheet>
      )}
    </>
  );
}

function SupportRequestSheet({ title, intro, placeholder, submitLabel, onClose, onSubmit }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    try {
      setBusy(true);
      setError('');
      await onSubmit(text.trim());
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title={title} onClose={() => !busy && onClose()}>
      <p className="text-sm text-slate-500 mb-4">{intro}</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full px-4 py-3 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand-700/30 text-sm"
      />
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      <div className="flex gap-3 mt-5">
        <button type="button" onClick={onClose} disabled={busy} className="flex-1 px-5 py-3 rounded-2xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50">Back</button>
        <button type="button" onClick={submit} disabled={!text || busy} className="flex-1 inline-flex items-center justify-center gap-2 bg-brand-600 text-white py-3 rounded-2xl font-semibold disabled:opacity-50">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {submitLabel}
        </button>
      </div>
    </Sheet>
  );
}

const shortId = (order) => String(order._id).slice(-8).toUpperCase();

/**
 * When self-cancellation isn't allowed, the user can still ask support to cancel
 * (the backend turns this into a high-priority cancellation dispute).
 */
export function RequestCancellationButton({ order, token, eligibility, eventDateText }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const submit = async (reason) => {
    const amount = order.amount ?? order.totalAmount;
    const ticket = await createTicket(token, {
      subject: `Cancellation request: Order ${shortId(order)}`,
      category: 'booking',
      priority: 'high',
      message: [
        `Reason: ${reason}`,
        eventDateText ? `Event date: ${eventDateText}` : null,
        amount != null ? `Amount paid: ₹${Number(amount).toLocaleString('en-IN')}` : null,
        eligibility?.message ? `Policy: ${eligibility.message}` : null,
      ].filter(Boolean).join('\n'),
      metadata: { orderId: order._id, type: 'cancellation_request', requestedBy: 'client' },
    });
    navigate(ticket?._id ? `/support/tickets/${ticket._id}` : '/support/tickets');
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 px-5 py-3.5 font-semibold transition">
        <LifeBuoy className="w-4 h-4" /> Request cancellation
      </button>
      {open && (
        <SupportRequestSheet
          title="Request cancellation"
          intro="This booking can't be cancelled automatically under the policy, but our team can review your case and contact the artist."
          placeholder="Why do you need to cancel?"
          submitLabel="Send request"
          onClose={() => setOpen(false)}
          onSubmit={submit}
        />
      )}
    </>
  );
}

/** Opens a high-priority support ticket linked to this order. */
export function ReportProblemButton({ order, token }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const submit = async (details) => {
    const ticket = await createTicket(token, {
      subject: `Problem with order ${shortId(order)}${order.status === 'cancelled' ? ' (cancelled)' : ''}`,
      category: 'booking',
      priority: 'high',
      message: details,
      metadata: { orderId: order._id },
    });
    navigate(ticket?._id ? `/support/tickets/${ticket._id}` : '/support/tickets');
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 font-semibold text-slate-700 hover:bg-slate-50 transition">
        <MessageSquareWarning className="w-4 h-4" /> Report a problem
      </button>
      {open && (
        <SupportRequestSheet
          title="Report a problem"
          intro="Tell us what went wrong with this booking. Our team will reply in your support tickets."
          placeholder="What happened?"
          submitLabel="Send to support"
          onClose={() => setOpen(false)}
          onSubmit={submit}
        />
      )}
    </>
  );
}
