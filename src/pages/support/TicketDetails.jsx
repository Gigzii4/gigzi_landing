import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Send, Loader2, ShieldAlert, Siren, Clock, Upload, X, ArrowUpCircle, FileText, Film, CheckCircle2, Lock, RefreshCw,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import {
  getTicket, sendTicketMessage, closeTicket, getEvidence, addEvidence, requestEscalation,
  STATUS_STYLE, labelOf, slaInfo,
} from '../../utils/supportApi';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { PageHeader, PageBody, Spinner, ErrorState, EmptyState, primaryBtn, secondaryBtn, card } from '../../components/ui/PageShell';
import { formatDateTime } from '../../utils/format';

const MAX_UPLOAD_MB = 20;

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EvidenceUploadModal({ onClose, onUpload }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`Please choose a file under ${MAX_UPLOAD_MB} MB.`);
      return;
    }
    setError('');
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async () => {
    if (!file) return;
    try {
      setBusy(true);
      setError('');
      await onUpload(file, description.trim());
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const isVideo = file?.type?.startsWith('video/');
  return (
    <Modal title="Add evidence" onClose={busy ? () => {} : onClose}>
      <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-200 hover:border-brand-600 transition overflow-hidden">
        <input type="file" accept="image/*,video/*" className="sr-only" onChange={pick} disabled={busy} />
        {preview ? (
          isVideo ? (
            <video src={preview} className="w-full h-48 object-cover bg-black" muted />
          ) : (
            <img src={preview} alt="Selected evidence" className="w-full h-48 object-cover" />
          )
        ) : (
          <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
            <Upload className="w-7 h-7 text-brand-600" />
            Tap to choose a photo or video
          </div>
        )}
      </label>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What does this show? (optional)"
        rows={3}
        className="mt-4 w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
      />
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      <div className="mt-5 flex gap-3">
        <button type="button" onClick={onClose} disabled={busy} className={`${secondaryBtn} flex-1`}>Cancel</button>
        <button type="button" onClick={submit} disabled={!file || busy} className={`${primaryBtn} flex-1`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {busy ? 'Uploading…' : 'Upload'}
        </button>
      </div>
    </Modal>
  );
}

function EscalateModal({ level, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    try {
      setBusy(true);
      setError('');
      await onSubmit(reason.trim());
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Request escalation" onClose={busy ? () => {} : onClose}>
      <p className="text-sm text-slate-600 mb-4">
        Current level: <b>{level}</b>. A senior member of our support team will review your request and decide whether to escalate this dispute.
      </p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why should this dispute be escalated?"
        rows={4}
        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
      />
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      <div className="mt-5 flex gap-3">
        <button type="button" onClick={onClose} disabled={busy} className={`${secondaryBtn} flex-1`}>Cancel</button>
        <button type="button" onClick={submit} disabled={!reason.trim() || busy} className={`${primaryBtn} flex-1 !bg-orange-600 hover:!bg-orange-700`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Send request
        </button>
      </div>
    </Modal>
  );
}

export default function TicketDetails() {
  const { ticketId } = useParams();
  const { token } = useAuthStore();
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [closing, setClosing] = useState(false);
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null); // 'evidence' | 'escalate' | null
  const bottomRef = useRef(null);

  const load = useCallback(
    async ({ quiet = false } = {}) => {
      try {
        if (!quiet) setLoading(true);
        setError('');
        const { ticket: t, messages: m } = await getTicket(token, ticketId);
        setTicket(t);
        setMessages(m);
        if (t?.isDispute) setEvidence(await getEvidence(token, ticketId).catch(() => []));
      } catch (e) {
        if (!quiet) setError(e.message);
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [token, ticketId]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Pick up replies from support when the user comes back to the tab/app.
  useEffect(() => {
    const onFocus = () => document.visibilityState === 'visible' && load({ quiet: true });
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);

  const send = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    try {
      setSending(true);
      setSendError('');
      await sendTicketMessage(token, ticketId, text);
      setDraft('');
      await load({ quiet: true });
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  };

  const close = async () => {
    if (!window.confirm('Close this ticket? You can reopen it later by sending a new message.')) return;
    try {
      setClosing(true);
      await closeTicket(token, ticketId);
      await load({ quiet: true });
    } catch (err) {
      setNotice(err.message);
    } finally {
      setClosing(false);
    }
  };

  const uploadEvidence = async (file, description) => {
    const { url } = await uploadToCloudinary(file);
    await addEvidence(token, ticketId, { fileUrl: url, file, description });
    setEvidence(await getEvidence(token, ticketId));
  };

  const escalate = async (reason) => {
    await requestEscalation(token, ticketId, reason);
    setNotice('Escalation requested. Our team will review it shortly.');
    await load({ quiet: true });
  };

  if (loading) return <div className="min-h-screen bg-surface"><PageHeader title="Ticket" backTo="/support/tickets" /><PageBody><Spinner label="Loading ticket…" /></PageBody></div>;
  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-surface">
        <PageHeader title="Ticket" backTo="/support/tickets" />
        <PageBody>
          {error ? <ErrorState message={error} onRetry={load} /> : <EmptyState icon={FileText} title="Ticket not found" text="It may have been removed, or it belongs to another account." />}
        </PageBody>
      </div>
    );
  }

  const isClosed = ticket.status === 'closed';
  const isDone = isClosed || ticket.status === 'resolved';
  const sla = ticket.isDispute && !isDone ? slaInfo(ticket.resolutionDeadline) : null;
  const level = ticket.escalationLevel || 1;
  const canEscalate = ticket.isDispute && !isDone && level < 3 && !ticket.escalationRequested;
  const orderId = ticket.metadata?.orderId;

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader title={ticket.subject || 'Support ticket'} subtitle={`#${ticket.ticketNumber}`} backTo="/support/tickets" />
      <PageBody>
        {notice && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl bg-surface border border-brand-600/15 p-4 text-sm text-ink">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice('')} aria-label="Dismiss"><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* Summary */}
        <div className={`${card} p-5 mb-4`}>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[ticket.status] || STATUS_STYLE.closed}`}>
              {labelOf(ticket.status || 'open')}
            </span>
            {ticket.isDispute && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 text-violet-700 border border-violet-100 px-2.5 py-1 text-xs font-semibold">
                <ShieldAlert className="w-3.5 h-3.5" /> Dispute
              </span>
            )}
            {ticket.isEmergency && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 border border-rose-100 px-2.5 py-1 text-xs font-semibold">
                <Siren className="w-3.5 h-3.5" /> {ticket.isEventDay ? 'Event-day emergency' : 'Emergency'}
              </span>
            )}
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div><dt className="text-slate-400 text-xs">Category</dt><dd className="font-semibold text-slate-800">{labelOf(ticket.category || 'general')}</dd></div>
            <div><dt className="text-slate-400 text-xs">Priority</dt><dd className="font-semibold text-slate-800">{labelOf(ticket.priority || 'medium')}</dd></div>
            <div><dt className="text-slate-400 text-xs">Opened</dt><dd className="font-semibold text-slate-800">{formatDateTime(ticket.createdAt)}</dd></div>
            {ticket.isDispute && <div><dt className="text-slate-400 text-xs">Escalation</dt><dd className="font-semibold text-slate-800">Level {level}{ticket.escalationRequested ? ' · requested' : ''}</dd></div>}
          </dl>
          {sla && (
            <div className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${sla.cls}`}>
              <Clock className="w-4 h-4" />
              {sla.key === 'breached' ? 'Resolution overdue' : 'Resolution due'} · {sla.text}
              <span className="ml-auto text-xs opacity-75 hidden sm:inline">by {formatDateTime(ticket.resolutionDeadline)}</span>
            </div>
          )}
          {ticket.refundStatus && ticket.refundStatus !== 'none' && (
            <p className="mt-3 text-sm text-slate-600">
              Refund: <b>{labelOf(ticket.refundStatus)}</b>{ticket.refundAmount ? ` · ₹${Number(ticket.refundAmount).toLocaleString('en-IN')}` : ''}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {orderId && <Link to={`/orders/${orderId}`} className={secondaryBtn}>View order</Link>}
            {canEscalate && (
              <button type="button" onClick={() => setModal('escalate')} className={`${secondaryBtn} !text-orange-700 !border-orange-200 hover:!bg-orange-50`}>
                <ArrowUpCircle className="w-4 h-4" /> Request escalation
              </button>
            )}
            {!isClosed && (
              <button type="button" onClick={close} disabled={closing} className={`${secondaryBtn} !text-rose-700 !border-rose-200 hover:!bg-rose-50`}>
                {closing && <Loader2 className="w-4 h-4 animate-spin" />} Close ticket
              </button>
            )}
          </div>
        </div>

        {/* Evidence (disputes only) */}
        {ticket.isDispute && (
          <div className={`${card} p-5 mb-4`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900">Evidence ({evidence.length})</h2>
              {!isDone && (
                <button type="button" onClick={() => setModal('evidence')} className={primaryBtn}>
                  <Upload className="w-4 h-4" /> Add
                </button>
              )}
            </div>
            {evidence.length === 0 ? (
              <p className="text-sm text-slate-500">No evidence yet. Photos, screenshots or videos help us resolve disputes faster.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {evidence.map((ev) => (
                  <a key={ev._id} href={ev.fileUrl} target="_blank" rel="noopener noreferrer" className="group block rounded-2xl overflow-hidden border border-slate-100 bg-slate-50" title={ev.description || ev.fileName}>
                    {ev.evidenceType === 'image' || ev.evidenceType === 'screenshot' ? (
                      <img src={ev.fileUrl} alt={ev.description || ev.fileName} className="w-full aspect-square object-cover group-hover:opacity-90" loading="lazy" />
                    ) : (
                      <div className="w-full aspect-square flex flex-col items-center justify-center text-slate-500 text-xs gap-1">
                        {ev.evidenceType === 'video' ? <Film className="w-6 h-6" /> : <FileText className="w-6 h-6" />}
                        {labelOf(ev.evidenceType)}
                      </div>
                    )}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Conversation */}
        <div className={`${card} p-5`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Conversation</h2>
            <button type="button" onClick={() => load({ quiet: true })} className="p-1.5 text-slate-400 hover:text-ink" aria-label="Refresh">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
            {messages.length === 0 && <p className="text-sm text-slate-500">No messages yet.</p>}
            {messages.map((m, i) => {
              const fromSupport = m.senderRole === 'admin';
              return (
                <div key={m._id || i} className={`flex ${fromSupport ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${fromSupport ? 'bg-surface text-slate-800 rounded-bl-md' : 'bg-brand-600 text-white rounded-br-md'}`}>
                    {fromSupport && <p className="text-[11px] font-semibold text-brand-600 mb-0.5">Gigzi support</p>}
                    <p className="whitespace-pre-wrap break-words">{m.message}</p>
                    <p className={`text-[10px] mt-1 ${fromSupport ? 'text-slate-400' : 'text-white/60'}`}>{formatDateTime(m.createdAt)}</p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} className="mt-4 pt-4 border-t border-slate-100">
            {isClosed && (
              <p className="flex items-center gap-1.5 text-xs text-slate-500 mb-2">
                <Lock className="w-3.5 h-3.5" /> This ticket is closed. Sending a message will reopen it.
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) send(e);
                }}
                placeholder="Type your message…"
                rows={1}
                className="flex-1 resize-none max-h-32 px-4 py-3 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
              <button type="submit" disabled={!draft.trim() || sending} className="h-11 w-11 shrink-0 rounded-full bg-brand-600 text-white flex items-center justify-center disabled:opacity-40" aria-label="Send">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
            {sendError && <p className="mt-2 text-sm text-rose-600">{sendError}</p>}
          </form>
        </div>
      </PageBody>

      {modal === 'evidence' && <EvidenceUploadModal onClose={() => setModal(null)} onUpload={uploadEvidence} />}
      {modal === 'escalate' && <EscalateModal level={level} onClose={() => setModal(null)} onSubmit={escalate} />}
    </div>
  );
}
