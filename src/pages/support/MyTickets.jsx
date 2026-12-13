import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, FileText, ShieldAlert, Plus, Siren } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { listTickets, STATUS_STYLE, TICKET_STATUSES, labelOf, slaInfo } from '../../utils/supportApi';
import { PageHeader, PageBody, Spinner, EmptyState, ErrorState, primaryBtn, secondaryBtn, card } from '../../components/ui/PageShell';
import { formatDate } from '../../utils/format';

const FILTERS = ['all', ...TICKET_STATUSES];
const PAGE_SIZE = 20;

function TicketCard({ ticket, onOpen }) {
  const sla = ticket.isDispute && ticket.status !== 'resolved' && ticket.status !== 'closed' ? slaInfo(ticket.resolutionDeadline) : null;
  return (
    <button type="button" onClick={onOpen} className={`${card} w-full text-left p-5 hover:shadow-md hover:border-brand-700/15 transition group`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            {ticket.isDispute && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 text-violet-700 border border-violet-100 px-2 py-0.5 text-[11px] font-semibold">
                <ShieldAlert className="w-3 h-3" /> Dispute
              </span>
            )}
            {ticket.isEmergency && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-rose-700 border border-rose-100 px-2 py-0.5 text-[11px] font-semibold">
                <Siren className="w-3 h-3" /> Urgent
              </span>
            )}
          </div>
          <h3 className="font-bold text-slate-900 line-clamp-2 group-hover:text-ink">{ticket.subject || 'Support request'}</h3>
          <p className="font-mono text-xs text-slate-400 mt-0.5">#{ticket.ticketNumber}</p>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[ticket.status] || STATUS_STYLE.closed}`}>
          {labelOf(ticket.status || 'open')}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <span>{labelOf(ticket.category || 'general')}</span>
        {ticket.priority && <span>Priority: {labelOf(ticket.priority)}</span>}
        <span>{formatDate(ticket.createdAt)}</span>
        {sla && <span className={`rounded-full border px-2 py-0.5 font-semibold ${sla.cls}`}>{sla.text}</span>}
        <ChevronRight className="w-4 h-4 ml-auto text-slate-300 group-hover:text-ink" />
      </div>
    </button>
  );
}

export default function MyTickets() {
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [tickets, setTickets] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (nextPage = 1) => {
      try {
        setError('');
        nextPage === 1 ? setLoading(true) : setLoadingMore(true);
        const { tickets: list, pagination } = await listTickets(token, { status: filter, page: nextPage, limit: PAGE_SIZE });
        setTickets((prev) => (nextPage === 1 ? list : [...prev, ...list]));
        setPage(nextPage);
        setHasMore(pagination ? nextPage < (pagination.pages || 1) : list.length === PAGE_SIZE);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [token, filter]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader
        title="My support tickets"
        subtitle="Track your requests and disputes"
        backTo="/support"
        right={
          <Link to="/support#new-ticket" className="hidden sm:inline-flex items-center gap-1.5 bg-white text-ink text-sm font-semibold px-4 py-2 rounded-full hover:bg-white/90">
            <Plus className="w-4 h-4" /> New ticket
          </Link>
        }
      />
      <PageBody>
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition ${
                filter === f ? 'bg-brand-600 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {f === 'all' ? 'All' : labelOf(f)}
            </button>
          ))}
        </div>

        {loading ? (
          <Spinner label="Loading tickets…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load(1)} />
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No tickets here"
            text={filter === 'all' ? "You haven't raised any support tickets yet." : `You have no ${labelOf(filter).toLowerCase()} tickets.`}
            action={
              <Link to="/support#new-ticket" className={primaryBtn}>
                <Plus className="w-4 h-4" /> Raise a ticket
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <TicketCard key={t._id} ticket={t} onOpen={() => navigate(`/support/tickets/${t._id}`)} />
            ))}
            {hasMore && (
              <div className="text-center pt-2">
                <button type="button" onClick={() => load(page + 1)} disabled={loadingMore} className={secondaryBtn}>
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </div>
        )}
      </PageBody>
    </div>
  );
}
