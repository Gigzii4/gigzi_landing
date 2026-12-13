import { getMethod, postMethod, putMethod } from './apiService';

/*
 * Client support API.
 *
 * Backend quirk: SupportController calls successResponse(res, "<text>", payload) with the
 * arguments swapped, so bodies look like { success, message: { ...payload }, data: "<text>" }.
 * `payloadOf` reads the payload from wherever it actually is, so these helpers keep working
 * if the backend is ever fixed.
 */
function payloadOf(body) {
  if (!body || typeof body !== 'object') return {};
  if (body.message && typeof body.message === 'object') return body.message;
  if (body.data && typeof body.data === 'object') return body.data;
  return {};
}

function failIfError(body, fallback) {
  if (!body) throw new Error(fallback);
  if (body.error) throw new Error(typeof body.error === 'string' ? body.error : fallback);
  if (body.success === false) {
    throw new Error(typeof body.message === 'string' ? body.message : fallback);
  }
}

export const TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
export const TICKET_CATEGORIES = ['general', 'booking', 'billing', 'technical', 'account', 'other'];

export const STATUS_STYLE = {
  open: 'bg-blue-50 text-blue-700 border-blue-100',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-100',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const labelOf = (s) => String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Resolution-deadline status for disputes. Returns null if there is no deadline. */
export function slaInfo(resolutionDeadline) {
  if (!resolutionDeadline) return null;
  const diffMs = new Date(resolutionDeadline).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  const hours = Math.round(Math.abs(diffMs) / 3.6e6);
  if (diffMs < 0) return { key: 'breached', text: `${hours}h overdue`, cls: 'bg-rose-50 text-rose-700 border-rose-100' };
  if (diffMs <= 4 * 3.6e6) return { key: 'at_risk', text: `${hours}h left`, cls: 'bg-orange-50 text-orange-700 border-orange-100' };
  return { key: 'on_time', text: `${hours}h left`, cls: 'bg-emerald-50 text-emerald-700 border-emerald-100' };
}

/** Creates a ticket and returns the created ticket document. */
export async function createTicket(token, { subject, message, category = 'general', priority, metadata }) {
  const body = await postMethod(
    '/client/support/create',
    { subject, message, category, ...(priority ? { priority } : {}), ...(metadata ? { metadata } : {}) },
    token
  );
  failIfError(body, 'Could not create the ticket');
  return payloadOf(body).ticket || null;
}

export async function listTickets(token, { status, page = 1, limit = 20 } = {}) {
  const params = { page, limit };
  if (status && status !== 'all') params.status = status;
  const body = await getMethod('/client/support/my-tickets', token, params);
  const p = payloadOf(body);
  return { tickets: Array.isArray(p.tickets) ? p.tickets : [], pagination: p.pagination || null };
}

export async function getTicket(token, ticketId) {
  const body = await getMethod(`/client/support/ticket/${ticketId}`, token);
  const p = payloadOf(body);
  return { ticket: p.ticket || null, messages: Array.isArray(p.messages) ? p.messages : [] };
}

export async function sendTicketMessage(token, ticketId, message) {
  const body = await postMethod(`/client/support/ticket/${ticketId}/message`, { message }, token);
  failIfError(body, 'Message could not be sent');
  return payloadOf(body).message || null;
}

export async function closeTicket(token, ticketId) {
  const body = await putMethod(`/client/support/ticket/${ticketId}/status`, { status: 'closed' }, token);
  failIfError(body, 'Could not close the ticket');
  return payloadOf(body).ticket || null;
}

export async function getEvidence(token, ticketId) {
  const body = await getMethod(`/client/support/ticket/${ticketId}/evidence`, token);
  const list = payloadOf(body).evidence;
  return Array.isArray(list) ? list : [];
}

export async function addEvidence(token, ticketId, { fileUrl, file, description }) {
  const isVideo = file?.type?.startsWith('video/');
  const body = await postMethod(
    `/client/support/ticket/${ticketId}/evidence`,
    {
      evidenceType: isVideo ? 'video' : 'image',
      description: description || '',
      fileUrl,
      fileName: file?.name || `evidence_${Date.now()}.jpg`,
      fileSize: file?.size || 0,
      mimeType: file?.type || 'image/jpeg',
    },
    token
  );
  failIfError(body, 'Could not attach the evidence');
}

export async function requestEscalation(token, ticketId, reason) {
  const body = await postMethod(`/client/support/ticket/${ticketId}/escalate`, { reason }, token);
  failIfError(body, 'Could not request escalation');
}
