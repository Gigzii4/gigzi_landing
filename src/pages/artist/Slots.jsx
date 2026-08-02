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
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
}

export default function ArtistSlots() {
  const { token } = useAuthStore();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDates, setLoadingDates] = useState({});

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

  const getDaySlot = (date) => {
    const normalizedDate = normalizeDate(date);
    const daySlots = slots.filter((slot) => slot.Date === normalizedDate);
    const booked = daySlots.find((s) => s.isBooked === true || s.status === 'BOOKED');
    if (booked) return booked;
    return daySlots.find((s) => s.status === 'AVAILABLE' || (!s.isBooked && s.status !== 'BOOKED')) || null;
  };

  const isBooked = (slot) => slot?.isBooked === true || slot?.status === 'BOOKED';
  const isAvailable = (slot) => !!slot && !isBooked(slot);

  const handleToggle = async (date) => {
    const normalizedDate = normalizeDate(date);
    const existing = getDaySlot(date);

    if (existing && isBooked(existing)) {
      alert('This day is booked and cannot be changed.');
      return;
    }

    setLoadingDates((prev) => ({ ...prev, [normalizedDate]: true }));
    try {
      const response = await postMethod(
        '/artist/addSlots/toggleSlot',
        { Date: date },
        token
      );

      if (response?.error) {
        alert(response.error);
        return;
      }
      if (response?.success === false) {
        alert(response?.message || 'Failed to update availability');
        return;
      }

      await fetchSlots();
    } catch (error) {
      console.error('Error toggling slot:', error);
      alert('Failed to update availability');
    } finally {
      setLoadingDates((prev) => ({ ...prev, [normalizedDate]: false }));
    }
  };

  const next7Days = getNext7Days();
  const stats = {
    available: next7Days.filter((d) => isAvailable(getDaySlot(d))).length,
    booked: next7Days.filter((d) => isBooked(getDaySlot(d))).length,
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F6FA]">
      <header className="bg-gradient-to-r from-[#021d5c] to-[#3d4db8] text-white">
        <div className="max-w-xl mx-auto px-4 sm:px-6 pt-8 pb-10">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Availability</h1>
          <p className="text-white/75 text-sm mt-1">
            One booking per day. Toggle a day on or off.
          </p>
          <div className="flex gap-2 mt-5">
            <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-2.5">
              <p className="text-[11px] text-white/60">Open</p>
              <p className="text-xl font-bold">{stats.available}</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-2.5">
              <p className="text-[11px] text-white/60">Booked</p>
              <p className="text-xl font-bold">{stats.booked}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-4 sm:px-6 -mt-4 pb-12 relative z-10">
        <div className="bg-sky-50 border border-sky-100 rounded-2xl p-3.5 mb-4 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
          <p className="text-sky-900 text-sm">
            Turn a day <span className="font-semibold">on</span> so clients can book it.
            Booked days stay locked until the event is done.
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(7)].map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-white border border-[#EEF0F6] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#EEF0F6] shadow-sm overflow-hidden divide-y divide-slate-100">
            {next7Days.map((date) => {
              const slot = getDaySlot(date);
              const booked = isBooked(slot);
              const available = isAvailable(slot);
              const updating = !!loadingDates[date];

              return (
                <div
                  key={date}
                  className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        booked
                          ? 'bg-rose-50 text-rose-600'
                          : available
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {booked ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <Calendar className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {formatDate(date)}
                      </p>
                      <p
                        className={`text-xs font-medium mt-0.5 ${
                          booked
                            ? 'text-rose-600'
                            : available
                              ? 'text-emerald-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {booked
                          ? `Booked${slot?.bookedBy?.name ? ` · ${slot.bookedBy.name}` : ''}`
                          : available
                            ? 'Open for booking'
                            : 'Closed'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={available || booked}
                    aria-label={`Toggle ${formatDate(date)}`}
                    disabled={updating || booked}
                    onClick={() => handleToggle(date)}
                    className={`relative h-8 w-14 rounded-full transition-colors shrink-0 disabled:cursor-not-allowed ${
                      booked
                        ? 'bg-rose-400'
                        : available
                          ? 'bg-emerald-500'
                          : 'bg-slate-200'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform flex items-center justify-center ${
                        available || booked ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    >
                      {updating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                      ) : null}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
