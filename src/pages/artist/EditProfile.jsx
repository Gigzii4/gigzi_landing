import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Check, Loader2 } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { PageHeader, PageBody, Spinner, ErrorState, card, primaryBtn } from '../../components/ui/PageShell';
import { PhotoOrInitials } from '../../components/ui/kit';
import { CategoryStep } from './onboarding/ArtistOnboarding';
import {
  CITY_SUGGESTIONS,
  LANGUAGES,
  getArtistProfile,
  getEventCategories,
  isValidUpiId,
  isValidUpiMobile,
  normalizeUpiMobile,
  profileToForm,
} from '../../utils/artistOnboarding';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { updateArtistProfile } from '../../utils/artistApi';

const input = 'mt-1 w-full rounded-2xl border-2 border-line bg-white px-4 py-3 text-sm focus:border-brand-500 focus:outline-none';

export default function EditProfile() {
  const navigate = useNavigate();
  const { token, setUsername, setCity } = useAuthStore();
  const [form, setForm] = useState(null);
  const [initial, setInitial] = useState('');
  const [categories, setCategories] = useState([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const me = await getArtistProfile(token);
      const f = profileToForm(me || {});
      setForm(f);
      setInitial(JSON.stringify(f));
    } catch (e) {
      setError(e?.message || 'Could not load your profile');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
    getEventCategories()
      .then(setCategories)
      .catch(() => {})
      .finally(() => setCatsLoading(false));
  }, [load]);

  const dirty = useMemo(() => form && JSON.stringify(form) !== initial, [form, initial]);
  const update = (patch) => {
    setSaved(false);
    setForm((f) => ({ ...f, ...patch }));
  };

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setFormError('Please choose an image file.');
    if (file.size > 10 * 1024 * 1024) return setFormError('That photo is over 10 MB. Please choose a smaller one.');
    setUploading(true);
    setFormError('');
    try {
      const { url } = await uploadToCloudinary(file);
      update({ profilePhoto: url });
    } catch (ex) {
      setFormError(ex.message);
    } finally {
      setUploading(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const city = form.city.trim();
    const upiMobile = form.upiMobile ? normalizeUpiMobile(form.upiMobile) : '';
    if (!name) return setFormError('Your name is required.');
    if (!city) return setFormError('Your city is required.');
    if (!form.languages.length) return setFormError('Pick at least one language.');
    if (!form.eventcategories.length) return setFormError('Pick at least one category.');
    if (!form.address.trim()) return setFormError('Your address is required.');
    if (form.upiId && !isValidUpiId(form.upiId)) return setFormError('That UPI ID doesn\'t look right (e.g. name@okaxis).');
    if (upiMobile && !isValidUpiMobile(upiMobile)) return setFormError('Enter a valid 10-digit UPI mobile number.');
    if (!form.upiId && !upiMobile) return setFormError('Add a UPI ID or UPI mobile so we can pay you.');

    const primary =
      categories.find((c) => c.name === form.category && form.eventcategories.includes(String(c._id))) ||
      categories.find((c) => String(c._id) === form.eventcategories[0]);

    setSaving(true);
    setFormError('');
    try {
      const artist = await updateArtistProfile(token, {
        name,
        city,
        languages: form.languages,
        address: form.address.trim(),
        eventcategories: form.eventcategories,
        category: primary?.name || form.category,
        profilePhoto: form.profilePhoto || null,
        upiId: form.upiId.trim(),
        upiMobile,
      });
      const next = artist ? profileToForm(artist) : { ...form, name, city, upiMobile };
      setForm(next);
      setInitial(JSON.stringify(next));
      setUsername?.(name);
      setCity?.(city);
      setSaved(true);
    } catch (ex) {
      setFormError(ex.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Loading your profile…" />;
  if (error || !form) {
    return (
      <PageBody>
        <div className="pt-8"><ErrorState message={error || 'Could not load your profile'} onRetry={load} /></div>
      </PageBody>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      <PageHeader title="Edit profile" subtitle="This is what clients see when they find you" backTo="/artist/profile" />
      <PageBody>
        <form onSubmit={save} className="space-y-4 pb-28">
          <section className={`${card} p-5 flex items-center gap-5`}>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative w-24 h-24 rounded-3xl overflow-hidden shrink-0 group"
              aria-label="Change profile photo"
            >
              <PhotoOrInitials src={form.profilePhoto} name={form.name || 'Artist'} size={240} className="w-full h-full" textClass="text-2xl" />
              <span className="absolute inset-0 bg-ink/40 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="w-6 h-6 text-white" />
              </span>
              {uploading && <span className="absolute inset-0 bg-white/70 grid place-items-center"><Loader2 className="w-6 h-6 animate-spin text-brand-600" /></span>}
            </button>
            <div className="text-sm">
              <p className="font-bold text-ink">Profile photo</p>
              <p className="text-ink-soft">A clear, smiling face gets more bookings.</p>
              <div className="mt-2 flex gap-3 font-bold">
                <button type="button" onClick={() => fileRef.current?.click()} className="text-brand-600">{form.profilePhoto ? 'Change' : 'Upload'}</button>
                {form.profilePhoto && <button type="button" onClick={() => update({ profilePhoto: null })} className="text-accent-600">Remove</button>}
              </div>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
          </section>

          <section className={`${card} p-5 space-y-3`}>
            <h2 className="font-extrabold text-ink">About you</h2>
            <label className="block text-sm font-semibold text-ink">Name or stage name
              <input value={form.name} onChange={(e) => update({ name: e.target.value })} maxLength={60} className={input} />
            </label>
            <label className="block text-sm font-semibold text-ink">City
              <input value={form.city} onChange={(e) => update({ city: e.target.value })} list="city-suggestions" className={input} />
              <datalist id="city-suggestions">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
            </label>
            <div>
              <p className="text-sm font-semibold text-ink">Languages you perform in</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGES.map((l) => {
                  const on = form.languages.includes(l.code);
                  return (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => update({ languages: on ? form.languages.filter((x) => x !== l.code) : [...form.languages, l.code] })}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold border-2 ${on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line bg-white text-ink'}`}
                    >
                      {on && <Check className="w-4 h-4" />}{l.name}{l.nativeName !== l.name && <span className="text-ink-soft font-normal">{l.nativeName}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-sm font-semibold text-ink">Address
              <textarea value={form.address} onChange={(e) => update({ address: e.target.value })} rows={2} className={`${input} resize-none`} />
              <span className="block mt-1 text-xs font-normal text-ink-soft">Private. Only used by Gigzi for verification and payouts.</span>
            </label>
          </section>

          <section className={`${card} p-5`}>
            <h2 className="font-extrabold text-ink">What you perform</h2>
            <p className="text-xs text-ink-soft mt-0.5 mb-4">The first one you pick is your main category. Use "Make main" to change it.</p>
            <div className="max-h-[28rem] overflow-y-auto -mx-1 px-1">
              <CategoryStep
                loading={catsLoading}
                categories={categories}
                selected={form.eventcategories}
                primary={form.category}
                onChange={(eventcategories, category) => update({ eventcategories, category })}
              />
            </div>
          </section>

          <section className={`${card} p-5 space-y-3`}>
            <h2 className="font-extrabold text-ink">Payouts</h2>
            <label className="block text-sm font-semibold text-ink">UPI ID
              <input value={form.upiId} onChange={(e) => update({ upiId: e.target.value })} placeholder="name@okaxis" autoComplete="off" className={input} />
            </label>
            <label className="block text-sm font-semibold text-ink">or UPI mobile number
              <input value={form.upiMobile} onChange={(e) => update({ upiMobile: e.target.value })} inputMode="tel" placeholder="98XXXXXXXX" className={input} />
            </label>
          </section>

          <div className="fixed inset-x-0 bottom-16 md:bottom-0 z-40 bg-white/95 backdrop-blur border-t border-line px-4 py-3">
            <div className="max-w-3xl mx-auto flex items-center gap-3">
              <p className="flex-1 text-sm min-w-0">
                {formError ? (
                  <span className="text-accent-600">{formError}</span>
                ) : saved && !dirty ? (
                  <span className="text-emerald-700 font-semibold inline-flex items-center gap-1"><Check className="w-4 h-4" />Saved</span>
                ) : dirty ? (
                  <span className="text-ink-soft">You have unsaved changes</span>
                ) : null}
              </p>
              {saved && !dirty ? (
                <button type="button" onClick={() => navigate('/artist/profile')} className={primaryBtn}>Done</button>
              ) : (
                <button type="submit" disabled={!dirty || saving || uploading} className={`${primaryBtn} disabled:opacity-50`}>
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}Save changes
                </button>
              )}
            </div>
          </div>
        </form>
      </PageBody>
    </div>
  );
}
