import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

export default function PaymentFailed() {
  const [params] = useSearchParams();
  const reason = params.get('reason') || 'Payment was cancelled or failed.';

  return (
    <div className="min-h-screen bg-[#F4F6FB] flex items-center justify-center px-4">
      <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-8 max-w-md w-full text-center">
        <AlertCircle className="w-14 h-14 text-rose-500 mx-auto mb-4" />
        <h1 className="text-xl font-bold text-gray-900 mb-2">Payment failed</h1>
        <p className="text-gray-500 text-sm mb-6">{reason}</p>
        <div className="flex flex-col gap-2">
          <Link
            to="/orders"
            className="bg-[#021d5c] text-white py-3 rounded-full font-semibold text-sm"
          >
            Back to orders
          </Link>
          <Link to="/home" className="text-[#4D55CC] text-sm font-semibold py-2">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
