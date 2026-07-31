import { useState, useEffect, useMemo } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod, postMethod } from '../utils/apiService';
import { Calendar, MapPin, CreditCard, ArrowLeft, Clock, User, Tag, X } from 'lucide-react';
import { SELECTED_COUPON_KEY } from './Coupons';

function formatSlotDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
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
  return 'Available slot';
}

export default function PreBooking() {
  const { artistId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token } = useAuthStore();

  const slotId = searchParams.get('slotId');
  const categoryFromUrl = searchParams.get('category');

  const [artist, setArtist] = useState(null);
  const [slot, setSlot] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [durationHours, setDurationHours] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(categoryFromUrl || '');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [couponCode, setCouponCode] = useState(() => localStorage.getItem(SELECTED_COUPON_KEY) || '');

  const categories = useMemo(() => {
    const list = artist?.eventcategories || [];
    return list.filter((c) => c && (c._id || typeof c === 'string'));
  }, [artist]);

  const selectedCategory = useMemo(() => {
    if (!categories.length) return null;
    const match = categories.find((c) => String(c._id || c) === String(selectedCategoryId));
    return match || categories[0];
  }, [categories, selectedCategoryId]);

  const artistFee = selectedCategory?.fees || artist?.pricing || 0;

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        const [artistRes, slotRes, addrRes] = await Promise.all([
          getMethod(`/client/booking/getArtistsByid/${artistId}`),
          slotId
            ? getMethod(`/client/booking/getSlotById/${slotId}`)
            : Promise.resolve(null),
          getMethod('/client/booking/getAddresses', token).catch(() => null),
        ]);

        const artistData = artistRes?.data || (artistRes?.success ? artistRes : null);
        setArtist(artistData);

        if (artistData?.eventcategories?.length && !categoryFromUrl) {
          const first = artistData.eventcategories[0];
          setSelectedCategoryId(first._id || first);
        }

        if (slotRes?.success && slotRes?.data) {
          setSlot(slotRes.data);
        } else if (slotRes?.data) {
          setSlot(slotRes.data);
        }

        const addrList = Array.isArray(addrRes?.data)
          ? addrRes.data
          : Array.isArray(addrRes)
            ? addrRes
            : [];
        setAddresses(addrList);
        if (addrList[0]?._id) setSelectedAddressId(addrList[0]._id);
      } catch (error) {
        console.error('Error loading booking:', error);
        alert(error?.message || 'Failed to load booking details');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [artistId, slotId, token, navigate, categoryFromUrl]);

  const resolveAddressString = () => {
    if (selectedAddressId) {
      const a = addresses.find((x) => String(x._id) === String(selectedAddressId));
      if (a) {
        return [a.street, a.city, a.state, a.pincode].filter(Boolean).join(', ');
      }
    }
    return manualAddress.trim();
  };

  const handleBooking = async () => {
    const address = resolveAddressString();
    const categoryId = selectedCategory?._id || selectedCategoryId;

    if (!slotId || !slot) {
      alert('Slot is missing. Go back and select a slot.');
      return;
    }
    if (!address) {
      alert('Please select or enter an address');
      return;
    }
    if (!categoryId) {
      alert('Please select an event category');
      return;
    }
    if (!artistFee || artistFee <= 0) {
      alert('Artist fee is not available for this category');
      return;
    }
    if (!eventTime.trim()) {
      alert('Please enter event start time');
      return;
    }
    if (!durationHours || Number(durationHours) < 0.5) {
      alert('Please enter duration (at least 0.5 hours)');
      return;
    }

    try {
      setSubmitting(true);
      const response = await postMethod(
        '/client/order/initiate',
        {
          artistId,
          slotId,
          address,
          artistFee: Number(artistFee),
          tip: 0,
          eventCategory: categoryId,
          couponCode: couponCode.trim() ? couponCode.trim().toUpperCase() : null,
          eventTime: eventTime.trim(),
          durationHours: parseFloat(durationHours),
        },
        token
      );

      if (response?.error) {
        throw new Error(
          typeof response.error === 'string'
            ? response.error
            : response.error?.message || 'Failed to initiate payment'
        );
      }

      const data = response?.data || response;
      if (data?.success === false) {
        throw new Error(data?.error || data?.message || 'Failed to initiate payment');
      }

      localStorage.removeItem(SELECTED_COUPON_KEY);

      const razorpayOrderId =
        data?.razorpayOrderId ||
        data?.orderId ||
        data?.data?.razorpayOrderId ||
        data?.data?.orderId;

      if (!razorpayOrderId) {
        throw new Error('Payment order ID missing. Please try again.');
      }

      // Open payment page (same as mobile WebView)
      window.location.href = `/pay?orderId=${encodeURIComponent(razorpayOrderId)}`;
    } catch (error) {
      console.error('Booking error:', error);
      alert(error?.message || 'Something went wrong');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-white animate-pulse rounded-3xl h-96 border border-[#EEF0F6]" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 pb-16">
      <button
        type="button"
        onClick={() => navigate(`/artist/${artistId}`)}
        className="flex items-center text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        Back
      </button>

      <div className="bg-white rounded-3xl border border-[#EEF0F6] shadow-sm p-6 sm:p-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">Complete booking</h1>
        <p className="text-gray-600 mb-6">
          Book {artist?.name || 'artist'} · pay securely with Razorpay
        </p>

        {slot ? (
          <div className="bg-[#F7F8FC] rounded-2xl p-4 mb-6 border border-[#EEF0F6]">
            <div className="flex items-center mb-1">
              <Calendar className="w-4 h-4 mr-2 text-[#4D55CC]" />
              <span className="font-semibold text-gray-900 text-sm">
                {formatSlotDate(slot.Date || slot.date)}
              </span>
            </div>
            <p className="text-gray-500 text-sm flex items-center">
              <Clock className="w-3.5 h-3.5 mr-1.5" />
              {slotLabel(slot)}
            </p>
          </div>
        ) : (
          <div className="bg-amber-50 text-amber-800 rounded-2xl p-4 mb-6 text-sm">
            Slot not found. <Link to={`/artist/${artistId}`} className="underline">Pick a slot again</Link>.
          </div>
        )}

        <div className="space-y-5">
          {categories.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Category</label>
              <select
                value={selectedCategory?._id || selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
              >
                {categories.map((c) => (
                  <option key={c._id || c} value={c._id || c}>
                    {c.name || 'Category'}
                    {c.fees != null ? ` — ₹${c.fees}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Event time *
            </label>
            <input
              type="text"
              placeholder="e.g. 2:00 PM"
              value={eventTime}
              onChange={(e) => setEventTime(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Duration (hours) *
            </label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              placeholder="e.g. 3"
              value={durationHours}
              onChange={(e) => setDurationHours(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Address *
            </label>
            {addresses.length > 0 ? (
              <div className="space-y-2 mb-3">
                {addresses.map((a) => (
                  <label
                    key={a._id}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${
                      String(selectedAddressId) === String(a._id)
                        ? 'border-[#4D55CC] bg-blue-50'
                        : 'border-gray-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={String(selectedAddressId) === String(a._id)}
                      onChange={() => {
                        setSelectedAddressId(a._id);
                        setManualAddress('');
                      }}
                      className="mt-1"
                    />
                    <span className="text-sm text-gray-800">
                      {[a.street, a.city, a.state, a.pincode].filter(Boolean).join(', ')}
                    </span>
                  </label>
                ))}
              </div>
            ) : null}
            <div className="relative">
              <MapPin className="absolute left-4 top-3.5 w-4 h-4 text-gray-400" />
              <textarea
                placeholder={
                  addresses.length
                    ? 'Or type a different address'
                    : 'Street, city, state, pincode'
                }
                value={manualAddress}
                onChange={(e) => {
                  setManualAddress(e.target.value);
                  if (e.target.value.trim()) setSelectedAddressId('');
                }}
                rows={3}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
              />
            </div>
            <Link to="/account/addresses" className="text-xs text-[#4D55CC] font-semibold mt-2 inline-block">
              Manage saved addresses
            </Link>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Coupon code</label>
            <div className="relative">
              <Tag className="absolute left-4 top-3.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Enter coupon code (optional)"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                className="w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC] uppercase"
              />
              {couponCode && (
                <button
                  type="button"
                  onClick={() => {
                    setCouponCode('');
                    localStorage.removeItem(SELECTED_COUPON_KEY);
                  }}
                  className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <Link to="/coupons" className="text-xs text-[#4D55CC] font-semibold mt-2 inline-block">
              Browse available coupons
            </Link>
          </div>

          <div className="bg-[#F7F8FC] rounded-2xl p-5 border border-[#EEF0F6]">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 flex items-center text-sm">
                <User className="w-4 h-4 mr-1.5" />
                Artist fee
              </span>
              <span className="text-2xl font-bold text-gray-900">₹{artistFee || 0}</span>
            </div>
            <p className="text-xs text-gray-400 mt-2">
              Final amount (fees/GST/discount) is calculated on the server at payment.
            </p>
          </div>

          <button
            type="button"
            onClick={handleBooking}
            disabled={submitting || !slot}
            className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-4 rounded-full font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center"
          >
            {submitting ? (
              'Starting payment…'
            ) : (
              <>
                <CreditCard className="w-5 h-5 mr-2" />
                Proceed to payment
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
