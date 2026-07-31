import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../../store/authStore';
import { getMethod, postMethod } from '../../utils/apiService';
import { Calendar, Lock, Loader2, Info } from 'lucide-react';

function getNext7Days() {
  const days = [];
  const today = new Date();
  for (let i = 1; i <= 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function normalizeDate(dateValue) {
  if (!dateValue) return null;
  if (typeof dateValue === 'string') return dateValue.split('T')[0];
  if (dateValue instanceof Date) return dateValue.toISOString().split('T')[0];
  return String(dateValue).split('T')[0];
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function ArtistSlots() {
  const { token } = useAuthStore();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingKeys, setLoadingKeys] = useState({});

  const fetchSlots = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await getMethod('/artist/addSlots/getMySlots', token);
      const data = Array.isArray(response?.data) ? response.data : [];
      const normalized = data.map((slot) => ({
        ...slot,
        Date: normalizeDate(slot.Date),
        slotNumber: slot.slotNumber || 1,
        status: slot.status || (slot.isBooked ? 'BOOKED' : 'AVAILABLE'),
      }));
      setSlots(normalized);
    } catch (error) {
      console.error('Error fetching slots:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const getSlotsForDate = (date) => {
    const normalizedDate = normalizeDate(date);
    return slots.filter((slot) => slot.Date === normalizedDate);
  };

  const isBooked = (slot) => slot?.isBooked === true || slot?.status === 'BOOKED';

  const handleToggle = async (date, slotNumber) => {
    const normalizedDate = normalizeDate(date);
    const key = `${normalizedDate}-${slotNumber}`;
    const existing = getSlotsForDate(date).find((s) => (s.slotNumber || 1) === slotNumber);

    if (existing && isBooked(existing)) {
      alert('This slot has been booked by a client and cannot be changed.');
      return;
    }

    setLoadingKeys((prev) => ({ ...prev, [key]: true }));
    try {
      const response = await postMethod(
        '/artist/addSlots/toggleSlot',
        { Date: date, slotNumber },
        token
      );

      if (response?.error) {
        alert(response.error);
        return;
      }
      if (response?.success === false) {
        alert(response?.message || 'Failed to update slot');
        return;
      }

      await fetchSlots();
    } catch (error) {
      console.error('Error toggling slot:', error);
      alert('Failed to update slot');
    } finally {
      setLoadingKeys((prev) => ({ ...prev, [key]: false }));
    }
  };

  const next7Days = getNext7Days();
  const stats = {
    total: slots.length,
    available: slots.filter((s) => !isBooked(s)).length,
    booked: slots.filter((s) => isBooked(s)).length,
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Manage Slots</h1>
        <p className="text-gray-600">Tap a slot below to toggle your availability</p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
          <p className="text-sm text-gray-500">All</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-green-600">{stats.available}</p>
          <p className="text-sm text-gray-500">Available</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm p-4 text-center">
          <p className="text-2xl font-bold text-red-600">{stats.booked}</p>
          <p className="text-sm text-gray-500">Booked</p>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex items-start">
        <Info className="w-5 h-5 text-blue-600 mr-3 mt-0.5 flex-shrink-0" />
        <p className="text-blue-800 text-sm">
          Tap a slot to make it available or unavailable. Booked slots cannot be changed here.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {[...Array(7)].map((_, i) => (
            <div key={i} className="bg-gray-200 animate-pulse rounded-2xl h-32" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {next7Days.map((date) => {
            const dateSlots = getSlotsForDate(date);
            const slot1 = dateSlots.find((s) => (s.slotNumber || 1) === 1);
            const slot2 = dateSlots.find((s) => (s.slotNumber || 1) === 2);

            return (
              <div key={date} className="bg-white rounded-2xl shadow-sm p-4 border border-gray-100">
                <div className="flex items-center mb-3">
                  <Calendar className="w-4 h-4 text-[#4D55CC] mr-2" />
                  <p className="font-semibold text-gray-900 text-sm">{formatDate(date)}</p>
                </div>
                <div className="space-y-2">
                  {[1, 2].map((slotNumber) => {
                    const slot = slotNumber === 1 ? slot1 : slot2;
                    const booked = isBooked(slot);
                    const available = !!slot && !booked;
                    const key = `${date}-${slotNumber}`;
                    const isUpdating = loadingKeys[key];

                    return (
                      <button
                        key={slotNumber}
                        onClick={() => handleToggle(date, slotNumber)}
                        disabled={isUpdating || booked}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          booked
                            ? 'bg-red-500 text-white cursor-not-allowed'
                            : available
                            ? 'bg-green-500 text-white hover:bg-green-600'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        } disabled:opacity-60`}
                      >
                        {isUpdating ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : booked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : null}
                        Slot {slotNumber} · {booked ? 'Booked' : available ? 'Available' : 'Off'}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
