import { getMethod, postMethod } from './apiService';

/*
 * Booking price quote, mirroring what the server charges in POST /client/order/initiate:
 *   1. calculateFinalPrice  (surge, artist/city discounts, coupon)  → we get it from /client/pricing/preview
 *   2. calculateFeeBreakdown(adjustedFee, tip)                       → replicated by computeFees() below
 * Keep computeFees in sync with Gigzii_Backend/controllers/Admin/FeeController.js#calculateFeeBreakdown.
 *
 * Note: several pricing endpoints return their payload under `message` (swapped successResponse
 * arguments in the backend), so `payloadOf` checks both places.
 */
function payloadOf(body) {
  if (!body || typeof body !== 'object') return {};
  if (body.message && typeof body.message === 'object') return body.message;
  if (body.data && typeof body.data === 'object') return body.data;
  return {};
}

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export async function fetchFeeSettings() {
  try {
    const body = await getMethod('/admin/fees/getFeeSettings');
    return body?.data || null;
  } catch {
    return null;
  }
}

/** Server-side surge/discount/coupon pricing for the artist fee. */
export async function fetchPricingPreview(token, { slotId, artistFee, categoryId, couponCode }) {
  // No `city` on purpose: initiate always uses the user's profile city, so the preview must too.
  const body = await postMethod(
    '/client/pricing/preview',
    { slotId, artistFee, eventCategory: categoryId, couponCode: couponCode || null },
    token
  );
  if (body?.error || body?.success === false) {
    throw new Error(typeof body.error === 'string' ? body.error : body?.message || 'Could not calculate price');
  }
  return payloadOf(body).pricing || null;
}

/** Checks a coupon with the full rules (expiry, usage, city/artist/category). Returns { valid, message }. */
export async function validateCoupon(token, { couponCode, amount, artistId, categoryId }) {
  const body = await postMethod('/client/pricing/validate-coupon', { couponCode, amount, artistId, categoryId }, token);
  if (body?.error || body?.success === false) {
    return { valid: false, message: typeof body.error === 'string' ? body.error : body?.message || 'This coupon is not valid' };
  }
  return { valid: true, message: '' };
}

export async function fetchApplicableCoupons(token, { amount, artistId, categoryId }) {
  const body = await postMethod('/client/pricing/coupons', { amount, artistId, categoryId }, token);
  if (body?.error || body?.success === false) return [];
  const list = payloadOf(body).coupons;
  return Array.isArray(list) ? list : [];
}

/** Replica of the server's calculateFeeBreakdown. Returns { lines: [{label, amount}], total }. */
export function computeFees(artistFee, tip, settings) {
  const fee = Number(artistFee) || 0;
  const t = Number(tip) || 0;
  const lines = [];

  if (!settings) {
    // Server's fallback when no fee settings exist: flat ₹50 platform fee, no GST.
    const subtotal = fee + t + 50;
    lines.push({ label: 'Platform fee', amount: 50 });
    return { lines, total: round2(subtotal) };
  }

  let subtotal = fee + t;
  if (settings.platformFee > 0) { lines.push({ label: 'Platform fee', amount: settings.platformFee }); subtotal += settings.platformFee; }
  if (settings.serviceFee > 0) { lines.push({ label: 'Service fee', amount: settings.serviceFee }); subtotal += settings.serviceFee; }
  if (settings.convenienceFee > 0) { lines.push({ label: 'Convenience fee', amount: settings.convenienceFee }); subtotal += settings.convenienceFee; }

  let gst = 0;
  if (settings.gstPercentage > 0) {
    gst = ((subtotal - t) * settings.gstPercentage) / 100; // tip is excluded from GST
    if (gst > 0) lines.push({ label: `GST (${settings.gstPercentage}%)`, amount: gst });
  }

  (settings.additionalFees || []).forEach((f) => {
    let amount = 0;
    if (f.isPercentage) {
      let base = 0;
      if (f.baseAmount === 'artistFee') base = fee;
      else if (f.baseAmount === 'subtotal') base = subtotal - t;
      else if (f.baseAmount === 'total') base = subtotal + gst - t;
      amount = (base * f.amount) / 100;
    } else {
      amount = f.amount;
    }
    if (amount > 0) {
      lines.push({ label: f.name, amount });
      subtotal += amount;
    }
  });

  return { lines: lines.map((l) => ({ ...l, amount: round2(l.amount) })), total: round2(subtotal + gst) };
}
