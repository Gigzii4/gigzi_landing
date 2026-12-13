import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { waitForPaid } from '../utils/paymentStatus';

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

  // The mobile app's WebView listens for these messages — keep their shape unchanged.
  const send = (data) => {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  };

  const goFailed = (reason) => {
    const q = new URLSearchParams({ reason });
    if (id) q.set('orderId', id);
    window.location.href = `/failed?${q.toString()}`;
  };

  const goSuccess = (params) => {
    window.location.href = `/success?${new URLSearchParams(params).toString()}`;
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

              goSuccess({
                payment_id: response.razorpay_payment_id || '',
                order_id: response.razorpay_order_id || '',
                signature: response.razorpay_signature || '',
                ...(token ? { verified: '1' } : {}),
              });
            } catch (err) {
              console.error('Verify error:', err);
              // Money may have been captured even though this call failed — check before saying "failed".
              setMessage('Confirming your payment…');
              if (await waitForPaid(response.razorpay_order_id || id)) {
                goSuccess({ order_id: response.razorpay_order_id || id, verified: '1' });
                return;
              }
              const msg =
                err.response?.data?.error || err.message || 'Payment verification failed';
              send({ type: 'payment-status', status: 'failed', error: msg });
              goFailed(msg);
            }
          },
          modal: {
            ondismiss: async function () {
              // A UPI app payment can complete while the modal is dismissed — check once more.
              setMessage('Checking payment status…');
              if (await waitForPaid(id, { attempts: 2, intervalMs: 1500 })) {
                send({ type: 'payment-status', status: 'success' });
                goSuccess({ order_id: id, verified: '1' });
                return;
              }
              send({ type: 'payment-status', status: 'failed', error: 'Payment cancelled' });
              setMessage('Payment cancelled');
              goFailed('Payment cancelled');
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
          goFailed(err);
        });
        rzp.open();
      } catch (err) {
        console.error('Payment initialization error:', err);
        const errorMessage =
          err.response?.data?.error || err.message || 'Failed to initialize payment';
        // Re-opening the pay link of an order that's already paid (e.g. "Try again" after a
        // payment that actually went through) should show the confirmation, not an error.
        if (/already paid/i.test(errorMessage)) {
          send({ type: 'payment-status', status: 'success' });
          goSuccess({ order_id: id, verified: '1' });
          return;
        }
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
    <div className="flex flex-col justify-center items-center h-screen bg-surface px-4">
      <div className="bg-white rounded-3xl border border-line shadow-sm p-8 max-w-md w-full text-center">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-brand-700 mb-4" />
        <p className="text-gray-800 font-semibold">{message}</p>
        <p className="text-gray-400 text-xs mt-3">Do not close this window</p>
      </div>
    </div>
  );
}

export default Pay;
