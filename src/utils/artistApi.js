import { getMethod, postMethod, putMethod, deleteMethod } from './apiService';

/*
 * Artist-side API, matched to the real backend (see Gigzii_Backend controllers).
 * Note the helper conventions: getMethod throws on error; post/put/delete return
 * the body, or { error } on failure (they never throw).
 */

const fail = (body, fallback) => {
  const e = body?.error;
  return new Error(
    (typeof e === 'string' ? e : e?.response?.data?.message || e?.message) || body?.message || fallback
  );
};
const okOrThrow = (body, fallback) => {
  if (!body || body.error || body.success === false) throw fail(body, fallback);
  return body;
};

/* ------------------------------ Orders ------------------------------ */

/** All of this artist's orders (not paginated, newest first). */
export async function getMyOrders(token) {
  const body = await getMethod('/artist/order/getMyOrders', token);
  return Array.isArray(body?.data) ? body.data : [];
}

/** There's no GET-by-id route for artists, so look it up in the list. */
export async function getMyOrder(token, orderId) {
  const orders = await getMyOrders(token);
  return orders.find((o) => String(o._id) === String(orderId)) || null;
}

export async function updateOrderStatus(token, orderId, status) {
  const body = await putMethod(`/artist/order/updateOrderStatus/${orderId}`, { status }, token);
  return okOrThrow(body, 'Could not update the status').order || null;
}

/**
 * Backend bug: successResponse(res, message, data) is called with the args swapped,
 * so the eligibility object arrives in `message`. Read both places.
 */
export async function getCancelEligibility(token, orderId) {
  const body = await getMethod(`/artist/order/cancel/${orderId}/eligibility`, token);
  const m = body?.message;
  const info = m && typeof m === 'object' ? m : body?.data && typeof body.data === 'object' ? body.data : null;
  return info || { allowed: false, message: 'Could not check cancellation rules.' };
}

export async function cancelOrder(token, orderId, cancellationReason) {
  const body = await postMethod(`/artist/order/cancel/${orderId}`, { cancellationReason }, token);
  return okOrThrow(body, 'Could not cancel this booking').data || {};
}

export async function getSupportContact() {
  try {
    const body = await getMethod('/client/booking/contact-settings');
    const d = body?.data || {};
    return {
      name: d.supportName || 'Gigzi Support',
      phone: d.supportPhone || '7021910311',
      email: d.supportEmail || 'official@gigzi.in',
      note: d.supportNote || '',
    };
  } catch {
    return { name: 'Gigzi Support', phone: '7021910311', email: 'official@gigzi.in', note: '' };
  }
}

/** Forward-only flow the artist walks through. Backend allows anything; the UI doesn't. */
export const ORDER_FLOW = ['pending', 'confirmed', 'left_for_event', 'on_going', 'completed'];

export const STATUS_LABEL = {
  pending: 'New request',
  confirmed: 'Confirmed',
  left_for_event: 'On the way',
  on_going: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
};

/** The single next step an artist may take, with button copy. */
export function nextStepOf(order) {
  const s = String(order?.status || 'pending').toLowerCase();
  const paid = String(order?.paymentStatus || '').toLowerCase() === 'paid';
  const steps = {
    pending: { status: 'confirmed', label: 'Accept booking', hint: 'The client is notified that you accepted.' },
    confirmed: { status: 'left_for_event', label: "I'm on my way", hint: 'Tap when you leave for the event.' },
    left_for_event: { status: 'on_going', label: 'Start the event', hint: 'Tap when you begin performing.' },
    on_going: { status: 'completed', label: 'Mark as completed', hint: 'Tap when the event is over. Your payout follows.' },
  };
  const step = steps[s];
  if (!step) return null;
  if (!paid) return { ...step, blocked: 'Waiting for the client to pay. You can act once payment is confirmed.' };
  return step;
}

/** What the artist actually earns from an order (fee after discounts + tip). */
export function artistEarningOf(order) {
  const fee = Number(
    order?.pricingDetails?.finalArtistFee ?? order?.feeBreakdown?.artistFee ?? order?.artistFee ?? order?.amount ?? 0
  );
  const tip = Number(order?.tip ?? order?.feeBreakdown?.tip ?? 0);
  return (Number.isFinite(fee) ? fee : 0) + (Number.isFinite(tip) ? tip : 0);
}

export const eventDateOf = (o) => o?.slotId?.Date || o?.eventDate || o?.createdAt || null;

/* ------------------------------ Profile ------------------------------ */

export async function updateArtistProfile(token, patch) {
  const body = await putMethod('/artist/profile/', patch, token);
  return okOrThrow(body, 'Could not save your profile').artist || null;
}

/* ------------------------------ Reviews ------------------------------ */

/** Public endpoint; returns reviewer email too — never render it. */
export async function getArtistReviews(artistId, { page = 1, limit = 100 } = {}) {
  const body = await getMethod(`/client/reviews/artist/${artistId}/reviews?page=${page}&limit=${limit}`);
  return {
    reviews: Array.isArray(body?.data) ? body.data : [],
    pagination: body?.pagination || null,
  };
}

/* ------------------------------ Inventory ------------------------------ */

export async function listInventory(token) {
  const body = await getMethod('/artist/inventory?page=1&limit=100', token);
  const list = Array.isArray(body?.data) ? body.data : [];
  return list.filter((p) => p && p.isActive !== false); // DELETE is a soft delete
}

export async function createProduct(token, product) {
  const body = await postMethod('/artist/inventory', product, token);
  return okOrThrow(body, 'Could not add the product').data;
}

export async function updateProduct(token, id, patch) {
  const body = await putMethod(`/artist/inventory/${id}`, patch, token);
  return okOrThrow(body, 'Could not save the product').data;
}

export async function setProductStock(token, id, inStock) {
  const body = await putMethod(`/artist/inventory/${id}/stock`, { inStock }, token);
  return okOrThrow(body, 'Could not update stock').data;
}

export async function deleteProduct(token, id) {
  const body = await deleteMethod(`/artist/inventory/${id}`, token);
  okOrThrow(body, 'Could not delete the product');
}
