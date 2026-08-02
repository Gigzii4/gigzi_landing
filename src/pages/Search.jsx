import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { getMethod } from '../utils/apiService';
import { useAuthStore } from '../store/authStore';
import { enrichArtistsWithSlots } from '../utils/artistSlots';
import PageLoader from '../components/PageLoader';
import {
  Search as SearchIcon,
  MapPin,
  Star,
  ArrowLeft,
  X,
  SlidersHorizontal,
  Users,
  Sparkles,
  ChevronDown,
  Calendar,
} from 'lucide-react';

const CITIES = ['Mumbai', 'Pune', 'Delhi', 'Bangalore'];

const SORT_OPTIONS = [
  { id: 'default', label: 'Available first' },
  { id: 'name', label: 'Name A–Z' },
  { id: 'rating', label: 'Top rated' },
];

function formatNextDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function hasSlots(artist) {
  return (
    artist?.hasAvailableSlots === true ||
    (typeof artist?.availableSlotsCount === 'number' && artist.availableSlotsCount > 0)
  );
}

function sortByAvailability(a, b) {
  const aHas = hasSlots(a);
  const bHas = hasSlots(b);
  if (aHas !== bHas) return aHas ? -1 : 1;
  if (aHas && bHas) {
    const aNext = a?.nextAvailableDate
      ? new Date(a.nextAvailableDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    const bNext = b?.nextAvailableDate
      ? new Date(b.nextAvailableDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    if (aNext !== bNext) return aNext - bNext;
    return (b?.availableSlotsCount || 0) - (a?.availableSlotsCount || 0);
  }
  return 0;
}

function getArtistPhoto(artist) {
  return (
    artist?.artistProfile?.profilePhoto ||
    artist?.profilePic ||
    artist?.profilePicture ||
    artist?.adharfront ||
    artist?.photo ||
    null
  );
}

function getArtistRating(artist) {
  const raw = artist?.rating?.average ?? artist?.rating ?? artist?.avgRating;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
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
        loading="lazy"
      />
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#021d5c] to-[#4D55CC] text-white text-lg font-bold">
      {(name || 'A').charAt(0).toUpperCase()}
    </div>
  );
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { city: userCity } = useAuthStore();

  const categoryId = searchParams.get('category') || '';
  const categoryName = searchParams.get('categoryName') || '';
  const cityFromUrl = searchParams.get('city') || '';

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [artists, setArtists] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCity, setSelectedCity] = useState(cityFromUrl || userCity || '');
  const [selectedCategory, setSelectedCategory] = useState(categoryId);
  const [sortBy, setSortBy] = useState('default');
  const [showCityMenu, setShowCityMenu] = useState(false);
  const [showSortMenu, setShowSortMenu] = useState(false);
  const debounceRef = useRef(null);

  const activeCategoryName = useMemo(() => {
    if (categoryName && selectedCategory === categoryId) return categoryName;
    const match = categories.find((c) => c._id === selectedCategory);
    return match?.name || categoryName || 'All artists';
  }, [categories, selectedCategory, categoryId, categoryName]);

  const activeCategoryImage = useMemo(() => {
    const match = categories.find((c) => c._id === selectedCategory);
    return match?.image || null;
  }, [categories, selectedCategory]);

  // Sync URL → state when landing from home
  useEffect(() => {
    setSelectedCategory(categoryId);
    if (cityFromUrl) setSelectedCity(cityFromUrl);
  }, [categoryId, cityFromUrl]);

  // Debounce search typing
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchQuery(searchInput.trim()), 350);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  // Keep URL in sync with filters (shareable)
  useEffect(() => {
    const next = new URLSearchParams();
    if (selectedCategory) next.set('category', selectedCategory);
    if (activeCategoryName && selectedCategory) next.set('categoryName', activeCategoryName);
    if (selectedCity) next.set('city', selectedCity);
    setSearchParams(next, { replace: true });
  }, [selectedCategory, selectedCity, activeCategoryName, setSearchParams]);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const first = await getMethod('/admin/eventCat/getEventCategories?limit=all').catch(
          () => getMethod('/admin/eventCat/getEventCategories')
        );
        let list = Array.isArray(first?.data) ? [...first.data] : [];
        const totalPages = first?.totalPages || 1;
        if (totalPages > 1) {
          for (let page = 2; page <= totalPages; page++) {
            const pageRes = await getMethod(
              `/admin/eventCat/getEventCategories?page=${page}`
            ).catch(() => null);
            if (pageRes?.data?.length) list = [...list, ...pageRes.data];
          }
        }
        setCategories(list);
      } catch (e) {
        console.error(e);
      }
    };
    loadCategories();
  }, []);

  const fetchArtists = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (selectedCategory) params.category = selectedCategory;
      if (selectedCity) params.city = selectedCity;

      const response = await getMethod('/client/booking/getArtists', null, params);
      const list =
        response?.success && response?.data
          ? Array.isArray(response.data)
            ? response.data
            : []
          : [];
      const withSlots = await enrichArtistsWithSlots(list, getMethod);
      setArtists(withSlots);
    } catch (error) {
      console.error('Error fetching artists:', error);
      setArtists([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedCity]);

  useEffect(() => {
    fetchArtists();
  }, [fetchArtists]);

  const filteredArtists = useMemo(() => {
    let list = [...artists];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (a) =>
          a?.name?.toLowerCase().includes(q) ||
          a?.city?.toLowerCase().includes(q) ||
          a?.bio?.toLowerCase().includes(q) ||
          a?.eventcategories?.some((c) => c?.name?.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'name') {
      list.sort((a, b) => (a?.name || '').localeCompare(b?.name || ''));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => (getArtistRating(b) || 0) - (getArtistRating(a) || 0));
    } else {
      list.sort(sortByAvailability);
    }

    return list;
  }, [artists, searchQuery, sortBy]);

  const clearFilters = () => {
    setSelectedCategory('');
    setSelectedCity('');
    setSearchInput('');
    setSearchQuery('');
    setSortBy('default');
  };

  const hasActiveFilters = Boolean(selectedCategory || selectedCity || searchQuery);

  return (
    <div className="min-h-screen bg-[#F4F6FB]">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] text-white">
        {activeCategoryImage ? (
          <div className="absolute inset-0 opacity-25">
            <img
              src={activeCategoryImage}
              alt=""
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#021d5c]/90 via-[#06328c]/85 to-[#3d4db8]/80" />
          </div>
        ) : null}

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-14 sm:pb-16">
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-10 h-10 rounded-full bg-white/15 border border-white/20 flex items-center justify-center hover:bg-white/25 transition"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="text-center flex-1 px-4">
              <p className="text-white/60 text-xs uppercase tracking-wider font-medium mb-1">
                Browse talent
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {activeCategoryName}
              </h1>
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowSortMenu((v) => !v);
                  setShowCityMenu(false);
                }}
                className="w-10 h-10 rounded-full bg-white/15 border border-white/20 flex items-center justify-center hover:bg-white/25 transition"
                aria-label="Sort"
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
              {showSortMenu ? (
                <div className="absolute right-0 mt-2 w-44 bg-white rounded-2xl shadow-xl border border-[#EEF0F6] py-2 z-30 text-left">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSortBy(opt.id);
                        setShowSortMenu(false);
                      }}
                      className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-50 ${
                        sortBy === opt.id
                          ? 'text-[#021d5c] font-semibold'
                          : 'text-gray-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 mb-5 max-w-md">
            <div className="bg-white/12 border border-white/15 rounded-2xl p-4 backdrop-blur-sm">
              <div className="flex items-center text-white/70 text-xs mb-1">
                <Users className="w-3.5 h-3.5 mr-1.5" />
                Total artists
              </div>
              <p className="text-2xl font-bold">{artists.length}</p>
            </div>
            <div className="bg-white/12 border border-white/15 rounded-2xl p-4 backdrop-blur-sm">
              <div className="flex items-center text-white/70 text-xs mb-1">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Showing
              </div>
              <p className="text-2xl font-bold">{filteredArtists.length}</p>
            </div>
          </div>

          {/* City + Search */}
          <div className="grid sm:grid-cols-[220px_1fr] gap-3 max-w-3xl">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowCityMenu((v) => !v);
                  setShowSortMenu(false);
                }}
                className="w-full bg-white rounded-2xl px-4 py-3.5 flex items-center text-left shadow-xl"
              >
                <div className="w-10 h-10 rounded-xl bg-[#4D55CC]/10 flex items-center justify-center mr-3 shrink-0">
                  <MapPin className="w-5 h-5 text-[#4D55CC]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-gray-400 text-[11px] font-medium">Location</p>
                  <p className="text-gray-900 font-bold text-sm truncate">
                    {selectedCity || 'All cities'}
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-[#4D55CC] shrink-0" />
              </button>
              {showCityMenu ? (
                <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-[#EEF0F6] py-2 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCity('');
                      setShowCityMenu(false);
                    }}
                    className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-50 ${
                      !selectedCity ? 'text-[#021d5c] font-semibold' : 'text-gray-700'
                    }`}
                  >
                    All cities
                  </button>
                  {CITIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setSelectedCity(c);
                        setShowCityMenu(false);
                      }}
                      className={`w-full px-4 py-2.5 text-sm text-left hover:bg-gray-50 ${
                        selectedCity === c
                          ? 'text-[#021d5c] font-semibold'
                          : 'text-gray-700'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="bg-white rounded-2xl px-4 py-3.5 flex items-center shadow-xl">
              <div className="w-10 h-10 rounded-xl bg-[#021d5c] flex items-center justify-center mr-3 shrink-0">
                <SearchIcon className="w-5 h-5 text-white" />
              </div>
              <input
                type="text"
                placeholder="Search by name or specialty…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="flex-1 text-gray-900 outline-none bg-transparent placeholder:text-gray-400 text-sm sm:text-base"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="p-1 text-gray-400 hover:text-gray-600"
                  aria-label="Clear search"
                >
                  <X className="w-5 h-5" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-5 relative z-10 pb-16">
        {/* Category chips */}
        <div className="bg-white rounded-2xl border border-[#EEF0F6] shadow-sm p-3 mb-6 overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition whitespace-nowrap ${
                !selectedCategory
                  ? 'bg-[#021d5c] text-white'
                  : 'bg-[#F3F5FB] text-gray-700 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat._id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-semibold transition whitespace-nowrap ${
                  selectedCategory === cat._id
                    ? 'bg-[#021d5c] text-white'
                    : 'bg-[#F3F5FB] text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat.image ? (
                  <img
                    src={cat.image}
                    alt=""
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : null}
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Active filter pills */}
        {hasActiveFilters ? (
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {selectedCategory ? (
              <span className="inline-flex items-center gap-1.5 bg-white border border-[#EEF0F6] rounded-full px-3 py-1.5 text-xs font-semibold text-[#021d5c]">
                {activeCategoryName}
                <button type="button" onClick={() => setSelectedCategory('')} aria-label="Clear category">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ) : null}
            {selectedCity ? (
              <span className="inline-flex items-center gap-1.5 bg-white border border-[#EEF0F6] rounded-full px-3 py-1.5 text-xs font-semibold text-[#021d5c]">
                <MapPin className="w-3 h-3" />
                {selectedCity}
                <button type="button" onClick={() => setSelectedCity('')} aria-label="Clear city">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ) : null}
            {searchQuery ? (
              <span className="inline-flex items-center gap-1.5 bg-white border border-[#EEF0F6] rounded-full px-3 py-1.5 text-xs font-semibold text-[#021d5c]">
                “{searchQuery}”
                <button type="button" onClick={() => setSearchInput('')} aria-label="Clear query">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ) : null}
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#4D55CC] hover:underline ml-1"
            >
              Clear all
            </button>
          </div>
        ) : null}

        {/* Results */}
        {loading ? (
          <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm">
            <PageLoader label="Finding artists…" />
          </div>
        ) : filteredArtists.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#EEF0F6] p-12 text-center shadow-sm">
            <div className="w-16 h-16 rounded-full bg-[#F3F5FB] flex items-center justify-center mx-auto mb-4">
              <SearchIcon className="w-8 h-8 text-gray-300" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No artists found</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-sm mx-auto">
              Try another city, category, or clear filters to see more talent on Gigzi.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <button
                type="button"
                onClick={clearFilters}
                className="bg-[#021d5c] text-white px-5 py-2.5 rounded-full text-sm font-semibold hover:opacity-90"
              >
                Clear filters
              </button>
              <Link
                to="/home"
                className="bg-white border border-gray-200 text-gray-800 px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-gray-50"
              >
                Back to home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredArtists.map((artist) => {
              const photo = getArtistPhoto(artist);
              const rating = getArtistRating(artist);
              const specialties =
                artist.eventcategories?.map((c) => c.name).filter(Boolean) ||
                artist.specialties ||
                [];

              return (
                <button
                  key={artist._id || artist.id}
                  type="button"
                  onClick={() => {
                    const id = artist._id || artist.id;
                    const qs = new URLSearchParams();
                    if (selectedCategory) qs.set('category', String(selectedCategory));
                    if (activeCategoryName && activeCategoryName !== 'All artists') {
                      qs.set('categoryName', activeCategoryName);
                    }
                    const q = qs.toString();
                    navigate(`/artist/${id}${q ? `?${q}` : ''}`);
                  }}
                  className="group flex items-center gap-3 bg-white rounded-2xl border border-[#EEF0F6] shadow-sm hover:shadow-md hover:border-[#c7d2fe] transition text-left w-full p-2.5 pr-3"
                >
                  <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-xl overflow-hidden bg-[#EEF0F6]">
                    <ArtistAvatar name={artist.name} photo={photo} />
                    {artist.isVerified ? (
                      <div className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-white flex items-center justify-center shadow">
                        <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                      </div>
                    ) : null}
                  </div>

                  <div className="flex-1 min-w-0 py-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-sm sm:text-[15px] text-gray-900 truncate">
                        {artist.name}
                      </h3>
                      <div className="flex items-center shrink-0 text-xs font-bold text-gray-800">
                        <Star className="w-3 h-3 text-amber-400 fill-amber-400 mr-0.5" />
                        {rating != null ? rating.toFixed(1) : '—'}
                      </div>
                    </div>

                    {artist.city ? (
                      <p className="flex items-center text-gray-500 text-xs mt-0.5 truncate">
                        <MapPin className="w-3 h-3 mr-1 shrink-0" />
                        {artist.city}
                      </p>
                    ) : null}

                    {specialties.length > 0 ? (
                      <p className="text-gray-400 text-[11px] mt-1 line-clamp-1">
                        {specialties.slice(0, 2).join(' · ')}
                      </p>
                    ) : null}

                    {hasSlots(artist) ? (
                      <p className="inline-flex items-center mt-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full w-fit">
                        <Calendar className="w-3 h-3 mr-1" />
                        {artist.availableSlotsCount || 0} slot
                        {(artist.availableSlotsCount || 0) === 1 ? '' : 's'} available
                        {formatNextDate(artist.nextAvailableDate)
                          ? ` · from ${formatNextDate(artist.nextAvailableDate)}`
                          : ''}
                      </p>
                    ) : (
                      <p className="inline-flex items-center mt-1.5 text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full w-fit">
                        <Calendar className="w-3 h-3 mr-1" />
                        No slots available
                      </p>
                    )}
                  </div>

                  <span className="hidden sm:inline-flex shrink-0 bg-[#021d5c] text-white px-3 py-1.5 rounded-full text-[11px] font-bold group-hover:opacity-90">
                    View
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Click-away for menus */}
      {showCityMenu || showSortMenu ? (
        <button
          type="button"
          className="fixed inset-0 z-20 cursor-default"
          aria-label="Close menus"
          onClick={() => {
            setShowCityMenu(false);
            setShowSortMenu(false);
          }}
        />
      ) : null}
    </div>
  );
}
