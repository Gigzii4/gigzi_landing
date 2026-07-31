import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod } from '../utils/apiService';
import {
  Search,
  Calendar,
  Users,
  Video,
  Star,
  MapPin,
  ArrowRight,
  Sparkles,
  Package,
  Heart,
  ChevronRight,
  Play,
} from 'lucide-react';

function formatCount(n) {
  if (n == null || Number.isNaN(n)) return '0';
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function ArtistAvatar({ name, photo }) {
  const [failed, setFailed] = useState(false);
  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt=""
        className="w-full h-full object-cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#021d5c] to-[#4D55CC] text-white text-2xl font-bold">
      {(name || 'A').charAt(0).toUpperCase()}
    </div>
  );
}

export default function Home() {
  const { username, city, token } = useAuthStore();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [featuredArtists, setFeaturedArtists] = useState([]);
  const [featuredPortfolios, setFeaturedPortfolios] = useState([]);
  const [liveNow, setLiveNow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalArtists: 0,
    activeEvents: 0,
    completedBookings: 0,
  });
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  const searchHints = useMemo(() => ['Artists', 'Events', 'Makeup', 'Photography'], []);

  useEffect(() => {
    const id = setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % searchHints.length);
    }, 2800);
    return () => clearInterval(id);
  }, [searchHints.length]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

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
          getMethod('/client/booking/getFeaturedArtists?limit=6'),
          getMethod('/client/booking/getFeaturedPortfolios?limit=8'),
          getMethod('/client/booking/homeStats').catch(() => null),
          token
            ? getMethod('/client/order/getUserOrders', token).catch(() => null)
            : Promise.resolve(null),
          getMethod('/client/booking/live-now').catch(() => null),
          getMethod('/client/booking/getArtists').catch(() => null),
        ]);

      setEvents(categoriesResult.categories);
      const categoryCount =
        typeof statsRes?.data?.totalCategories === 'number'
          ? statsRes.data.totalCategories
          : categoriesResult.totalCount || categoriesResult.categories.length || 0;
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
              : artistsRes?.data?.length || 0;
      setStats((prev) => ({ ...prev, totalArtists }));

      if (portfoliosRes?.success && portfoliosRes?.data) {
        setFeaturedPortfolios(portfoliosRes.data);
      }

      if (ordersRes?.success && ordersRes?.data) {
        const list = Array.isArray(ordersRes.data) ? ordersRes.data : [];
        const completedCount = list.filter((o) => o?.status === 'completed').length;
        setStats((prev) => ({ ...prev, completedBookings: completedCount }));
      }

      const livePayload = liveRes?.data ?? (liveRes?.success === false ? null : liveRes);
      if (livePayload && (livePayload.title || livePayload.streamUrl || livePayload.url)) {
        setLiveNow(livePayload);
      } else {
        setLiveNow(null);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCategoryClick = (categoryId, categoryName) => {
    navigate(
      `/search?category=${categoryId}&categoryName=${encodeURIComponent(categoryName)}&city=${encodeURIComponent(city || '')}`
    );
  };

  const getArtistPhoto = (artist) => {
    const fromPortfolio = featuredPortfolios.find(
      (p) =>
        p.artistName === artist.name ||
        String(p.artistId) === String(artist._id || artist.id)
    );
    return (
      artist.artistProfile?.profilePhoto ||
      artist.profilePhoto ||
      artist.profilePicture ||
      artist.adharfront ||
      artist.profilePic ||
      fromPortfolio?.url ||
      null
    );
  };

  const ratingValue = (artist) =>
    artist.rating?.average ?? artist.rating ?? artist.avgRating ?? null;

  return (
    <div className="min-h-screen bg-[#F4F6FB]">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.18), transparent 40%), radial-gradient(circle at 80% 0%, rgba(167,243,208,0.15), transparent 35%)',
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 sm:pb-20">
          <div className="flex items-start justify-between gap-4 mb-8">
            <div>
              <p className="text-white/65 text-sm font-medium tracking-wide mb-1">
                {getGreeting()}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                {username || 'there'}
              </h1>
              <button
                type="button"
                onClick={() => navigate('/account/addresses')}
                className="mt-2 inline-flex items-center text-white/85 text-sm hover:text-white"
              >
                <MapPin className="w-4 h-4 mr-1.5" />
                {city || 'Choose your city'}
                <ChevronRight className="w-4 h-4 ml-0.5 opacity-70" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="w-12 h-12 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-lg font-bold shrink-0 hover:bg-white/25 transition"
              aria-label="Account"
            >
              {(username || 'U').charAt(0).toUpperCase()}
            </button>
          </div>

          {/* Search */}
          <button
            type="button"
            onClick={() => navigate('/search')}
            className="w-full max-w-2xl bg-white rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 shadow-2xl shadow-black/20 flex items-center text-left group"
          >
            <div className="bg-gradient-to-br from-[#021d5c] to-[#4D55CC] w-11 h-11 rounded-xl flex items-center justify-center mr-3.5 shrink-0">
              <Search className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-gray-400 text-xs mb-0.5">Find talent near you</p>
              <p className="text-gray-900 font-semibold truncate">
                Search {searchHints[placeholderIndex]}…
              </p>
            </div>
            <span className="hidden sm:inline-flex items-center text-[#021d5c] text-sm font-semibold ml-3 group-hover:translate-x-0.5 transition">
              Explore
              <ArrowRight className="w-4 h-4 ml-1" />
            </span>
          </button>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Stats overlap */}
        <div className="-mt-8 relative z-10 grid grid-cols-3 gap-3 sm:gap-4 mb-8">
          {[
            {
              icon: Users,
              value: formatCount(stats.totalArtists),
              label: 'Artists',
              onClick: () => setActiveTab('artists'),
            },
            {
              icon: Calendar,
              value: formatCount(stats.activeEvents),
              label: 'Categories',
              onClick: () => setActiveTab('events'),
            },
            {
              icon: Package,
              value: formatCount(stats.completedBookings),
              label: 'My bookings',
              onClick: () => navigate('/orders'),
            },
          ].map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={stat.onClick}
              className="bg-white rounded-2xl p-3.5 sm:p-5 shadow-lg shadow-[#021d5c]/8 border border-[#EEF0F6] text-left hover:shadow-xl hover:-translate-y-0.5 transition"
            >
              <stat.icon className="w-5 h-5 text-[#021d5c] mb-2 opacity-80" />
              <p className="text-xl sm:text-2xl font-bold text-[#021d5c]">{stat.value}</p>
              <p className="text-[11px] sm:text-xs text-gray-500 font-medium mt-0.5">
                {stat.label}
              </p>
            </button>
          ))}
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
          {[
            { label: 'Book artist', icon: Sparkles, path: '/search', tone: 'from-[#021d5c] to-[#4D55CC]' },
            { label: 'My orders', icon: Package, path: '/orders', tone: 'from-[#0f766e] to-[#14b8a6]' },
            { label: 'Support', icon: Heart, path: '/support', tone: 'from-[#0e7490] to-[#22d3ee]' },
            { label: 'Account', icon: Calendar, path: '/account', tone: 'from-[#1e3a8a] to-[#6366f1]' },
          ].map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.path)}
              className="flex items-center gap-3 bg-white rounded-2xl p-3.5 border border-[#EEF0F6] shadow-sm hover:shadow-md transition text-left"
            >
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.tone} flex items-center justify-center shrink-0`}
              >
                <action.icon className="w-5 h-5 text-white" />
              </div>
              <span className="text-sm font-semibold text-gray-800">{action.label}</span>
            </button>
          ))}
        </div>

        {/* Live now */}
        {liveNow ? (
          <button
            type="button"
            onClick={() => {
              const url = liveNow.streamUrl || liveNow.url || liveNow.link;
              if (url) window.open(url, '_blank', 'noopener,noreferrer');
            }}
            className="w-full mb-10 rounded-3xl overflow-hidden bg-gradient-to-r from-[#7f1d1d] to-[#b91c1c] text-white p-5 sm:p-6 flex items-center justify-between gap-4 shadow-lg hover:opacity-95 transition text-left"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <Play className="w-5 h-5 fill-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white text-red-700 text-[10px] font-bold uppercase tracking-wide">
                    Live
                  </span>
                  <span className="text-white/70 text-xs">Happening now</span>
                </div>
                <p className="font-bold text-lg truncate">
                  {liveNow.title || liveNow.name || 'Live on Gigzi'}
                </p>
                {liveNow.description ? (
                  <p className="text-white/75 text-sm truncate mt-0.5">{liveNow.description}</p>
                ) : null}
              </div>
            </div>
            <ArrowRight className="w-5 h-5 shrink-0 opacity-80" />
          </button>
        ) : null}

        {/* Tabs */}
        <div className="bg-white rounded-2xl p-1.5 shadow-sm border border-[#EEF0F6] flex gap-1.5 mb-8 sticky top-16 z-20">
          {[
            { id: 'events', label: 'Categories', icon: Calendar },
            { id: 'artists', label: 'Artists', icon: Users },
            { id: 'shows', label: 'Spotlight', icon: Video },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2.5 sm:py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition ${
                activeTab === tab.id
                  ? 'bg-[#021d5c] text-white shadow'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden xs:inline sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Categories */}
        {activeTab === 'events' && (
          <div className="pb-14">
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#021d5c]">Event categories</h2>
                <p className="text-gray-500 text-sm mt-1">Pick a vibe, find the right artist</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="text-[#4D55CC] font-semibold text-sm inline-flex items-center"
              >
                View all
                <ArrowRight className="w-4 h-4 ml-1" />
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="bg-white/80 animate-pulse rounded-2xl h-44 border border-[#EEF0F6]" />
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#EEF0F6] p-10 text-center">
                <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600 font-medium">No categories yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {events.map((event) => (
                  <CategoryCard
                    key={event._id}
                    event={event}
                    onClick={() => handleCategoryClick(event._id, event.name)}
                  />
                ))}
              </div>
            )}

            {/* Featured preview under categories */}
            {featuredArtists.length > 0 && (
              <div className="mt-12">
                <div className="flex items-end justify-between mb-5">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#021d5c]">Featured artists</h2>
                    <p className="text-gray-500 text-sm mt-1">Top picks based on ratings & bookings</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('artists')}
                    className="text-[#4D55CC] font-semibold text-sm inline-flex items-center"
                  >
                    See more
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {featuredArtists.slice(0, 3).map((artist) => (
                    <ArtistCard
                      key={artist._id || artist.id}
                      artist={artist}
                      photo={getArtistPhoto(artist)}
                      rating={ratingValue(artist)}
                      onClick={() => navigate(`/artist/${artist._id || artist.id}`)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Artists tab */}
        {activeTab === 'artists' && (
          <div className="pb-14">
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#021d5c]">Trending artists</h2>
                <p className="text-gray-500 text-sm mt-1">
                  {stats.totalArtists > 0
                    ? `${formatCount(stats.totalArtists)} artists on Gigzi`
                    : 'Discover talent near you'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="bg-[#021d5c] text-white px-4 py-2 rounded-full text-sm font-semibold hover:opacity-90"
              >
                Browse all
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="bg-white animate-pulse rounded-3xl h-64 border border-[#EEF0F6]" />
                ))}
              </div>
            ) : featuredArtists.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No artists to show yet"
                actionLabel="Search artists"
                onAction={() => navigate('/search')}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {featuredArtists.map((artist) => (
                  <ArtistCard
                    key={artist._id || artist.id}
                    artist={artist}
                    photo={getArtistPhoto(artist)}
                    rating={ratingValue(artist)}
                    onClick={() => navigate(`/artist/${artist._id || artist.id}`)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Spotlight / portfolios */}
        {activeTab === 'shows' && (
          <div className="pb-14">
            <div className="mb-5">
              <h2 className="text-xl sm:text-2xl font-bold text-[#021d5c]">Spotlight</h2>
              <p className="text-gray-500 text-sm mt-1">Recent work from Gigzi artists</p>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="aspect-[3/4] bg-white animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : featuredPortfolios.length === 0 ? (
              <EmptyState
                icon={Video}
                title="Spotlight coming soon"
                subtitle="Artist portfolios will appear here as they go live."
                actionLabel="Browse categories"
                onAction={() => setActiveTab('events')}
              />
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {featuredPortfolios.map((item, idx) => (
                  <button
                    key={item._id || idx}
                    type="button"
                    onClick={() => {
                      if (item.artistId) navigate(`/artist/${item.artistId}`);
                      else setActiveTab('artists');
                    }}
                    className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#021d5c] shadow-sm hover:shadow-lg transition"
                  >
                    {item.url ? (
                      <img
                        src={item.url}
                        alt={item.artistName || 'Portfolio'}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-3 text-left">
                      <p className="text-white font-semibold text-sm truncate">
                        {item.artistName || 'Artist'}
                      </p>
                      {item.city ? (
                        <p className="text-white/70 text-xs truncate">{item.city}</p>
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryCard({ event, onClick }) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasImage = Boolean(event?.image) && !imgFailed;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group bg-white rounded-2xl overflow-hidden border border-[#EEF0F6] shadow-sm hover:shadow-md hover:border-[#c7d2fe] hover:-translate-y-0.5 transition text-left"
    >
      <div className="relative h-32 sm:h-36 bg-[#EEF0F6] overflow-hidden">
        {hasImage ? (
          <img
            src={event.image}
            alt={event.name || 'Category'}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
            onError={() => setImgFailed(true)}
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#021d5c] to-[#4D55CC]">
            <Calendar className="w-10 h-10 text-white/90" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        <div className="absolute top-2.5 right-2.5 bg-white/95 rounded-full px-2 py-0.5 flex items-center shadow-sm">
          <Sparkles className="w-3 h-3 text-rose-500 mr-1" />
          <span className="text-[10px] font-bold text-gray-800">Hot</span>
        </div>
      </div>
      <div className="p-3 sm:p-3.5">
        <p className="text-sm font-semibold text-gray-900 group-hover:text-[#021d5c] line-clamp-2">
          {event.name}
        </p>
        <p className="text-gray-500 text-xs mt-1 line-clamp-1">
          Discover artists for this category
        </p>
      </div>
    </button>
  );
}

function ArtistCard({ artist, photo, rating, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-white rounded-3xl overflow-hidden border border-[#EEF0F6] shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition text-left w-full"
    >
      <div className="h-44 sm:h-48 relative bg-[#EEF0F6]">
        <ArtistAvatar name={artist.name} photo={photo} />
        {artist.isVerified ? (
          <div className="absolute top-3 right-3 bg-white/95 backdrop-blur rounded-full px-2.5 py-1 flex items-center shadow">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500 mr-1" />
            <span className="text-[10px] font-bold text-gray-800 uppercase">Verified</span>
          </div>
        ) : null}
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="font-bold text-lg text-gray-900 truncate">{artist.name}</h3>
        <div className="flex items-center text-gray-500 text-sm mt-1 mb-3">
          <MapPin className="w-3.5 h-3.5 mr-1 shrink-0" />
          <span className="truncate">{artist.city || 'India'}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400 mr-1" />
            <span className="font-bold text-gray-900">
              {rating != null && rating !== '' ? Number(rating).toFixed(1) : '—'}
            </span>
            {(artist.reviews || artist.rating?.count) != null ? (
              <span className="text-gray-400 text-xs ml-1">
                ({artist.reviews || artist.rating?.count})
              </span>
            ) : null}
          </div>
          <span className="bg-[#021d5c] text-white px-3.5 py-1.5 rounded-full text-xs font-bold">
            View
          </span>
        </div>
      </div>
    </button>
  );
}

function EmptyState({ icon: Icon, title, subtitle, actionLabel, onAction }) {
  return (
    <div className="bg-white rounded-3xl border border-[#EEF0F6] p-12 text-center">
      <div className="w-16 h-16 rounded-full bg-[#F3F5FB] flex items-center justify-center mx-auto mb-4">
        <Icon className="w-8 h-8 text-gray-300" />
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-1">{title}</h3>
      {subtitle ? <p className="text-gray-500 text-sm mb-5 max-w-sm mx-auto">{subtitle}</p> : null}
      {actionLabel ? (
        <button
          type="button"
          onClick={onAction}
          className="bg-[#021d5c] text-white px-5 py-2.5 rounded-full text-sm font-semibold hover:opacity-90"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
