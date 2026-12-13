import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, Sparkles, Star } from 'lucide-react';

/** Wordmark: "gigzi." with the accent dot. White by default (for dark backgrounds). */
export function Logo({ className = '', dark = false }) {
  return (
    <span className={`text-2xl font-extrabold tracking-tight ${dark ? 'text-ink' : 'text-white'} ${className}`}>
      gigzi<span className="text-accent">.</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

const BTN_BASE =
  'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap';

const BTN_VARIANTS = {
  primary: 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-lift hover:brightness-110',
  accent: 'bg-accent text-white shadow-glow hover:bg-accent-600',
  dark: 'bg-ink text-white hover:bg-ink/90',
  light: 'bg-white text-ink hover:bg-white/90 shadow-card',
  glass: 'glass text-white hover:bg-white/20',
  outline: 'border-2 border-line bg-white text-ink hover:border-brand-200 hover:bg-brand-50',
  ghost: 'text-brand-600 hover:bg-brand-50',
};

const BTN_SIZES = {
  sm: 'text-sm px-4 py-2',
  md: 'text-sm sm:text-base px-5 py-2.5',
  lg: 'text-base px-6 py-3.5',
};

export function buttonClass(variant = 'primary', size = 'md', extra = '') {
  return `${BTN_BASE} ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${extra}`;
}

/** Button that renders as <Link> when `to` is set, <a> for `href`, else <button>. */
export function Button({ variant = 'primary', size = 'md', className = '', to, href, children, ...rest }) {
  const cls = buttonClass(variant, size, className);
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{children}</a>;
  return <button type="button" className={cls} {...rest}>{children}</button>;
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function SectionHeader({ eyebrow, title, subtitle, action }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent mb-1.5">{eyebrow}</p>}
        <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">{title}</h2>
        {subtitle && <p className="text-ink-soft text-sm sm:text-base mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function SeeAll({ to, onClick, children = 'See all' }) {
  const cls = 'shrink-0 inline-flex items-center gap-1 text-sm font-bold text-brand-600 hover:text-brand-700';
  const inner = <>{children}<ArrowRight className="w-4 h-4" /></>;
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export function Chip({ active = false, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold border transition ${
        active
          ? 'bg-ink text-white border-ink'
          : 'bg-white text-ink border-line hover:border-brand-200 hover:bg-brand-50'
      } ${className}`}
    >
      {children}
    </button>
  );
}

const BADGE_TONES = {
  brand: 'bg-brand-100 text-brand-700',
  accent: 'bg-accent-50 text-accent-600',
  sun: 'bg-sun-50 text-[#9a6200]',
  mint: 'bg-emerald-50 text-emerald-700',
  dark: 'bg-ink/80 text-white backdrop-blur',
  white: 'bg-white/95 text-ink shadow-sm',
};

export function Badge({ tone = 'brand', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${BADGE_TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-2xl bg-line/80 ${className}`} />;
}

/** Horizontal scroller on phones; children decide their own width. */
export function HScroll({ children, className = '' }) {
  return (
    <div className={`-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory ${className}`}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Avatars: colourful gradient + initials when there's no photo        */
/* ------------------------------------------------------------------ */

const GRADIENTS = [
  ['#6e56ff', '#ff3d7f'],
  ['#ff7a45', '#ffb21e'],
  ['#12b886', '#0ea5e9'],
  ['#5a3ff5', '#00c2ff'],
  ['#ff3d7f', '#ffb21e'],
  ['#7c3aed', '#db2777'],
  ['#0ea5e9', '#6e56ff'],
];

export function gradientFor(seed = '') {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const [a, b] = GRADIENTS[h % GRADIENTS.length];
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'G';
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/**
 * Ask Cloudinary for a resized, auto-format/quality copy instead of the original
 * upload (category art and portfolio photos are often multi-MB originals).
 * Non-Cloudinary URLs and URLs that already have transforms are returned as-is.
 */
export function cdnImage(url, width = 600) {
  if (!url || typeof url !== 'string') return url;
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (!url.startsWith('https://res.cloudinary.com/') || at === -1) return url;
  const head = url.slice(0, at + marker.length);
  const rest = url.slice(at + marker.length);
  // Only plain uploads ("v123/…" or a bare public id); leave existing transforms alone.
  if (!/^v\d+\//.test(rest) && rest.includes('/')) return url;
  return `${head}c_fill,g_auto,w_${width},h_${width},q_auto,f_auto/${rest}`;
}

/** Photo with graceful fallback to a gradient + initials tile. */
export function PhotoOrInitials({ src, name, className = '', textClass = 'text-4xl', size }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={size ? cdnImage(src, size) : src} alt="" loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
  }
  return (
    <div className={`grid place-items-center text-white font-extrabold ${textClass} ${className}`} style={{ background: gradientFor(name) }}>
      <span className="drop-shadow-sm">{initials(name)}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export function ratingOf(artist) {
  const r = artist?.rating?.average ?? artist?.averageRating ?? artist?.rating ?? artist?.avgRating;
  const n = Number(r);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function priceOf(artist) {
  const p = Number(artist?.pricing?.basePrice ?? artist?.pricing ?? artist?.price);
  return Number.isFinite(p) && p > 0 ? p : null;
}

export function categoryNamesOf(artist) {
  const names = (artist?.eventcategories || [])
    .map((c) => (typeof c === 'object' ? c?.name : null))
    .filter((n) => n && n.toLowerCase() !== 'test');
  if (!names.length && artist?.artistProfile?.category) names.push(artist.artistProfile.category);
  return names;
}

export function ArtistCard({ artist, photo, to, className = '' }) {
  const rating = ratingOf(artist);
  const price = priceOf(artist);
  const cats = categoryNamesOf(artist);
  const reviewCount = Number(artist?.rating?.count ?? artist?.reviews) || 0;

  return (
    <Link
      to={to}
      className={`group block bg-white rounded-3xl overflow-hidden border border-line shadow-card hover:shadow-lift hover:-translate-y-1 transition duration-300 ${className}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <PhotoOrInitials
          src={photo}
          size={640}
          name={artist?.name}
          className="w-full h-full group-hover:scale-105 transition duration-500"
          textClass="text-5xl"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          {rating ? (
            <Badge tone="white"><Star className="w-3 h-3 fill-sun text-sun" />{rating.toFixed(1)}{reviewCount ? <span className="text-ink-soft font-semibold">({reviewCount})</span> : null}</Badge>
          ) : (
            <Badge tone="white"><Sparkles className="w-3 h-3 text-accent" />New</Badge>
          )}
        </div>
        {artist?.isVerified && (
          <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white grid place-items-center shadow-sm" title="Verified by Gigzi">
            <BadgeCheck className="w-4.5 h-4.5 text-brand-600" />
          </span>
        )}
        {cats[0] && (
          <span className="absolute bottom-3 left-3 text-white text-xs font-semibold bg-black/30 backdrop-blur px-2.5 py-1 rounded-full">
            {cats[0]}
            {cats.length > 1 ? ` +${cats.length - 1}` : ''}
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-bold text-lg text-ink truncate capitalize">{String(artist?.name || 'Artist').toLowerCase()}</h3>
        <div className="flex items-center justify-between gap-2 mt-1">
          <span className="flex items-center text-ink-soft text-sm min-w-0">
            <MapPin className="w-3.5 h-3.5 mr-1 shrink-0" />
            <span className="truncate">{artist?.city || 'India'}</span>
          </span>
          {price ? (
            <span className="text-sm text-ink-soft shrink-0">
              from <span className="font-bold text-ink">₹{price.toLocaleString('en-IN')}</span>
            </span>
          ) : (
            <span className="text-sm font-bold text-brand-600 shrink-0 inline-flex items-center gap-0.5 group-hover:gap-1.5 transition-all">
              View <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function CategoryTile({ category, to, className = '' }) {
  return (
    <Link
      to={to}
      className={`group block bg-white rounded-3xl p-2 border border-line shadow-card hover:shadow-lift hover:-translate-y-1 transition duration-300 ${className}`}
    >
      {/* Category art is mostly light illustrations, so no dark overlay: image on top, name below. */}
      <div className="aspect-square rounded-2xl overflow-hidden bg-brand-50">
        <PhotoOrInitials
          src={category?.image}
          size={400}
          name={category?.name}
          className="w-full h-full group-hover:scale-105 transition duration-500"
          textClass="text-4xl"
        />
      </div>
      <div className="px-1.5 pt-2.5 pb-1">
        <p className="font-bold text-ink leading-tight truncate">{category?.name}</p>
        <p className="text-ink-soft text-xs mt-0.5 inline-flex items-center gap-1 group-hover:text-brand-600 transition">
          Explore artists <ArrowRight className="w-3 h-3" />
        </p>
      </div>
    </Link>
  );
}
