import axios from 'axios';
import { API_BASE_URL } from './apiService';

/**
 * Is this Razorpay order already paid? Uses the public pay-page endpoint, which answers
 * 400 "Order already paid" for paid orders — so it works without a login (e.g. inside the
 * mobile app's WebView). Returns true / false, or null if the status couldn't be determined.
 */
export async function isOrderPaid(razorpayOrderId) {
  if (!razorpayOrderId) return null;
  try {
    const res = await axios.get(`${API_BASE_URL}/client/order/getOrderDetailsForPayment/${razorpayOrderId}`);
    if (res.data?.order?.paymentStatus === 'paid') return true;
    return res.data?.success ? false : null;
  } catch (err) {
    const msg = String(err.response?.data?.error || '').toLowerCase();
    if (msg.includes('already paid')) return true;
    if (msg.includes('cancelled')) return false;
    return null;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Polls until the order is paid (true) or attempts run out (false). */
export async function waitForPaid(razorpayOrderId, { attempts = 6, intervalMs = 1500 } = {}) {
  for (let i = 0; i < attempts; i += 1) {
    if ((await isOrderPaid(razorpayOrderId)) === true) return true;
    if (i < attempts - 1) await sleep(intervalMs);
  }
  return false;
}
