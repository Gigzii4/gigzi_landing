import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { PageHeader, PageBody, Spinner, ErrorState, EmptyState, card } from '../../components/ui/PageShell';
import { Chip } from '../../components/ui/kit';
import { getEventCategories } from '../../utils/artistOnboarding';
import { formatPrice } from '../../utils/format';
import { STATUS_LABEL, artistEarningOf, eventDateOf, getMyOrders } from '../../utils/artistApi';

const RANGES = [
  { key: '7d', label: '7 days', days: 7, bucket: 'day' },
  { key: '30d', label: '30 days', days: 30, bucket: 'day' },
  { key: '12m', label: '12 months', months: 12, bucket: 'month' },
  { key: 'all', label: 'All time', bucket: 'month' },
];

const DAY = 86400000;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monthKey = (d) => `${d.getFullYear()}-${d.getMonth()}`;
const statusOf = (o) => {
  const s = String(o.status || 'pending').toLowerCase();
  return s === 'canceled' ? 'cancelled' : s;
};

/** Builds the empty buckets for a range, oldest first. */
function bucketsFor(range, orders, now) {
  const out = [];
  if (range.bucket === 'day') {
    const today = startOfDay(now);
    for (let i = range.days - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * DAY);
      out.push({
        key: d.toDateString(),
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        short: range.days <= 7 ? d.toLocaleDateString('en-IN', { weekday: 'short' }) : String(d.getDate()),
        value: 0,
        count: 0,
      });
    }
    return out;
  }
  let months = range.months;
  if (!months) {
    const first = orders.reduce((min, o) => {
      const t = new Date(eventDateOf(o)).getTime();
      return Number.isFinite(t) && t < min ? t : min;
    }, now.getTime());
    const f = new Date(first);
    months = Math.max(1, (now.getFullYear() - f.getFullYear()) * 12 + now.getMonth() - f.getMonth() + 1);
  }
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      key: monthKey(d),
      label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      short: d.toLocaleDateString('en-IN', { month: 'short' }),
      value: 0,
      count: 0,
    });
  }
  return out;
}

export default function Analytics() {
  const { token } = useAuthStore();
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rangeKey, setRangeKey] = useState('30d');
  const [view, setView] = useState('chart');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await getMyOrders(token));
    } catch (e) {
      setError(e?.message || 'Could not load your bookings');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
    getEventCategories().then(setCategories).catch(() => {});
  }, [load]);

  const range = RANGES.find((r) => r.key === rangeKey);

  const stats = useMemo(() => {
    const now = new Date();
    let from = null;
    if (range.days) from = startOfDay(now).getTime() - (range.days - 1) * DAY;
    if (range.months) from = new Date(now.getFullYear(), now.getMonth() - range.months + 1, 1).getTime();

    const inRange = orders.filter((o) => {
      if (from === null) return true;
      const t = new Date(eventDateOf(o)).getTime();
      return Number.isFinite(t) && t >= from;
    });
    const completed = inRange.filter((o) => statusOf(o) === 'completed');
    const cancelled = inRange.filter((o) => statusOf(o) === 'cancelled');
    const earnings = completed.reduce((s, o) => s + artistEarningOf(o), 0);
    const tips = completed.reduce((s, o) => s + Number(o.tip || 0), 0);
    const settled = completed.length + cancelled.length;

    const buckets = bucketsFor(range, orders, now);
    const index = new Map(buckets.map((b, i) => [b.key, i]));
    completed.forEach((o) => {
      const d = new Date(eventDateOf(o));
      if (Number.isNaN(d.getTime())) return;
      const k = range.bucket === 'day' ? startOfDay(d).toDateString() : monthKey(d);
      const i = index.get(k);
      if (i === undefined) return;
      buckets[i].value += artistEarningOf(o);
      buckets[i].count += 1;
    });

    const byStatus = {};
    inRange.forEach((o) => {
      const s = statusOf(o);
      byStatus[s] = (byStatus[s] || 0) + 1;
    });

    const catName = (o) => {
      const c = o.eventCategory;
      if (c && typeof c === 'object') return c.name || 'Other';
      return categories.find((x) => String(x._id) === String(c))?.name || 'Other';
    };
    const byCategory = {};
    completed.forEach((o) => {
      const n = catName(o);
      byCategory[n] = (byCategory[n] || 0) + artistEarningOf(o);
    });

    return {
      total: inRange.length,
      completed: completed.length,
      earnings,
      tips,
      average: completed.length ? earnings / completed.length : 0,
      completionRate: settled ? Math.round((completed.length / settled) * 100) : null,
      buckets,
      byStatus: Object.entries(byStatus)
        .map(([k, v]) => ({ label: STATUS_LABEL[k] || k, value: v }))
        .sort((a, b) => b.value - a.value),
      byCategory: Object.entries(byCategory)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value),
    };
  }, [orders, categories, range]);

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader title="Analytics" subtitle="How your gigs are going" backTo="/artist/profile" />
      <PageBody>
        {loading ? (
          <Spinner label="Crunching your numbers…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : orders.length === 0 ? (
          <EmptyState icon={BarChart3} title="No bookings yet" text="Your earnings and booking stats show up here after your first gig." />
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {RANGES.map((r) => (
                <Chip key={r.key} active={r.key === rangeKey} onClick={() => setRangeKey(r.key)}>{r.label}</Chip>
              ))}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="Earned" value={formatPrice(stats.earnings)} note={stats.tips > 0 ? `incl. ${formatPrice(stats.tips)} tips` : 'from completed gigs'} highlight />
              <Stat label="Bookings" value={stats.total} note={`${stats.completed} completed`} />
              <Stat label="Completion rate" value={stats.completionRate === null ? '–' : `${stats.completionRate}%`} note="completed vs cancelled" />
              <Stat label="Avg per gig" value={stats.completed ? formatPrice(Math.round(stats.average)) : '–'} note="completed gigs" />
            </div>

            <section className={`${card} p-5`}>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-extrabold text-ink">Earnings over time</h2>
                  <p className="text-xs text-ink-soft mt-0.5">Completed gigs, by {range.bucket === 'day' ? 'day' : 'month'} of the event</p>
                </div>
                <div className="inline-flex rounded-full bg-surface p-1" role="tablist" aria-label="Chart or table">
                  <ViewBtn active={view === 'chart'} onClick={() => setView('chart')} icon={BarChart3} label="Chart" />
                  <ViewBtn active={view === 'table'} onClick={() => setView('table')} icon={Table2} label="Table" />
                </div>
              </div>
              {view === 'chart' ? <BarChart data={stats.buckets} /> : <BucketTable data={stats.buckets} />}
            </section>

            <div className="grid lg:grid-cols-2 gap-4">
              <section className={`${card} p-5`}>
                <h2 className="font-extrabold text-ink mb-4">Bookings by status</h2>
                <HBars data={stats.byStatus} format={(v) => v} empty="No bookings in this period." />
              </section>
              <section className={`${card} p-5`}>
                <h2 className="font-extrabold text-ink mb-4">Earnings by category</h2>
                <HBars data={stats.byCategory} format={formatPrice} empty="No completed gigs in this period." />
              </section>
            </div>
          </div>
        )}
      </PageBody>
    </div>
  );
}

function Stat({ label, value, note, highlight = false }) {
  return (
    <div className={highlight ? 'rounded-3xl bg-hero text-white p-4 shadow-lift' : `${card} p-4`}>
      <p className={`text-xs font-semibold ${highlight ? 'text-white/70' : 'text-ink-soft'}`}>{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tabular-nums ${highlight ? 'text-white' : 'text-ink'}`}>{value}</p>
      <p className={`text-[11px] mt-0.5 ${highlight ? 'text-white/60' : 'text-ink-soft'}`}>{note}</p>
    </div>
  );
}

function ViewBtn({ active, onClick, icon, label }) {
  const Icon = icon;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${active ? 'bg-white text-ink shadow-card' : 'text-ink-soft'}`}
    >
      <Icon className="w-3.5 h-3.5" />{label}
    </button>
  );
}

/** Compact rupee axis labels: 1.2k, 15k, 1.1L. */
const compact = (v) => {
  if (v >= 100000) return `₹${+(v / 100000).toFixed(1)}L`;
  if (v >= 1000) return `₹${+(v / 1000).toFixed(1)}k`;
  return `₹${Math.round(v)}`;
};

function niceMax(v) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/** Single-series bar chart: one brand hue, thin bars, rounded tops, hover tooltip. */
function BarChart({ data }) {
  const [hover, setHover] = useState(null);
  // Draw at the real pixel width so axis text stays legible on phones.
  const wrapRef = useRef(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 480 ? 200 : 240;
  const pad = { l: 44, r: 8, t: 12, b: 26 };
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const ticks = [0, max / 2, max];
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const slot = innerW / data.length;
  const barW = Math.max(2, Math.min(28, slot - 2));
  const labelEvery = Math.ceil(data.length / Math.max(4, Math.floor(innerW / 44)));
  const y = (v) => pad.t + innerH - (v / max) * innerH;
  const allZero = data.every((d) => d.value === 0);

  return (
    <div className="relative" ref={wrapRef}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full" role="img" aria-label="Earnings over time">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e7e5f2" strokeWidth="1" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b6f8f">{compact(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * slot + (slot - barW) / 2;
          const h = Math.max(0, pad.t + innerH - y(d.value));
          const r = Math.min(4, barW / 2, h);
          const top = pad.t + innerH - h;
          return (
            <g key={d.key}>
              {h > 0 && (
                <path
                  d={`M${x},${pad.t + innerH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${pad.t + innerH} Z`}
                  fill={hover === i ? '#4a2fe0' : '#5a3ff5'}
                />
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b6f8f">{d.short}</text>
              )}
              <rect
                x={pad.l + i * slot}
                y={pad.t}
                width={slot}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setHover(i)}
              />
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={pad.t + innerH} y2={pad.t + innerH} stroke="#c9c6dc" strokeWidth="1" />
      </svg>
      {allZero && (
        <p className="absolute inset-0 grid place-items-center text-sm text-ink-soft pointer-events-none">No completed gigs in this period</p>
      )}
      {hover !== null && (
        <div
          className="absolute top-0 -translate-x-1/2 pointer-events-none rounded-xl bg-ink text-white px-3 py-2 text-xs shadow-lift whitespace-nowrap"
          style={{ left: `${((pad.l + hover * slot + slot / 2) / W) * 100}%` }}
        >
          <p className="font-bold">{data[hover].label}</p>
          <p className="tabular-nums">
            {data[hover].count ? `${formatPrice(data[hover].value)} · ${data[hover].count} gig${data[hover].count === 1 ? '' : 's'}` : 'No gigs'}
          </p>
        </div>
      )}
    </div>
  );
}

function BucketTable({ data }) {
  const rows = [...data].reverse();
  return (
    <div className="max-h-72 overflow-y-auto rounded-2xl border border-line">
      <table className="w-full text-sm">
        <thead className="bg-surface sticky top-0">
          <tr className="text-left text-ink-soft">
            <th className="px-4 py-2 font-semibold">Period</th>
            <th className="px-4 py-2 font-semibold text-right">Gigs</th>
            <th className="px-4 py-2 font-semibold text-right">Earned</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.key} className="border-t border-line">
              <td className="px-4 py-2 text-ink">{d.label}</td>
              <td className="px-4 py-2 text-right tabular-nums text-ink">{d.count}</td>
              <td className="px-4 py-2 text-right tabular-nums font-semibold text-ink">{formatPrice(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Labeled horizontal bars, one hue; text stays in ink. */
function HBars({ data, format, empty }) {
  if (!data.length) return <p className="text-sm text-ink-soft">{empty}</p>;
  const max = Math.max(...data.map((d) => d.value)) || 1;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-ink">{d.label}</span>
            <span className="font-bold text-ink tabular-nums">{format(d.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-surface">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.max(2, (d.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
