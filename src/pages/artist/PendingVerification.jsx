import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  Mail,
  Pencil,
  Images,
  LogOut,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { getArtistProfile, getOnboardingStatus, LANGUAGES } from '../../utils/artistOnboarding';
import { Spinner, card } from '../../components/ui/PageShell';

const POLL_MS = 30000;

const maskUpi = (p) => {
  if (p?.upiId) {
    const [user, bank] = String(p.upiId).split('@');
    return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${bank || ''}`;
  }
  if (p?.upiMobile) return `••••••${String(p.upiMobile).slice(-4)}`;
  return null;
};

export default function PendingVerification() {
  const navigate = useNavigate();
  const { token, logout } = useAuthStore();
  const [artist, setArtist] = useState(null);
  const [checking, setChecking] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);

  const check = useCallback(async () => {
    if (!token) return;
    setChecking(true);
    try {
      const status = await getOnboardingStatus(token);
      if (!status.completed) {
        navigate('/artist/onboarding', { replace: true });
        return;
      }
      const a = await getArtistProfile(token);
      setArtist(a);
      if (a?.isVerified === true) {
        navigate('/artist/dashboard', { replace: true });
        return;
      }
      setLastChecked(new Date());
    } catch {
      // keep showing the last known state; next poll retries
    } finally {
      setChecking(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    check();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') check();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [check]);

  const handleLogout = () => {
    logout();
    navigate('/artist/login', { replace: true });
  };

  if (!artist && checking) {
    return <div className="min-h-screen bg-surface grid place-items-center"><Spinner label="Checking your status…" /></div>;
  }

  const p = artist?.artistProfile || {};
  const categories = (artist?.eventcategories || p.eventcategories || [])
    .map((c) => (typeof c === 'object' ? c?.name : null))
    .filter(Boolean);
  const langs = (p.languages || []).map((code) => LANGUAGES.find((l) => l.code === code)?.name || code);
  const blocked = artist?.isBlocked === true;

  const rows = [
    ['Name', p.name || artist?.name],
    ['Categories', categories.join(', ') || p.category],
    ['City', p.city || artist?.city],
    ['Languages', langs.join(', ')],
    ['Payout UPI', maskUpi(p)],
  ].filter(([, v]) => v);

  return (
    <div className="min-h-screen bg-surface">
      <div className="bg-hero text-white pb-16 rounded-b-3xl">
        <div className="max-w-xl mx-auto px-5 pt-5">
          <div className="flex items-center justify-between mb-8">
            <span className="font-bold text-lg">Gigzi</span>
            <button type="button" onClick={handleLogout} className="inline-flex items-center text-sm text-white/75 hover:text-white">
              <LogOut className="w-4 h-4 mr-1" /> Log out
            </button>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-4">
              {p.profilePhoto ? (
                <img src={p.profilePhoto} alt="" className="w-24 h-24 rounded-full object-cover border-4 border-white/30" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-white/15 grid place-items-center text-3xl font-bold">
                  {(p.name || artist?.name || 'A').charAt(0).toUpperCase()}
                </div>
              )}
              <span className={`absolute -bottom-1 -right-1 w-9 h-9 rounded-full grid place-items-center border-4 border-brand-700 ${blocked ? 'bg-red-500' : 'bg-amber-400'}`}>
                {blocked ? <ShieldAlert className="w-4 h-4 text-white" /> : <Clock className="w-4 h-4 text-ink" />}
              </span>
            </div>
            <h1 className="text-2xl font-bold">{blocked ? 'Account on hold' : 'Profile under review'}</h1>
            <p className="text-white/80 mt-2 max-w-sm">
              {blocked
                ? artist?.blockedReason || 'Your account has been put on hold. Please contact support.'
                : 'Thanks for signing up! Our team is reviewing your profile. This usually takes 24–48 hours.'}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-5 -mt-10 pb-12 space-y-4">
        <div className={`${card} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-ink">What you submitted</h2>
            <Link to="/artist/onboarding?edit=1" className="inline-flex items-center text-sm font-semibold text-brand-600">
              <Pencil className="w-4 h-4 mr-1" /> Edit
            </Link>
          </div>
          <dl className="divide-y divide-gray-100">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
                <dt className="text-gray-500 shrink-0">{k}</dt>
                <dd className="text-ink font-medium text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {!blocked && (
          <div className={`${card} p-5`}>
            <h2 className="font-bold text-ink mb-3">What happens next</h2>
            <ol className="space-y-3 text-sm">
              {[
                ['Profile submitted', true],
                ['Gigzi team reviews your details (24–48 hours)', false],
                ['You get your full dashboard: slots, bookings and payouts', false],
              ].map(([label, done], i) => (
                <li key={label} className="flex items-start gap-3">
                  {done ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                  ) : (
                    <span className="w-5 h-5 rounded-full border-2 border-gray-300 text-[10px] font-bold text-gray-500 grid place-items-center shrink-0">
                      {i + 1}
                    </span>
                  )}
                  <span className={done ? 'text-ink' : 'text-gray-600'}>{label}</span>
                </li>
              ))}
            </ol>
            <Link
              to="/artist/portfolio"
              className="mt-5 flex items-center gap-3 rounded-2xl bg-brand-600/10 p-4 text-ink hover:bg-brand-600/15"
            >
              <Images className="w-6 h-6 text-brand-600 shrink-0" />
              <span className="text-sm">
                <span className="font-semibold block">Add photos & videos of your work</span>
                A strong portfolio helps you get approved faster and booked more.
              </span>
            </Link>
          </div>
        )}

        <button
          type="button"
          onClick={check}
          disabled={checking}
          className="w-full rounded-2xl py-4 font-bold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60 inline-flex items-center justify-center"
        >
          <RefreshCw className={`w-5 h-5 mr-2 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Checking…' : 'Check status'}
        </button>
        {lastChecked && (
          <p className="text-center text-xs text-gray-500">
            Last checked {lastChecked.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · we check again automatically
          </p>
        )}

        <a
          href="mailto:official@gigzi.in?subject=Artist%20verification"
          className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-700 py-3"
        >
          <Mail className="w-4 h-4" /> Need help? official@gigzi.in
        </a>
      </div>
    </div>
  );
}
