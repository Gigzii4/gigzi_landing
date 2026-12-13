import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, RefreshCw, Loader2, LifeBuoy } from 'lucide-react';
import { isOrderPaid } from '../utils/paymentStatus';

export default function PaymentFailed() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const reason = params.get('reason') || 'Payment was cancelled or failed.';
  const orderId = params.get('orderId'); // Razorpay order id, used to retry the same booking
  const [checking, setChecking] = useState(Boolean(orderId));
  const [retryable, setRetryable] = useState(false);

  // If the money actually went through, don't show a failure (and never invite a second payment).
  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    isOrderPaid(orderId).then((paid) => {
      if (cancelled) return;
      if (paid === true) {
        navigate(`/success?${new URLSearchParams({ order_id: orderId, verified: '1' })}`, { replace: true });
        return;
      }
      setRetryable(paid === false);
      setChecking(false);
    });
    return () => {
      cancelled = true;
    };
  }, [orderId, navigate]);

  if (checking) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-line shadow-sm p-8 max-w-md w-full text-center">
          <Loader2 className="w-10 h-10 text-ink animate-spin mx-auto mb-4" />
          <p className="text-gray-800 font-semibold">Checking your payment…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="bg-white rounded-3xl border border-line shadow-sm p-8 max-w-md w-full text-center">
        <AlertCircle className="w-14 h-14 text-rose-500 mx-auto mb-4" />
        <h1 className="text-xl font-bold text-ink mb-2">Payment not completed</h1>
        <p className="text-gray-500 text-sm mb-2">{reason}</p>
        <p className="text-gray-400 text-xs mb-6">
          No money was taken for this attempt. If your bank shows a deduction, it is usually reversed automatically within 5–7 days.
        </p>
        <div className="flex flex-col gap-2">
          {retryable && (
            <a
              href={`/pay?${new URLSearchParams({ orderId })}`}
              className="inline-flex items-center justify-center gap-2 bg-brand-600 text-white py-3 rounded-full font-semibold text-sm"
            >
              <RefreshCw className="w-4 h-4" /> Try again
            </a>
          )}
          <Link
            to="/orders"
            className={`py-3 rounded-full font-semibold text-sm ${retryable ? 'border border-slate-200 text-slate-700' : 'bg-brand-600 text-white'}`}
          >
            My orders
          </Link>
          <Link to="/support#new-ticket" className="inline-flex items-center justify-center gap-1.5 text-brand-600 text-sm font-semibold py-2">
            <LifeBuoy className="w-4 h-4" /> Get help
          </Link>
        </div>
      </div>
    </div>
  );
}
