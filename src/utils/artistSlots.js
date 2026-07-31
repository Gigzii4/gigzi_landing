/**
 * Attach bookable-slot summary to artists for web list screens.
 */
export async function enrichArtistsWithSlots(artists, getMethod) {
  if (!Array.isArray(artists) || artists.length === 0) return [];

  const alreadyEnriched = artists.every(
    (a) =>
      typeof a?.hasAvailableSlots === 'boolean' ||
      typeof a?.availableSlotsCount === 'number'
  );

  if (alreadyEnriched) {
    return artists.map((a) => ({
      ...a,
      availableSlotsCount: a.availableSlotsCount || 0,
      hasAvailableSlots:
        a.hasAvailableSlots === true || (a.availableSlotsCount || 0) > 0,
      nextAvailableDate: a.nextAvailableDate || null,
    }));
  }

  const enriched = await Promise.all(
    artists.map(async (artist) => {
      const id = artist?._id || artist?.id;
      if (!id) {
        return {
          ...artist,
          availableSlotsCount: 0,
          hasAvailableSlots: false,
          nextAvailableDate: null,
        };
      }

      try {
        const res = await getMethod(`/client/booking/getArtistSlots/${id}`);
        const slots = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : [];

        const sorted = [...slots].sort((a, b) => {
          const aT = new Date(a?.Date || a?.date || 0).getTime();
          const bT = new Date(b?.Date || b?.date || 0).getTime();
          return aT - bT;
        });

        return {
          ...artist,
          availableSlotsCount: sorted.length,
          hasAvailableSlots: sorted.length > 0,
          nextAvailableDate: sorted[0]?.Date || sorted[0]?.date || null,
        };
      } catch {
        return {
          ...artist,
          availableSlotsCount: 0,
          hasAvailableSlots: false,
          nextAvailableDate: null,
        };
      }
    })
  );

  enriched.sort((a, b) => {
    if (a.hasAvailableSlots !== b.hasAvailableSlots) {
      return a.hasAvailableSlots ? -1 : 1;
    }
    if (a.hasAvailableSlots && b.hasAvailableSlots) {
      const aNext = a.nextAvailableDate
        ? new Date(a.nextAvailableDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      const bNext = b.nextAvailableDate
        ? new Date(b.nextAvailableDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      if (aNext !== bNext) return aNext - bNext;
      return (b.availableSlotsCount || 0) - (a.availableSlotsCount || 0);
    }
    return 0;
  });

  return enriched;
}
