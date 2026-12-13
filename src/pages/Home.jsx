import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod } from '../utils/apiService';
import {
  Search,
  MapPin,
  ArrowRight,
  Play,
  ShieldCheck,
  CalendarCheck2,
  PartyPopper,
  Mic2,
  Radio,
} from 'lucide-react';
import {
  ArtistCard,
  Button,
  CategoryTile,
  HScroll,
  SectionHeader,
  SeeAll,
  PhotoOrInitials,
  Skeleton,
} from '../components/ui/kit';

function formatCount(n) {
  if (n == null || Number.isNaN(n)) return '–';
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const isVideoUrl = (item) =>
  item?.type === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(item?.url || '') || /\/video\/upload\//.test(item?.url || '');

const HOME_CATEGORY_COUNT = 8;

export default function Home() {
  const { username, city, token } = useAuthStore();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [featuredArtists, setFeaturedArtists] = useState([]);
  const [featuredPortfolios, setFeaturedPortfolios] = useState([]);
  const [liveNow, setLiveNow] = useState(null);
  const [loading, setLoading] = useState(true);
  // null = unknown (still loading or failed) → shown as "–", never a fake 0
  const [stats, setStats] = useState({
    totalArtists: null,
    activeEvents: null,
    myBookings: null,
  });
  const [loadFailed, setLoadFailed] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  const searchHints = useMemo(() => ['mehandi artists', 'tattoo artists', 'magicians', 'caricaturists', 'workshops'], []);

  useEffect(() => {
    const id = setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % searchHints.length);
    }, 2800);
    return () => clearInterval(id);
  }, [searchHints.length]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadFailed(false);

      const fetchAllCategories = async () => {
        // New API: limit=all. Old API ignores it but still returns totalCount + pages.
        const first = await getMethod('/admin/eventCat/getEventCategories?limit=all').catch(
          () => getMethod('/admin/eventCat/getEventCategories')
        );

        if (!first?.status && !first?.data) {
          return { categories: [], totalCount: 0 };
        }

        let categories = Array.isArray(first.data) ? [...first.data] : [];
        const totalCount =
          typeof first.totalCount === 'number' ? first.totalCount : categories.length;
        const totalPages = first.totalPages || 1;

        // If response was paginated (legacy 8/page), load remaining pages
        if (totalPages > 1 && categories.length < totalCount) {
          for (let page = 2; page <= totalPages; page++) {
            const pageRes = await getMethod(
              `/admin/eventCat/getEventCategories?page=${page}`
            ).catch(() => null);
            if (pageRes?.data?.length) {
              categories = [...categories, ...pageRes.data];
            }
          }
        }

        return { categories, totalCount };
      };

      const [categoriesResult, artistsRes, portfoliosRes, statsRes, ordersRes, liveRes, allArtistsRes] =
        await Promise.all([
          fetchAllCategories(),
          getMethod('/client/booking/getFeaturedArtists?limit=6').catch(() => null),
          getMethod('/client/booking/getFeaturedPortfolios?limit=8').catch(() => null),
          getMethod('/client/booking/homeStats').catch(() => null),
          token
            ? getMethod('/client/order/getUserOrders', token).catch(() => null)
            : Promise.resolve(null),
          getMethod('/client/booking/live-now').catch(() => null),
          getMethod('/client/booking/getArtists').catch(() => null),
        ]);

      // Nothing came back at all → the API is unreachable (offline, CORS, server down)
      if (!categoriesResult.categories.length && !artistsRes && !statsRes && !allArtistsRes) {
        setLoadFailed(true);
        return;
      }

      setEvents(categoriesResult.categories);
      const categoryCount =
        typeof statsRes?.data?.totalCategories === 'number'
          ? statsRes.data.totalCategories
          : categoriesResult.totalCount || categoriesResult.categories.length || null;
      setStats((prev) => ({ ...prev, activeEvents: categoryCount }));

      if (artistsRes?.success && artistsRes?.data) {
        setFeaturedArtists(artistsRes.data);
      }

      const totalFromStats = statsRes?.data?.totalArtists;
      const totalFromFeatured = artistsRes?.totalArtists;
      const totalFromList = Array.isArray(allArtistsRes?.data) ? allArtistsRes.data.length : null;
      const totalArtists =
        typeof totalFromStats === 'number'
          ? totalFromStats
          : typeof totalFromFeatured === 'number'
            ? totalFromFeatured
            : typeof totalFromList === 'number'
              ? totalFromList
              : artistsRes?.data?.length ?? null;
      setStats((prev) => ({ ...prev, totalArtists }));

      if (portfoliosRes?.success && portfoliosRes?.data) {
        setFeaturedPortfolios(portfoliosRes.data);
      }

      if (ordersRes?.success && ordersRes?.data) {
        const list = Array.isArray(ordersRes.data) ? ordersRes.data : [];
        setStats((prev) => ({ ...prev, myBookings: list.length }));
      }

      const livePayload = liveRes?.data ?? (liveRes?.success === false ? null : liveRes);
      if (
        livePayload &&
        livePayload.isActive !== false &&
        (livePayload.title || livePayload.ctaUrl || livePayload.streamUrl || livePayload.url)
      ) {
        setLiveNow(livePayload);
      } else {
        setLiveNow(null);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const categoryLink = (cat) =>
    `/search?category=${cat._id}&categoryName=${encodeURIComponent(cat.name)}&city=${encodeURIComponent(city || '')}`;

  const getArtistPhoto = (artist) => {
    const fromPortfolio = featuredPortfolios.find(
      (p) => !isVideoUrl(p) && String(p.artistId) === String(artist._id || artist.id)
    );
    return (
      artist.artistProfile?.profilePhoto ||
      artist.profilePhoto ||
      artist.profilePicture ||
      artist.profilePic ||
      fromPortfolio?.url ||
      null
    );
  };

  const visibleCategories = events.filter((c) => c?.name && c.name.toLowerCase() !== 'test');
  const firstName = (username || '').trim().split(/\s+/)[0];

  const openLive = () => {
    // Backend field is `ctaUrl`; older names kept as fallbacks.
    const url = liveNow?.ctaUrl || liveNow?.streamUrl || liveNow?.url || liveNow?.link;
    if (!url) return;
    if (url.startsWith('/')) navigate(url);
    else window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="min-h-screen bg-surface">
      {/* ---------------- Hero ---------------- */}
      <section className="bg-hero text-white relative overflow-hidden">
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-14 pb-24 sm:pb-28">
          <p className="text-white/70 text-sm font-medium mb-3 inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            {getGreeting()}{firstName ? `, ${firstName}` : ''}
          </p>
          <h1 className="text-[2.1rem] leading-[1.08] sm:text-5xl lg:text-6xl font-extrabold max-w-3xl">
            {token ? (
              <>What are we <span className="text-gradient">celebrating</span> next?</>
            ) : (
              <>Book artists who make your event <span className="text-gradient">unforgettable</span></>
            )}
          </h1>
          <p className="text-white/70 mt-4 max-w-xl text-base sm:text-lg">
            Mehandi, tattoo, magic, caricature and workshop artists, verified and ready to book in minutes.
          </p>

          {/* Search */}
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="mt-7 w-full max-w-2xl bg-white rounded-full p-2 pl-5 flex items-center gap-3 text-left shadow-2xl shadow-black/30 group"
          >
            <Search className="w-5 h-5 text-ink-soft shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-ink font-semibold truncate">Search {searchHints[placeholderIndex]}</span>
              <span className="flex items-center text-xs text-ink-soft truncate">
                <MapPin className="w-3 h-3 mr-1 shrink-0" />
                {city || 'All cities'}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-accent text-white w-11 h-11 sm:w-auto sm:h-auto sm:px-6 sm:py-3 grid place-items-center sm:inline-flex sm:items-center sm:gap-2 font-semibold shadow-glow group-hover:bg-accent-600 transition">
              <span className="hidden sm:inline">Search</span>
              <ArrowRight className="w-5 h-5" />
            </span>
          </button>

          {/* Category quick chips */}
          {visibleCategories.length > 0 && (
            <div className="mt-5 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto no-scrollbar">
              {visibleCategories.slice(0, 6).map((cat) => (
                <Link
                  key={cat._id}
                  to={categoryLink(cat)}
                  className="glass shrink-0 rounded-full px-4 py-2 text-sm font-medium text-white/90 hover:bg-white/20 hover:text-white transition"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          )}

          {/* Trust line */}
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/75">
            <span><strong className="text-white text-lg font-extrabold mr-1">{formatCount(stats.totalArtists)}</strong> artists</span>
            <span><strong className="text-white text-lg font-extrabold mr-1">{formatCount(stats.activeEvents)}</strong> categories</span>
            {token && (
              <Link to="/orders" className="hover:text-white">
                <strong className="text-white text-lg font-extrabold mr-1">{formatCount(stats.myBookings)}</strong> your bookings
              </Link>
            )}
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-mint" /> Secure payments</span>
          </div>
        </div>
        {/* curved bottom edge */}
        <div className="absolute -bottom-px inset-x-0 h-10 sm:h-14 bg-surface rounded-t-[2.5rem]" />
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-14">
        {loadFailed && !loading && (
          <div role="alert" className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-3xl border border-sun/40 bg-sun-50 px-5 py-4 text-sm text-[#7a4d00]">
            <span className="flex-1">
              We couldn't reach Gigzi right now, so artists and categories aren't showing. Check your connection and try again.
            </span>
            <Button variant="dark" size="sm" onClick={fetchData}>Retry</Button>
          </div>
        )}

        {/* ---------------- Live now ---------------- */}
        {liveNow && (
          <button
            type="button"
            onClick={openLive}
            className="w-full rounded-4xl overflow-hidden text-white p-5 sm:p-7 flex items-center gap-4 text-left shadow-glow hover:-translate-y-0.5 transition bg-[linear-gradient(110deg,#ff3d7f_0%,#ff6a4d_55%,#ffb21e_100%)]"
          >
            <span className="relative w-14 h-14 rounded-full bg-white/20 grid place-items-center shrink-0">
              <span className="absolute inset-0 rounded-full bg-white/30 animate-ping" />
              <Play className="w-6 h-6 fill-white relative" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white text-accent-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                  <Radio className="w-3 h-3" /> {liveNow.badgeLabel || 'Live'}
                </span>
                <span className="text-white/85 text-xs truncate">{liveNow.highlightText || 'Happening now'}</span>
              </span>
              <span className="block font-extrabold text-xl sm:text-2xl truncate">{liveNow.title || liveNow.name || 'Live on Gigzi'}</span>
              {liveNow.description && <span className="block text-white/85 text-sm truncate mt-0.5">{liveNow.description}</span>}
            </span>
            <span className="hidden sm:inline-flex items-center gap-2 shrink-0 rounded-full bg-white text-ink px-5 py-2.5 font-bold text-sm">
              {liveNow.ctaText || 'Watch now'} <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        )}

        {/* ---------------- Categories ---------------- */}
        <section>
          <SectionHeader
            eyebrow="Explore"
            title="Browse by category"
            subtitle="Pick a vibe, find the right artist"
            action={visibleCategories.length > HOME_CATEGORY_COUNT ? <SeeAll to="/search">All {visibleCategories.length}</SeeAll> : null}
          />
          {loading ? (
            <HScroll className="lg:grid lg:grid-cols-4 lg:overflow-visible">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="shrink-0 w-40 sm:w-48 lg:w-auto h-56 rounded-3xl" />)}
            </HScroll>
          ) : visibleCategories.length ? (
            <HScroll className="lg:grid lg:grid-cols-4 lg:overflow-visible pb-2">
              {visibleCategories.slice(0, HOME_CATEGORY_COUNT).map((cat) => (
                <CategoryTile key={cat._id} category={cat} to={categoryLink(cat)} className="shrink-0 w-40 sm:w-48 lg:w-auto snap-start" />
              ))}
            </HScroll>
          ) : !loadFailed ? (
            <p className="text-ink-soft">No categories yet.</p>
          ) : null}
        </section>

        {/* ---------------- Featured artists ---------------- */}
        {(loading || featuredArtists.length > 0) && (
          <section>
            <SectionHeader
              eyebrow="Trending"
              title="Featured artists"
              subtitle={stats.totalArtists ? `Hand-picked from ${formatCount(stats.totalArtists)} artists on Gigzi` : 'Top picks on Gigzi'}
              action={<SeeAll to="/search">Browse all</SeeAll>}
            />
            <HScroll className="sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible sm:gap-5 pb-2">
              {loading
                ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="shrink-0 w-[78%] sm:w-auto h-72 rounded-3xl" />)
                : featuredArtists.map((artist) => (
                    <ArtistCard
                      key={artist._id || artist.id}
                      artist={artist}
                      photo={getArtistPhoto(artist)}
                      to={`/artist/${artist._id || artist.id}`}
                      className="shrink-0 w-[78%] sm:w-auto snap-start"
                    />
                  ))}
            </HScroll>
          </section>
        )}

        {/* ---------------- Spotlight ---------------- */}
        {featuredPortfolios.length > 0 && (
          <section>
            <SectionHeader eyebrow="Spotlight" title="Fresh from our artists" subtitle="Recent work, straight from their portfolios" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {featuredPortfolios.map((item, idx) => {
                const video = isVideoUrl(item);
                const body = (
                  <>
                    {item.url ? (
                      video ? (
                        <video src={`${item.url}#t=0.5`} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                      ) : (
                        <PhotoOrInitials src={item.url} size={500} name={item.artistName} className="w-full h-full group-hover:scale-105 transition duration-500" />
                      )
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
                    {video && (
                      <span className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 grid place-items-center">
                        <Play className="w-4 h-4 fill-ink text-ink" />
                      </span>
                    )}
                    <div className="absolute bottom-0 inset-x-0 p-3 text-left">
                      <p className="text-white font-bold text-sm truncate capitalize">{String(item.artistName || 'Artist').toLowerCase()}</p>
                      {item.city && <p className="text-white/70 text-xs truncate">{item.city}</p>}
                    </div>
                  </>
                );
                const cls = `group relative overflow-hidden rounded-3xl bg-ink shadow-card hover:shadow-lift transition aspect-[4/5]`;
                return item.artistId ? (
                  <Link key={item.id || idx} to={`/artist/${item.artistId}`} className={cls}>{body}</Link>
                ) : (
                  <div key={item.id || idx} className={cls}>{body}</div>
                );
              })}
            </div>
          </section>
        )}

        {/* ---------------- How it works ---------------- */}
        <section>
          <SectionHeader eyebrow="Simple" title="How Gigzi works" />
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { icon: Search, title: 'Find your artist', text: 'Browse portfolios, reviews and prices for your city.', tone: 'bg-brand-100 text-brand-700' },
              { icon: CalendarCheck2, title: 'Pick a slot & pay', text: 'Choose a date and pay securely. Your booking is confirmed instantly.', tone: 'bg-accent-50 text-accent-600' },
              { icon: PartyPopper, title: 'Enjoy the event', text: 'Track your artist on the day and rate them after the show.', tone: 'bg-sun-50 text-[#9a6200]' },
            ].map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="relative bg-white rounded-3xl border border-line p-6 shadow-card overflow-hidden">
                  <span className="absolute -right-2 -top-6 text-[7rem] font-extrabold text-ink/[0.04] leading-none select-none">{i + 1}</span>
                  <span className={`w-12 h-12 rounded-2xl grid place-items-center mb-4 ${s.tone}`}>
                    <Icon className="w-6 h-6" />
                  </span>
                  <h3 className="font-extrabold text-lg text-ink">{s.title}</h3>
                  <p className="text-ink-soft text-sm mt-1">{s.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------------- Artist CTA ---------------- */}
        <section className="bg-hero text-white rounded-4xl p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center gap-6 overflow-hidden">
          <span className="w-14 h-14 rounded-2xl glass grid place-items-center shrink-0">
            <Mic2 className="w-7 h-7" />
          </span>
          <div className="flex-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold">Are you an artist?</h2>
            <p className="text-white/75 mt-1">Join Gigzi, set your own slots and prices, and get paid straight to your UPI.</p>
          </div>
          <Button to="/artist/signup" variant="accent" size="lg">
            Join as artist <ArrowRight className="w-5 h-5" />
          </Button>
        </section>
      </div>
    </div>
  );
}
