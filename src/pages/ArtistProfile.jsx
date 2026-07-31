import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getMethod } from '../utils/apiService';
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

function slotLabel(slot) {
  if (slot?.slotNumber === 1) return 'Morning / Afternoon';
  if (slot?.slotNumber === 2) return 'Evening';
  return slot?.startTime && slot?.endTime
    ? `${slot.startTime} – ${slot.endTime}`
    : 'Available slot';
}

function portfolioImage(item) {
  return item?.media?.[0]?.url || item?.url || item?.image || null;
}

export default function ArtistProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [artist, setArtist] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [lightbox, setLightbox] = useState(null);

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
      }
    };

    fetchArtist();
    fetchSlots();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const photo = useMemo(() => getArtistPhoto(artist), [artist]);
  const categories = useMemo(() => {
    const list = artist?.eventcategories || [];
    return list
      .map((cat) => (typeof cat === 'string' ? cat : cat?.name))
      .filter(Boolean);
  }, [artist]);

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
      artist?.eventcategories?.[0]?._id ||
      artist?.eventcategories?.[0] ||
      artist?.artistProfile?.eventcategories?.[0] ||
      '';
    const qs = new URLSearchParams({ slotId: selectedSlot._id });
    if (cat) qs.set('category', String(cat));
    navigate(`/booking/${id}?${qs.toString()}`);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-3xl border border-[#EEF0F6] overflow-hidden animate-pulse">
          <div className="h-40 bg-gray-200" />
          <div className="p-6 space-y-3">
            <div className="h-6 bg-gray-200 rounded w-1/3" />
            <div className="h-4 bg-gray-100 rounded w-1/4" />
            <div className="h-20 bg-gray-100 rounded" />
          </div>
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
            className="px-5 py-2.5 rounded-full border border-gray-200 font-semibold text-gray-700"
          >
            Go back
          </button>
          <Link
            to="/search"
            className="px-5 py-2.5 rounded-full bg-[#021d5c] text-white font-semibold"
          >
            Browse artists
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FB] pb-16">
      <div className="bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] pb-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center text-white/85 hover:text-white mb-6"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10 space-y-5">
        {/* Profile card */}
        <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-lg shadow-[#021d5c]/8 p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[#EEF0F6] shrink-0 border border-[#EEF0F6]">
              {photo && !photoFailed ? (
                <img
                  src={photo}
                  alt={artist.name}
                  className="w-full h-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#021d5c] to-[#4D55CC] text-white text-2xl font-bold">
                  {getInitials(artist.name)}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
                  {artist.name}
                </h1>
                {artist.isVerified ? (
                  <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                ) : null}
              </div>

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
                  {artist.reviews || artist.rating?.count ? (
                    <span className="text-gray-400 font-normal ml-1">
                      ({artist.reviews || artist.rating?.count})
                    </span>
                  ) : null}
                </span>
                {artist.artistProfile?.category ? (
                  <span className="inline-flex items-center text-xs font-semibold bg-[#F3F5FB] text-[#021d5c] px-2.5 py-1 rounded-full">
                    <Sparkles className="w-3 h-3 mr-1" />
                    {artist.artistProfile.category}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {categories.map((name) => (
                <span
                  key={name}
                  className="bg-blue-50 text-[#4D55CC] px-3 py-1 rounded-full text-xs font-semibold"
                >
                  {name}
                </span>
              ))}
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

        {/* Portfolio */}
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

        {/* Slots */}
        <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-5 sm:p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Available slots</h2>
          <p className="text-gray-500 text-sm mb-4">Pick a date to continue booking</p>

          {slots.length === 0 ? (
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
                    {(slot.price || slot.fees) && (
                      <p className="text-[#021d5c] font-bold text-sm mt-2">
                        ₹{slot.price || slot.fees}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={handleBookNow}
            disabled={!selectedSlot || slots.length === 0}
            className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3.5 rounded-full font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {selectedSlot ? 'Continue to book' : 'Select a slot to book'}
          </button>
        </div>
      </div>

      {lightbox ? (
        <button
          type="button"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <img
            src={lightbox}
            alt="Portfolio"
            className="max-w-full max-h-full rounded-2xl object-contain"
          />
        </button>
      ) : null}
    </div>
  );
}
