import { getMethod, postMethod } from './apiService';

/**
 * Artist onboarding API, mirroring the app's onboardingApi
 * (backend: controllers/Artist/OnboardingController.js).
 *
 * Steps: 1 name · 2 categories · 3 city · 4 languages · 5 photo (optional)
 *        6 address · 7 UPI payout details.
 * The server marks the profile "completed" by itself once every required
 * field is filled, so the web never calls /complete blindly the way the
 * app's "Skip" button does.
 */

export const TOTAL_STEPS = 7;

export const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिंदी' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
];

export const CITY_SUGGESTIONS = ['Mumbai', 'Pune', 'Delhi', 'Bangalore'];

export const isValidUpiId = (value) => /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(String(value || '').trim());

export const normalizeUpiMobile = (value) => {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits;
};

export const isValidUpiMobile = (value) => /^[6-9]\d{9}$/.test(normalizeUpiMobile(value));

const idOf = (v) => (v && typeof v === 'object' ? v._id || v.id : v);

/** Normalises the server's artistProfile into the shape the web form uses. */
export function profileToForm(profile = {}) {
  return {
    name: profile.name || '',
    category: profile.category || '',
    eventcategories: (profile.eventcategories || []).map(idOf).filter(Boolean).map(String),
    city: profile.city || '',
    languages: Array.isArray(profile.languages) ? profile.languages : [],
    profilePhoto: profile.profilePhoto || null,
    address: profile.address || '',
    upiId: profile.upiId || '',
    upiMobile: profile.upiMobile || '',
  };
}

/** Which required steps are still empty (photo is optional). */
export function missingSteps(form) {
  const missing = [];
  if (!form.name?.trim()) missing.push(1);
  if (!form.category || form.eventcategories.length === 0) missing.push(2);
  if (!form.city?.trim()) missing.push(3);
  if (form.languages.length === 0) missing.push(4);
  if (!form.address?.trim()) missing.push(6);
  if (!form.upiId && !form.upiMobile) missing.push(7);
  return missing;
}

export async function getOnboardingStatus(token) {
  const body = await getMethod('/artist/onboarding/status', token);
  return {
    completed: !!(body?.completed ?? body?.data?.completed),
    profile: body?.profile || body?.data?.profile || {},
  };
}

/** Saves one step. Throws with the server's message on failure. */
export async function saveOnboardingStep(token, step, data) {
  const body = await postMethod('/artist/onboarding/step', { step, data }, token);
  if (body?.error || body?.success === false) {
    const err = body?.error;
    throw new Error(
      err?.response?.data?.message || body?.message || err?.message || 'Could not save this step'
    );
  }
  return { completed: !!body?.completed, profile: body?.profile || {} };
}

export async function getArtistProfile(token) {
  const body = await getMethod('/artist/profile/', token);
  return body?.artist || body?.data || null;
}

export async function getEventCategories() {
  const body = await getMethod('/admin/eventCat/getEventCategories?limit=all').catch(() =>
    getMethod('/admin/eventCat/getEventCategories')
  );
  const list = Array.isArray(body?.data) ? body.data : body?.categories || [];
  return list.filter((c) => c && c._id && c.name && c.name.trim().toLowerCase() !== 'test');
}

/**
 * Where an artist should land after login: onboarding if unfinished,
 * the pending-verification screen if not yet approved, else the dashboard.
 * Same order the app uses (ArtistLogin → ArtistHome → PendingVerification).
 */
export async function resolveArtistHome(token) {
  try {
    const status = await getOnboardingStatus(token);
    if (!status.completed) return '/artist/onboarding';
    const artist = await getArtistProfile(token);
    if (artist && artist.isVerified === false) return '/artist/pending';
    return '/artist/dashboard';
  } catch {
    // Network trouble: the dashboard's own gate will re-check.
    return '/artist/dashboard';
  }
}
