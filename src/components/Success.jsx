import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function Success() {
  const [params] = useSearchParams();
  const token = useAuthStore((s) => s.token);
  const [status, setStatus] = useState('Validating payment…');
  const [ok, setOk] = useState(null);
  const serverURL = import.meta.env.VITE_API_URL || 'https://gigzi-gigzi.vercel.app';

  useEffect(() => {
    const verifyPayment = async () => {
      const payment_id = params.get('payment_id');
      const order_id = params.get('order_id');
      const signature = params.get('signature');

      // Mobile WebView often already verified; still confirm when we have params + token
      if (!payment_id || !order_id || !signature) {
        // If opened from RN after native verify, treat as success UI
        if (window.ReactNativeWebView) {
          setOk(true);
          setStatus('Payment successful!');
          return;
        }
        setOk(false);
        setStatus('Missing payment details. If money was deducted, contact support with your order ID.');
        return;
      }

      if (!token) {
        // Params present but no web session — still notify RN; show success with login CTA
        window.ReactNativeWebView?.postMessage(
          JSON.stringify({ type: 'payment-status', status: 'success' })
        );
        setOk(true);
        setStatus('Payment received. Log in on web to view orders.');
        return;
      }

      try {
        await axios.post(
          `${serverURL}/client/order/verifyPayment`,
          {
            razorpay_payment_id: payment_id,
            razorpay_order_id: order_id,
            razorpay_signature: signature,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        setOk(true);
        setStatus('Payment successful! Your booking is confirmed.');
        window.ReactNativeWebView?.postMessage(
          JSON.stringify({ type: 'payment-status', status: 'success' })
        );
      } catch (err) {
        console.error('Verification Error:', err);
        const msg =
          err.response?.data?.error || err.message || 'Payment verification failed';

        // Money may already be captured even if this verify call failed (e.g. a
        // previous verify already marked the order paid). Re-check order status
        // before showing a failure to the user.
        try {
          const orderRes = await axios.get(
            `${serverURL}/client/order/getOrderDetails/${order_id}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const order = orderRes.data?.order || orderRes.data?.data;
          if (order?.paymentStatus === 'paid') {
            setOk(true);
            setStatus('Payment successful! Your booking is confirmed.');
            window.ReactNativeWebView?.postMessage(
              JSON.stringify({ type: 'payment-status', status: 'success' })
            );
            return;
          }
        } catch (checkErr) {
          console.error('Order status check error:', checkErr);
        }

        setOk(false);
        setStatus(msg);
        window.ReactNativeWebView?.postMessage(
          JSON.stringify({ type: 'payment-status', status: 'failed', error: msg })
        );
      }
    };

    verifyPayment();
  }, [params, serverURL, token]);

  return (
    <div className="min-h-screen bg-[#F4F6FB] flex items-center justify-center px-4">
      <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-8 max-w-md w-full text-center">
        {ok == null ? (
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-[#021d5c] mb-4" />
        ) : ok ? (
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
        ) : (
          <AlertCircle className="w-14 h-14 text-rose-500 mx-auto mb-4" />
        )}
        <h1 className="text-xl font-bold text-gray-900 mb-2">{status}</h1>
        <div className="flex flex-col gap-2 mt-6">
          {token ? (
            <Link
              to="/orders"
              className="bg-[#021d5c] text-white py-3 rounded-full font-semibold text-sm"
            >
              View my orders
            </Link>
          ) : (
            <Link
              to="/login"
              className="bg-[#021d5c] text-white py-3 rounded-full font-semibold text-sm"
            >
              Login
            </Link>
          )}
          <Link to="/home" className="text-[#4D55CC] text-sm font-semibold py-2">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
