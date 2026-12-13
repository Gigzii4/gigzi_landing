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
  Play,
  X,
} from 'lucide-react';
import ArtistReviews from './artistProfile/ArtistReviews';
import { Badge, PhotoOrInitials } from '../components/ui/kit';


// Never fall back to `adharfront` — that is the artist's Aadhaar card image.
function getArtistPhoto(artist) {
  return (
    artist?.artistProfile?.profilePhoto ||
    artist?.profilePhoto ||
    artist?.profilePic ||
    artist?.profilePicture ||
    null
  );
}

/** Slots are bookable from tomorrow onwards and only if not already booked. */
function startOfTomorrow() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  return d;
}

function isSlotBooked(slot) {
  return slot?.isBooked === true || slot?.status === 'BOOKED' || slot?.status === 'UNAVAILABLE';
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

/** First media item of a portfolio entry as { url, isVideo }. */
function portfolioMedia(item) {
  const m = item?.media?.[0];
  const url = m?.url || item?.url || item?.image || null;
  if (!url) return null;
  const isVideo = m?.mediaType === 'video' || item?.mediaType === 'video' || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url);
  return { url, isVideo };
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
  const [lightbox, setLightbox] = useState(null); // { url, isVideo }
  const [reviewStats, setReviewStats] = useState({ average: 0, total: 0 });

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
        const from = startOfTomorrow().getTime();
        setSlots(
          list
            .filter((s) => {
              const t = new Date(s.Date || s.date).getTime();
              return Number.isFinite(t) && t >= from;
            })
            .sort((a, b) => new Date(a.Date || a.date) - new Date(b.Date || b.date))
        );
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
    return list.map((item) => ({ item, media: portfolioMedia(item) })).filter((p) => p.media);
  }, [artist]);

  const availableCount = slots.filter((s) => !isSlotBooked(s)).length;

  const ratingValue = (() => {
    const raw = artist?.rating?.average ?? artist?.averageRating ?? artist?.rating;
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return n.toFixed(1);
    if (reviewStats.average > 0) return reviewStats.average.toFixed(1);
    return null;
  })();
  const voiceNote = artist?.voiceNote || artist?.artistProfile?.voiceNote || null;
  const basePrice = Number(artist?.pricing) > 0 ? Number(artist.pricing) : null;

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
        <div className="bg-white rounded-3xl border border-line overflow-hidden">
          <PageLoader label="Loading artist…" />
        </div>
      </div>
    );
  }

  if (!artist) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h2 className="text-2xl font-bold text-ink mb-2">Artist not found</h2>
        <p className="text-gray-500 mb-6">{error || 'This profile may have been removed.'}</p>
        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="bg-brand-600 text-white px-5 py-2.5 rounded-full font-semibold"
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
      <div className="bg-white rounded-4xl border border-line shadow-card overflow-hidden">
        <div className="h-32 sm:h-40 bg-hero relative">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="glass absolute top-4 left-4 inline-flex items-center rounded-full pl-2.5 pr-4 py-1.5 text-sm font-semibold text-white hover:bg-white/20"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Back
          </button>
        </div>
        <div className="px-5 sm:px-6 pb-5 -mt-12 relative">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-4 border-white shadow-lift overflow-hidden bg-line">
            <PhotoOrInitials src={photo} name={artist.name} size={240} className="w-full h-full" textClass="text-3xl" />
          </div>
          <div className="mt-3 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink capitalize break-words">
              {String(artist.name || 'Artist').toLowerCase()}
            </h1>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {(artist.city || artist.artistProfile?.city) && (
                <span className="inline-flex items-center text-ink-soft text-sm mr-1">
                  <MapPin className="w-4 h-4 mr-1 shrink-0" />
                  {artist.city || artist.artistProfile?.city}
                </span>
              )}
              {ratingValue ? (
                <Badge tone="sun"><Star className="w-3 h-3 fill-sun text-sun" />{ratingValue}</Badge>
              ) : (
                <Badge tone="accent"><Sparkles className="w-3 h-3" />New on Gigzi</Badge>
              )}
              {categoryNameFromUrl || selectedCategory?.name ? (
                <Badge tone="brand">Booking: {categoryNameFromUrl || selectedCategory?.name}</Badge>
              ) : null}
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
                          ? 'bg-brand-600 text-white border-brand-700'
                          : 'bg-blue-50 text-brand-600 border-transparent hover:border-brand-200'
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
            <div className="mt-5 pt-5 border-t border-line">
              <h2 className="text-sm font-bold text-ink uppercase tracking-wide mb-2">
                About
              </h2>
              <p className="text-gray-600 text-sm leading-relaxed">
                {artist.bio || artist.artistProfile?.bio}
              </p>
            </div>
          )}

          {(voiceNote || basePrice) && (
            <div className="mt-5 pt-5 border-t border-line grid gap-4 sm:grid-cols-2">
              {basePrice && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Starting price</p>
                  <p className="text-xl font-bold text-ink">₹{basePrice.toLocaleString('en-IN')}</p>
                </div>
              )}
              {voiceNote && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Voice intro</p>
                  <audio src={voiceNote} controls preload="none" className="w-full h-10" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {portfolio.length > 0 && (
        <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6">
          <h2 className="text-lg font-bold text-ink mb-4">Portfolio</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {portfolio.map(({ item, media }) => (
              <button
                key={item._id || media.url}
                type="button"
                onClick={() => setLightbox(media)}
                className="relative aspect-square rounded-2xl overflow-hidden bg-line hover:opacity-95 transition"
                aria-label={media.isVideo ? `Play video: ${item.title || 'work sample'}` : item.title || 'View photo'}
              >
                {media.isVideo ? (
                  <>
                    <video src={`${media.url}#t=0.5`} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <span className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center shadow">
                        <Play className="w-5 h-5 text-ink fill-brand-700 ml-0.5" />
                      </span>
                    </span>
                  </>
                ) : (
                  <img src={media.url} alt={item.title || 'Work'} className="w-full h-full object-cover" loading="lazy" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-bold text-ink">Available slots</h2>
          {!slotsLoading && availableCount > 0 && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              {availableCount} available
            </span>
          )}
        </div>
        <p className="text-gray-500 text-sm mb-4">Pick a date to continue booking</p>

        {slotsLoading ? (
          <div className="py-8 flex justify-center">
            <InlineLoader label="Loading slots…" />
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-2xl bg-surface border border-line p-6 text-center">
            <Calendar className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-600 text-sm font-medium">No available slots right now</p>
            <p className="text-gray-400 text-xs mt-1">Check back later or browse other artists</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            {slots.map((slot) => {
              const selected = selectedSlot?._id === slot._id;
              const booked = isSlotBooked(slot);
              return (
                <button
                  key={slot._id}
                  type="button"
                  disabled={booked}
                  aria-pressed={selected}
                  onClick={() => setSelectedSlot(slot)}
                  className={`p-4 border-2 rounded-2xl text-left transition ${
                    booked
                      ? 'border-line bg-slate-50 opacity-60 cursor-not-allowed'
                      : selected
                        ? 'border-brand-600 bg-blue-50'
                        : 'border-line hover:border-brand-200'
                  }`}
                >
                  <div className="flex items-center mb-1.5">
                    <Calendar className="w-4 h-4 mr-2 text-brand-600" />
                    <span className="font-semibold text-ink text-sm">
                      {formatSlotDate(slot.Date || slot.date)}
                    </span>
                  </div>
                  <div className="flex items-center text-gray-500 text-xs">
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    {booked ? 'Booked' : slotLabel(slot)}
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
          className="w-full bg-gradient-to-r from-brand-600 to-brand-500 text-white py-3.5 rounded-full font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <CheckCircle className="w-5 h-5" />
          Continue to book
          {selectedCategory?.name ? ` · ${selectedCategory.name}` : ''}
        </button>
      </div>

      <ArtistReviews artistId={id} onStats={setReviewStats} />

      {lightbox ? (
        <div
          className="fixed inset-0 z-[100] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <button type="button" onClick={() => setLightbox(null)} className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
          {lightbox.isVideo ? (
            <video
              src={lightbox.url}
              controls
              autoPlay
              playsInline
              className="max-h-[90vh] max-w-full rounded-xl bg-black"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <img
              src={lightbox.url}
              alt=""
              className="max-h-[90vh] max-w-full rounded-xl"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
