import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { getMethod } from '../utils/apiService';
import PageLoader, { InlineLoader } from '../components/PageLoader';
import {
  Star,
  MapPin,
  Calendar,
  ArrowLeft,
  CheckCircle,
  Sparkles,
  Clock,
} from 'lucide-react';

function getInitials(name) {
  if (!name) return 'A';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.charAt(0).toUpperCase();
}

function getArtistPhoto(artist) {
  return (
    artist?.artistProfile?.profilePhoto ||
    artist?.profilePic ||
    artist?.profilePicture ||
    artist?.adharfront ||
    null
  );
}

function formatSlotDate(value) {
  if (!value) return 'Date TBA';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function slotLabel() {
  return 'Full day';
}

function portfolioImage(item) {
  return item?.media?.[0]?.url || item?.url || item?.image || null;
}

function categoryIdOf(cat) {
  if (!cat) return '';
  if (typeof cat === 'string') return cat;
  return String(cat._id || cat.id || '');
}

export default function ArtistProfile() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const categoryFromUrl = searchParams.get('category') || '';
  const categoryNameFromUrl = searchParams.get('categoryName') || '';

  const [artist, setArtist] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(categoryFromUrl);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    setSelectedCategoryId(categoryFromUrl);
  }, [categoryFromUrl]);

  useEffect(() => {
    if (!id || id === 'dashboard' || id === 'portfolio' || id === 'slots' || id === 'wallet') {
      setLoading(false);
      setError('Invalid artist');
      return;
    }

    let cancelled = false;

    const fetchArtist = async () => {
      try {
        setLoading(true);
        setError(null);
        setPhotoFailed(false);

        const artistRes = await getMethod(`/client/booking/getArtistsByid/${id}`);
        if (cancelled) return;

        const data = artistRes?.data || (artistRes?.success === false ? null : artistRes);
        if (!data || artistRes?.success === false) {
          setArtist(null);
          setError(artistRes?.message || 'Artist not found');
        } else {
          setArtist(data);
          // Keep URL category if valid; otherwise first category
          const cats = data.eventcategories || [];
          const urlOk =
            categoryFromUrl &&
            cats.some((c) => String(categoryIdOf(c)) === String(categoryFromUrl));
          if (urlOk) {
            setSelectedCategoryId(categoryFromUrl);
          } else if (!categoryFromUrl && cats[0]) {
            setSelectedCategoryId(categoryIdOf(cats[0]));
          } else if (categoryFromUrl) {
            // Keep URL category even if not in list yet (booking will still use it)
            setSelectedCategoryId(categoryFromUrl);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Error fetching artist:', err);
          setArtist(null);
          setError(err?.message || 'Failed to load artist');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const fetchSlots = async () => {
      try {
        setSlotsLoading(true);
        const slotsRes = await getMethod(`/client/booking/getArtistSlots/${id}`);
        if (cancelled) return;
        const list = Array.isArray(slotsRes?.data)
          ? slotsRes.data
          : Array.isArray(slotsRes)
            ? slotsRes
            : [];
        setSlots(list);
      } catch (err) {
        console.error('Error fetching slots:', err);
        if (!cancelled) setSlots([]);
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    };

    fetchArtist();
    fetchSlots();

    return () => {
      cancelled = true;
    };
  }, [id, categoryFromUrl]);

  const photo = useMemo(() => getArtistPhoto(artist), [artist]);

  const categoryOptions = useMemo(() => {
    const list = artist?.eventcategories || [];
    return list
      .map((cat) => {
        if (typeof cat === 'string') return { _id: cat, name: cat, fees: null };
        return {
          _id: categoryIdOf(cat),
          name: cat?.name || 'Category',
          fees: cat?.fees ?? null,
        };
      })
      .filter((c) => c._id);
  }, [artist]);

  const selectedCategory = useMemo(() => {
    if (!selectedCategoryId) return categoryOptions[0] || null;
    return (
      categoryOptions.find((c) => String(c._id) === String(selectedCategoryId)) ||
      (selectedCategoryId
        ? { _id: selectedCategoryId, name: categoryNameFromUrl || 'Selected category', fees: null }
        : null)
    );
  }, [categoryOptions, selectedCategoryId, categoryNameFromUrl]);

  const portfolio = useMemo(() => {
    const list = Array.isArray(artist?.portfolio) ? artist.portfolio : [];
    return list.filter((item) => portfolioImage(item));
  }, [artist]);

  const ratingValue = (() => {
    const raw = artist?.rating?.average ?? artist?.rating;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n.toFixed(1) : null;
  })();

  const handleBookNow = () => {
    if (!selectedSlot) {
      alert('Please select a slot');
      return;
    }
    const cat =
      selectedCategoryId ||
      selectedCategory?._id ||
      categoryFromUrl ||
      categoryOptions[0]?._id ||
      '';
    const qs = new URLSearchParams({ slotId: selectedSlot._id });
    if (cat) qs.set('category', String(cat));
    if (selectedCategory?.name) qs.set('categoryName', selectedCategory.name);
    navigate(`/booking/${id}?${qs.toString()}`);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-3xl border border-[#EEF0F6] overflow-hidden">
          <PageLoader label="Loading artist…" />
        </div>
      </div>
    );
  }

  if (!artist) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Artist not found</h2>
        <p className="text-gray-500 mb-6">{error || 'This profile may have been removed.'}</p>
        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="bg-[#021d5c] text-white px-5 py-2.5 rounded-full font-semibold"
          >
            Go back
          </button>
          <Link to="/home" className="bg-white border border-gray-200 px-5 py-2.5 rounded-full font-semibold">
            Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-4">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex items-center text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        Back
      </button>

      <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm overflow-hidden">
        <div className="h-28 sm:h-36 bg-gradient-to-br from-[#021d5c] to-[#4D55CC]" />
        <div className="px-5 sm:px-6 pb-5 -mt-10 relative">
          <div className="flex items-end gap-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white shadow-md overflow-hidden bg-[#EEF0F6] shrink-0">
              {photo && !photoFailed ? (
                <img
                  src={photo}
                  alt={artist.name}
                  className="w-full h-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-[#021d5c] bg-gradient-to-br from-blue-50 to-indigo-100">
                  {getInitials(artist.name)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 pb-1">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
                {artist.name}
              </h1>
              {(artist.city || artist.artistProfile?.city) && (
                <p className="flex items-center text-gray-500 text-sm mt-1">
                  <MapPin className="w-3.5 h-3.5 mr-1 shrink-0" />
                  {artist.city || artist.artistProfile?.city}
                </p>
              )}
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                <span className="inline-flex items-center text-sm font-semibold text-gray-800">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400 mr-1" />
                  {ratingValue || 'New'}
                </span>
                {categoryNameFromUrl || selectedCategory?.name ? (
                  <span className="inline-flex items-center text-xs font-semibold bg-[#F3F5FB] text-[#021d5c] px-2.5 py-1 rounded-full">
                    <Sparkles className="w-3 h-3 mr-1" />
                    Booking: {categoryNameFromUrl || selectedCategory?.name}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {categoryOptions.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                Event category
              </p>
              <div className="flex flex-wrap gap-2">
                {categoryOptions.map((cat) => {
                  const active = String(selectedCategoryId) === String(cat._id);
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat._id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        active
                          ? 'bg-[#021d5c] text-white border-[#021d5c]'
                          : 'bg-blue-50 text-[#4D55CC] border-transparent hover:border-[#c7d2fe]'
                      }`}
                    >
                      {cat.name}
                      {cat.fees != null ? ` · ₹${Number(cat.fees).toLocaleString('en-IN')}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(artist.bio || artist.artistProfile?.bio) && (
            <div className="mt-5 pt-5 border-t border-[#EEF0F6]">
              <h2 className="text-sm font-bold text-[#021d5c] uppercase tracking-wide mb-2">
                About
              </h2>
              <p className="text-gray-600 text-sm leading-relaxed">
                {artist.bio || artist.artistProfile?.bio}
              </p>
            </div>
          )}
        </div>
      </div>

      {portfolio.length > 0 && (
        <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-5 sm:p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Portfolio</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {portfolio.map((item) => {
              const img = portfolioImage(item);
              return (
                <button
                  key={item._id || img}
                  type="button"
                  onClick={() => setLightbox(img)}
                  className="aspect-square rounded-2xl overflow-hidden bg-[#EEF0F6] hover:opacity-95 transition"
                >
                  <img src={img} alt={item.title || 'Work'} className="w-full h-full object-cover" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-5 sm:p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-1">Available slots</h2>
        <p className="text-gray-500 text-sm mb-4">Pick a date to continue booking</p>

        {slotsLoading ? (
          <div className="py-8 flex justify-center">
            <InlineLoader label="Loading slots…" />
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-2xl bg-[#F7F8FC] border border-[#EEF0F6] p-6 text-center">
            <Calendar className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-600 text-sm font-medium">No available slots right now</p>
            <p className="text-gray-400 text-xs mt-1">Check back later or browse other artists</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            {slots.map((slot) => {
              const selected = selectedSlot?._id === slot._id;
              return (
                <button
                  key={slot._id}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className={`p-4 border-2 rounded-2xl text-left transition ${
                    selected
                      ? 'border-[#4D55CC] bg-blue-50'
                      : 'border-[#EEF0F6] hover:border-[#c7d2fe]'
                  }`}
                >
                  <div className="flex items-center mb-1.5">
                    <Calendar className="w-4 h-4 mr-2 text-[#4D55CC]" />
                    <span className="font-semibold text-gray-900 text-sm">
                      {formatSlotDate(slot.Date || slot.date)}
                    </span>
                  </div>
                  <div className="flex items-center text-gray-500 text-xs">
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    {slotLabel(slot)}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={handleBookNow}
          disabled={!selectedSlot || slotsLoading}
          className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3.5 rounded-full font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <CheckCircle className="w-5 h-5" />
          Continue to book
          {selectedCategory?.name ? ` · ${selectedCategory.name}` : ''}
        </button>
      </div>

      {lightbox ? (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
          role="presentation"
        >
          <img
            src={lightbox}
            alt=""
            className="max-h-[90vh] max-w-full rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}
