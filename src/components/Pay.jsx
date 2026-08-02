import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

function toRazorpayContact(value) {
  const digits = digitsOnly(value);
  if (digits.length >= 10) {
    const ten = digits.slice(-10);
    return `+91${ten}`;
  }
  return undefined;
}

function Pay() {
  const search = new URLSearchParams(window.location.search);
  const id = search.get('orderId');
  const urlContact = search.get('contact') || search.get('mobile') || '';
  const urlName = search.get('name') || '';
  const urlEmail = search.get('email') || '';
  const token = useAuthStore((s) => s.token);
  const authUser = useAuthStore((s) => s.user);
  const [message, setMessage] = useState('Loading payment…');

  const api =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    'https://gigzi-gigzi.vercel.app';

  const razorpayKeyEnv =
    import.meta.env.VITE_RAZORPAY_KEY_ID ||
    import.meta.env.VITE_RAZORPAY_KEY_ID_LIVE ||
    import.meta.env.VITE_RAZORPAY_KEY_LIVE ||
    import.meta.env.VITE_RAZORPAY_KEY_ID_TEST ||
    import.meta.env.VITE_RAZORPAY_KEY_TEST ||
    import.meta.env.VITE_RAZORPAY_KEY;

  const send = (data) => {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  };

  useEffect(() => {
    if (!id) {
      setMessage('Missing order ID');
      return;
    }

    let cancelled = false;

    async function startPayment() {
      try {
        let keyFromServer = null;
        try {
          const keyRes = await axios.get(`${api}/client/order/public/razorpayKey`);
          if (keyRes?.data?.success && keyRes.data.keyId) {
            keyFromServer = keyRes.data.keyId;
          }
        } catch {
          // fallback to env
        }

        const finalKey = keyFromServer || razorpayKeyEnv;
        if (!finalKey) {
          throw new Error(
            'Razorpay key missing. Configure backend public key or VITE_RAZORPAY_KEY_ID.'
          );
        }

        const res = await axios.get(`${api}/client/order/getOrderDetailsForPayment/${id}`);
        if (!res.data?.success || !res.data?.order) {
          send({ type: 'payment-status', status: 'failed', error: 'Invalid Order' });
          throw new Error(res.data?.error || 'Invalid order');
        }

        const order = res.data.order;
        if (!order?.razorpayOrderId) {
          throw new Error('Invalid Razorpay order ID');
        }

        if (cancelled) return;
        setMessage('Opening Razorpay…');

        const fromOrder = order.customer || {};
        const contact =
          toRazorpayContact(fromOrder.contact) ||
          toRazorpayContact(urlContact) ||
          toRazorpayContact(authUser?.mobile) ||
          toRazorpayContact(authUser?.phone);
        const name = fromOrder.name || urlName || authUser?.name || undefined;
        const email = fromOrder.email || urlEmail || authUser?.email || undefined;

        const options = {
          key: finalKey,
          amount: Math.round(Number(order.amount) * 100),
          currency: 'INR',
          name: 'Gigzi',
          description: 'Artist Booking',
          order_id: order.razorpayOrderId,
          prefill: {
            ...(name ? { name } : {}),
            ...(email ? { email } : {}),
            ...(contact ? { contact } : {}),
          },
          readonly: {
            // Keep prefilled contact locked so user isn't asked to re-type
            ...(contact ? { contact: true } : {}),
          },
          handler: async function (response) {
            try {
              setMessage('Verifying payment…');
              send({ type: 'payment-status', status: 'success', data: response });

              // Mobile WebView: native side may verify; still try web verify when token exists
              if (token) {
                await axios.post(
                  `${api}/client/order/verifyPayment`,
                  {
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_signature: response.razorpay_signature,
                  },
                  { headers: { Authorization: `Bearer ${token}` } }
                );
              }

              const q = new URLSearchParams({
                payment_id: response.razorpay_payment_id || '',
                order_id: response.razorpay_order_id || '',
                signature: response.razorpay_signature || '',
              });
              window.location.href = `/success?${q.toString()}`;
            } catch (err) {
              console.error('Verify error:', err);
              const msg =
                err.response?.data?.error || err.message || 'Payment verification failed';
              send({ type: 'payment-status', status: 'failed', error: msg });
              window.location.href = `/failed?reason=${encodeURIComponent(msg)}`;
            }
          },
          modal: {
            ondismiss: function () {
              send({ type: 'payment-status', status: 'failed', error: 'Payment cancelled' });
              setMessage('Payment cancelled');
              window.location.href = `/failed?reason=${encodeURIComponent('Payment cancelled')}`;
            },
          },
          theme: { color: '#4D55CC' },
        };

        if (!window.Razorpay) {
          throw new Error('Razorpay script not loaded. Refresh and try again.');
        }

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (response) {
          const err = response?.error?.description || 'Payment failed';
          send({ type: 'payment-status', status: 'failed', error: response.error });
          window.location.href = `/failed?reason=${encodeURIComponent(err)}`;
        });
        rzp.open();
      } catch (err) {
        console.error('Payment initialization error:', err);
        const errorMessage =
          err.response?.data?.error || err.message || 'Failed to initialize payment';
        send({ type: 'payment-status', status: 'failed', error: errorMessage });
        if (!cancelled) setMessage(errorMessage);
      }
    }

    startPayment();
    return () => {
      cancelled = true;
    };
  }, [id, api, razorpayKeyEnv, token, authUser, urlContact, urlName, urlEmail]);

  return (
    <div className="flex flex-col justify-center items-center h-screen bg-[#F4F6FB] px-4">
      <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-8 max-w-md w-full text-center">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-[#021d5c] mb-4" />
        <p className="text-gray-800 font-semibold">{message}</p>
        <p className="text-gray-400 text-xs mt-3">Do not close this window</p>
      </div>
    </div>
  );
}

export default Pay;
