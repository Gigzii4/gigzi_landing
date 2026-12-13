import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Loader2,
  LogOut,
  MapPin,
  Mic2,
  Search,
  User,
  Wallet,
  Languages as LanguagesIcon,
  Home as HomeIcon,
} from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import { uploadToCloudinary } from '../../../utils/cloudinary';
import { Spinner, ErrorState } from '../../../components/ui/PageShell';
import {
  CITY_SUGGESTIONS,
  LANGUAGES,
  TOTAL_STEPS,
  getArtistProfile,
  getEventCategories,
  getOnboardingStatus,
  isValidUpiId,
  isValidUpiMobile,
  missingSteps,
  normalizeUpiMobile,
  profileToForm,
  saveOnboardingStep,
} from '../../../utils/artistOnboarding';

const STEP_META = {
  1: { icon: User, title: "What's your name?", text: 'This is the artist name clients will see.' },
  2: { icon: Mic2, title: 'What do you perform?', text: 'Pick every category you take bookings for. The first one is your main category.' },
  3: { icon: MapPin, title: 'Where are you based?', text: 'Clients near you will find you first.' },
  4: { icon: LanguagesIcon, title: 'Languages you speak', text: 'Pick all that apply.' },
  5: { icon: Camera, title: 'Add a profile photo', text: 'Optional, but profiles with a photo get far more bookings.' },
  6: { icon: HomeIcon, title: 'Your address', text: 'Used for verification and payouts. It is not shown to clients.' },
  7: { icon: Wallet, title: 'How should we pay you?', text: 'Add your UPI ID or UPI-linked mobile number. Payouts for completed events go here.' },
};

const inputCls =
  'w-full bg-white rounded-2xl px-4 py-3.5 text-ink border-2 border-gray-200 focus:border-brand-600 focus:outline-none text-base';

export default function ArtistOnboarding() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editMode = params.get('edit') === '1';
  const { token, logout, setUsername, setCity } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(() => profileToForm());
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const topRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const status = await getOnboardingStatus(token);
      if (status.completed && !editMode) {
        const artist = await getArtistProfile(token).catch(() => null);
        navigate(artist?.isVerified === false ? '/artist/pending' : '/artist/dashboard', { replace: true });
        return;
      }
      const next = profileToForm(status.profile);
      setForm(next);
      if (!editMode) {
        const missing = missingSteps(next);
        setStep(missing.length ? missing[0] : 1);
      }
    } catch (e) {
      setLoadError(e?.message || 'Could not load your profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getEventCategories()
      .then(setCategories)
      .catch(() => setCategories([]))
      .finally(() => setCatsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setError('');
    topRef.current?.scrollIntoView({ block: 'start' });
  }, [step]);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  /** Validates the current step and returns the payload to save, or null. */
  const payloadFor = (s) => {
    switch (s) {
      case 1: {
        const name = form.name.trim();
        if (name.length < 2) return setError('Enter your name (at least 2 letters).'), null;
        return { name };
      }
      case 2: {
        if (!form.eventcategories.length) return setError('Pick at least one category.'), null;
        const primary =
          categories.find((c) => c.name === form.category && form.eventcategories.includes(String(c._id))) ||
          categories.find((c) => String(c._id) === form.eventcategories[0]);
        return {
          category: primary?.name || form.category,
          categoryId: primary?._id || null,
          eventcategories: form.eventcategories,
        };
      }
      case 3: {
        const city = form.city.trim();
        if (!city) return setError('Enter your city.'), null;
        return { city };
      }
      case 4:
        if (!form.languages.length) return setError('Pick at least one language.'), null;
        return { languages: form.languages };
      case 5:
        return form.profilePhoto ? { profilePhoto: form.profilePhoto } : null;
      case 6: {
        const address = form.address.trim();
        if (address.length < 10) return setError('Enter your full address (house, street, area, pincode).'), null;
        return { address };
      }
      case 7: {
        const upiId = form.upiId.trim().toLowerCase();
        const upiMobile = normalizeUpiMobile(form.upiMobile);
        if (!upiId && !upiMobile) return setError('Add your UPI ID or UPI mobile number so Gigzi can pay you.'), null;
        if (upiId && !isValidUpiId(upiId)) return setError('That UPI ID looks wrong. Use a format like name@oksbi.'), null;
        if (upiMobile && !isValidUpiMobile(upiMobile)) return setError('Enter a valid 10-digit UPI-linked mobile number.'), null;
        return { upiId: upiId || null, upiMobile: upiMobile || null };
      }
      default:
        return null;
    }
  };

  const finish = async (completed, latestForm) => {
    if (!completed) {
      const missing = missingSteps(latestForm);
      if (missing.length) {
        setStep(missing[0]);
        setError('A few details are still missing. Please fill this in to finish.');
        return;
      }
    }
    const artist = await getArtistProfile(token).catch(() => null);
    navigate(artist?.isVerified === false ? '/artist/pending' : '/artist/dashboard', { replace: true });
  };

  const handleContinue = async () => {
    setError('');
    const payload = payloadFor(step);
    // Photo step with no photo: nothing to save, just move on.
    if (step === 5 && !payload) {
      setStep(6);
      return;
    }
    if (!payload) return;

    setSaving(true);
    try {
      const res = await saveOnboardingStep(token, step, payload);
      const latest = { ...form, ...(step === 2 ? { category: payload.category } : {}) };
      setForm(latest);
      if (step === 1) setUsername(payload.name);
      if (step === 3) setCity(payload.city);

      if (step >= TOTAL_STEPS) {
        await finish(res.completed, latest);
      } else {
        setStep(step + 1);
      }
    } catch (e) {
      setError(e?.message || 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
    else if (editMode) navigate(-1);
  };

  const handleLogout = () => {
    logout();
    navigate('/artist/login', { replace: true });
  };

  if (loading) return <div className="min-h-screen bg-surface grid place-items-center"><Spinner label="Loading your profile…" /></div>;
  if (loadError) return <div className="min-h-screen bg-surface p-6"><ErrorState message={loadError} onRetry={load} /></div>;

  const meta = STEP_META[step];
  const Icon = meta.icon;
  const isLast = step === TOTAL_STEPS;

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <div ref={topRef} className="bg-hero text-white pb-7 rounded-b-3xl">
        <div className="max-w-xl mx-auto px-5 pt-5">
          <div className="flex items-center justify-between mb-5">
            {step > 1 || editMode ? (
              <button type="button" onClick={handleBack} className="inline-flex items-center text-white/80 hover:text-white">
                <ArrowLeft className="w-5 h-5 mr-1.5" /> Back
              </button>
            ) : (
              <span className="font-bold text-lg">Gigzi</span>
            )}
            {editMode ? (
              <button type="button" onClick={() => navigate('/artist/dashboard')} className="text-sm text-white/80 hover:text-white">
                Cancel
              </button>
            ) : (
              <button type="button" onClick={handleLogout} className="inline-flex items-center text-sm text-white/70 hover:text-white">
                <LogOut className="w-4 h-4 mr-1" /> Log out
              </button>
            )}
          </div>
          <p className="text-white/75 text-sm mb-2">
            {editMode ? 'Edit profile' : 'Set up your artist profile'} · Step {step} of {TOTAL_STEPS}
          </p>
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <div key={i} className={`flex-1 h-1.5 rounded-full ${i < step ? 'bg-white' : 'bg-white/25'}`} />
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 w-full max-w-xl mx-auto px-5 pt-7 pb-36">
        <div className="w-12 h-12 rounded-2xl bg-brand-600/10 text-brand-600 grid place-items-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-2">{meta.title}</h1>
        <p className="text-gray-600 mb-6">{meta.text}</p>

        {step === 1 && (
          <input
            autoFocus
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && handleContinue()}
            placeholder="e.g. DJ Arjun"
            maxLength={60}
            className={inputCls}
            autoComplete="name"
          />
        )}

        {step === 2 && (
          <CategoryStep
            loading={catsLoading}
            categories={categories}
            selected={form.eventcategories}
            primary={form.category}
            onChange={(eventcategories, category) => update({ eventcategories, category })}
          />
        )}

        {step === 3 && (
          <div>
            <input
              autoFocus
              value={form.city}
              onChange={(e) => update({ city: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && handleContinue()}
              placeholder="Type your city"
              className={inputCls}
              autoComplete="address-level2"
            />
            <div className="flex flex-wrap gap-2 mt-4">
              {CITY_SUGGESTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => update({ city: c })}
                  className={`px-4 py-2 rounded-full border-2 text-sm font-medium ${
                    form.city === c ? 'border-brand-600 bg-brand-600/10 text-brand-600' : 'border-gray-200 bg-white text-gray-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            {LANGUAGES.map((l) => {
              const on = form.languages.includes(l.code);
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() =>
                    update({ languages: on ? form.languages.filter((x) => x !== l.code) : [...form.languages, l.code] })
                  }
                  className={`w-full flex items-center justify-between p-4 rounded-2xl border-2 text-left ${
                    on ? 'border-brand-600 bg-brand-600/10' : 'border-gray-200 bg-white'
                  }`}
                >
                  <span>
                    <span className={`block font-semibold ${on ? 'text-brand-600' : 'text-ink'}`}>{l.name}</span>
                    <span className="text-sm text-gray-500">{l.nativeName}</span>
                  </span>
                  <CheckDot on={on} />
                </button>
              );
            })}
          </div>
        )}

        {step === 5 && <PhotoStep photo={form.profilePhoto} onChange={(profilePhoto) => update({ profilePhoto })} onError={setError} />}

        {step === 6 && (
          <textarea
            autoFocus
            rows={4}
            value={form.address}
            onChange={(e) => update({ address: e.target.value })}
            placeholder="House / flat, street, area, city, pincode"
            className={`${inputCls} resize-none`}
            autoComplete="street-address"
          />
        )}

        {step === 7 && (
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-gray-700">UPI ID</span>
              <input
                value={form.upiId}
                onChange={(e) => update({ upiId: e.target.value })}
                placeholder="name@oksbi"
                className={`${inputCls} mt-1.5`}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <div className="flex items-center gap-3 text-xs text-gray-400 uppercase tracking-wide">
              <div className="flex-1 h-px bg-gray-200" /> or <div className="flex-1 h-px bg-gray-200" />
            </div>
            <label className="block">
              <span className="text-sm font-semibold text-gray-700">UPI-linked mobile number</span>
              <input
                value={form.upiMobile}
                onChange={(e) => update({ upiMobile: e.target.value })}
                placeholder="10-digit mobile number"
                inputMode="numeric"
                maxLength={14}
                className={`${inputCls} mt-1.5`}
              />
            </label>
            <p className="text-xs text-gray-500">Double-check this. Payouts sent to a wrong UPI can't be reversed.</p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-5 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
            {error}
          </p>
        )}
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-gray-100 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-xl mx-auto px-5 py-4">
          <button
            type="button"
            onClick={handleContinue}
            disabled={saving || (step === 2 && catsLoading)}
            className="w-full rounded-2xl py-4 font-bold text-white bg-brand-600 hover:bg-brand-700 disabled:bg-gray-300 inline-flex items-center justify-center"
          >
            {saving && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
            {step === 5 && !form.profilePhoto ? 'Skip for now' : isLast ? (editMode ? 'Save changes' : 'Finish') : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CheckDot({ on }) {
  return (
    <span className={`w-7 h-7 rounded-full grid place-items-center shrink-0 ${on ? 'bg-brand-600 text-white' : 'border-2 border-gray-300'}`}>
      {on && <Check className="w-4 h-4" />}
    </span>
  );
}

export function CategoryStep({ loading, categories, selected, primary, onChange }) {
  const [query, setQuery] = useState('');
  const primaryId = useMemo(() => {
    const match = categories.find((c) => c.name === primary && selected.includes(String(c._id)));
    return match ? String(match._id) : selected[0];
  }, [categories, primary, selected]);

  if (loading) return <Spinner label="Loading categories…" />;
  if (!categories.length) return <p className="text-gray-600">Couldn't load categories. Check your connection and try again.</p>;

  const q = query.trim().toLowerCase();
  // Selected first (in the order picked), then the rest.
  const ordered = [
    ...selected.map((id) => categories.find((c) => String(c._id) === id)).filter(Boolean),
    ...categories.filter((c) => !selected.includes(String(c._id))),
  ].filter((c) => !q || c.name.toLowerCase().includes(q));

  const toggle = (cat) => {
    const id = String(cat._id);
    if (selected.includes(id)) {
      const next = selected.filter((x) => x !== id);
      const nextPrimary = id === primaryId ? categories.find((c) => String(c._id) === next[0])?.name || '' : primary;
      onChange(next, nextPrimary);
    } else {
      onChange([...selected, id], selected.length ? primary : cat.name);
    }
  };

  return (
    <div>
    <div className="relative mb-4">
      <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={`Search ${categories.length} categories`}
        className={`${inputCls} pl-11`}
      />
    </div>
    {selected.length > 0 && (
      <p className="text-sm text-gray-600 mb-3">{selected.length} selected</p>
    )}
    {ordered.length === 0 && <p className="text-gray-500 text-sm py-6 text-center">No category matches “{query}”.</p>}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {ordered.map((cat) => {
        const id = String(cat._id);
        const on = selected.includes(id);
        const isPrimary = on && id === primaryId;
        return (
          <div
            key={id}
            className={`flex items-center gap-3 p-3 rounded-2xl border-2 ${on ? 'border-brand-600 bg-brand-600/10' : 'border-gray-200 bg-white'}`}
          >
            <button type="button" onClick={() => toggle(cat)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
              <CategoryThumb src={cat.image} />
              <span className="min-w-0">
                <span className={`block font-semibold truncate ${on ? 'text-brand-600' : 'text-ink'}`}>{cat.name}</span>
                {isPrimary && <span className="text-xs text-brand-600">Main category</span>}
              </span>
            </button>
            {on && !isPrimary && (
              <button type="button" onClick={() => onChange(selected, cat.name)} className="text-xs font-medium text-brand-600 underline shrink-0">
                Make main
              </button>
            )}
            <button type="button" onClick={() => toggle(cat)} aria-label={on ? `Remove ${cat.name}` : `Add ${cat.name}`}>
              <CheckDot on={on} />
            </button>
          </div>
        );
      })}
    </div>
    </div>
  );
}

function CategoryThumb({ src }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return <img src={src} alt="" onError={() => setBroken(true)} className="w-11 h-11 rounded-xl object-cover shrink-0" loading="lazy" />;
  }
  return (
    <span className="w-11 h-11 rounded-xl bg-gray-100 grid place-items-center shrink-0">
      <Mic2 className="w-5 h-5 text-gray-500" />
    </span>
  );
}

function PhotoStep({ photo, onChange, onError }) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return onError('Please choose an image file.');
    if (file.size > 10 * 1024 * 1024) return onError('That photo is over 10 MB. Please choose a smaller one.');
    onError('');
    setUploading(true);
    try {
      const { url } = await uploadToCloudinary(file);
      onChange(url);
    } catch (err) {
      onError(err?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="relative w-44 h-44 rounded-full overflow-hidden bg-white border-4 border-dashed border-gray-300 grid place-items-center hover:border-brand-600"
      >
        {photo ? (
          <img src={photo} alt="Your profile" className="w-full h-full object-cover" />
        ) : (
          <span className="flex flex-col items-center text-gray-500">
            <Camera className="w-9 h-9 mb-2" />
            <span className="text-sm font-medium">Tap to upload</span>
          </span>
        )}
        {uploading && (
          <span className="absolute inset-0 bg-black/40 grid place-items-center">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </span>
        )}
      </button>
      {photo && !uploading && (
        <button type="button" onClick={() => inputRef.current?.click()} className="mt-4 text-sm font-semibold text-brand-600">
          Change photo
        </button>
      )}
      <p className="text-xs text-gray-500 mt-4 text-center max-w-xs">A clear, well-lit photo of your face or of you performing works best.</p>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={pick} />
    </div>
  );
}
