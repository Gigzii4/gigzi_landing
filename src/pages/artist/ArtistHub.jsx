import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronRight,
  Clock,
  Images,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Star,
  Wallet,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { getArtistProfile, LANGUAGES } from '../../utils/artistOnboarding';
import { Badge, PhotoOrInitials, categoryNamesOf } from '../../components/ui/kit';
import { Spinner, ErrorState, card } from '../../components/ui/PageShell';

/** Artist's "me" page: who they are + every tool, like the app's profile tab. */
export default function ArtistHub() {
  const navigate = useNavigate();
  const { token, logout } = useAuthStore();
  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setArtist(await getArtistProfile(token));
    } catch (e) {
      setError(e?.message || 'Could not load your profile');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLogout = () => {
    logout();
    navigate('/artist/login', { replace: true });
  };

  if (loading) return <Spinner label="Loading your profile…" />;
  if (error) return <div className="max-w-xl mx-auto p-4"><ErrorState message={error} onRetry={load} /></div>;

  const p = artist?.artistProfile || {};
  const name = p.name || artist?.name || 'Artist';
  const cats = categoryNamesOf(artist || {});
  const langs = (p.languages || []).map((c) => LANGUAGES.find((l) => l.code === c)?.name || c);

  const groups = [
    {
      title: 'Work',
      items: [
        { to: '/artist/dashboard', icon: LayoutDashboard, label: 'Bookings', hint: 'Orders from clients' },
        { to: '/artist/slots', icon: CalendarDays, label: 'Availability', hint: 'Open or close dates' },
        { to: '/artist/portfolio', icon: Images, label: 'Portfolio', hint: 'Photos & videos of your work' },
        { to: '/artist/inventory', icon: Package, label: 'Inventory', hint: 'Products & materials' },
      ],
    },
    {
      title: 'Growth',
      items: [
        { to: '/artist/analytics', icon: BarChart3, label: 'Analytics', hint: 'Earnings & booking trends' },
        { to: '/artist/reviews', icon: Star, label: 'Reviews', hint: 'What clients say' },
        { to: '/artist/wallet', icon: Wallet, label: 'Wallet & payouts', hint: 'Balance and UPI' },
      ],
    },
    {
      title: 'Account',
      items: [
        { to: '/artist/edit-profile', icon: Pencil, label: 'Edit profile', hint: 'Photo, name, city, categories, payouts' },
        { to: '/artist/notifications', icon: Bell, label: 'Notifications', hint: 'Booking & payout alerts' },
        { href: 'mailto:official@gigzi.in?subject=Artist%20support', icon: LifeBuoy, label: 'Help & support', hint: 'official@gigzi.in' },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-hero text-white relative pb-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 flex flex-col items-center text-center relative">
          <div className="w-24 h-24 rounded-3xl overflow-hidden border-4 border-white/25 shadow-lift">
            <PhotoOrInitials src={p.profilePhoto} name={name} size={240} className="w-full h-full" textClass="text-3xl" />
          </div>
          <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold capitalize">{String(name).toLowerCase()}</h1>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm text-white/75">
            {(p.city || artist?.city) && (
              <span className="inline-flex items-center"><MapPin className="w-4 h-4 mr-1" />{p.city || artist?.city}</span>
            )}
            {artist?.isVerified ? (
              <Badge tone="mint"><BadgeCheck className="w-3.5 h-3.5" />Verified</Badge>
            ) : (
              <Badge tone="sun"><Clock className="w-3.5 h-3.5" />Under review</Badge>
            )}
          </div>
          {(cats.length > 0 || langs.length > 0) && (
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {cats.slice(0, 4).map((c) => (
                <span key={c} className="glass rounded-full px-3 py-1 text-xs font-semibold">{c}</span>
              ))}
              {langs.length > 0 && <span className="glass rounded-full px-3 py-1 text-xs font-semibold">{langs.join(' · ')}</span>}
            </div>
          )}
          <Link
            to={`/artist/${artist?._id || ''}`}
            className="mt-5 text-sm font-semibold text-white/80 underline underline-offset-4 hover:text-white"
          >
            See my public profile
          </Link>
        </div>
        <div className="absolute -bottom-px inset-x-0 h-8 bg-surface rounded-t-[2rem]" />
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-4 pb-16 space-y-6 relative">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft mb-2 px-1">{g.title}</h2>
            <div className={`${card} divide-y divide-line overflow-hidden`}>
              {g.items.map((item) => {
                const Icon = item.icon;
                const inner = (
                  <>
                    <span className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-ink">{item.label}</span>
                      <span className="block text-sm text-ink-soft truncate">{item.hint}</span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-ink-soft/60 shrink-0" />
                  </>
                );
                const cls = 'flex items-center gap-3.5 px-4 py-3.5 hover:bg-brand-50/60 transition';
                return item.href ? (
                  <a key={item.label} href={item.href} className={cls}>{inner}</a>
                ) : (
                  <Link key={item.label} to={item.to} className={cls}>{inner}</Link>
                );
              })}
            </div>
          </section>
        ))}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-3xl border-2 border-line bg-white py-3.5 font-bold text-accent-600 hover:border-accent/40 hover:bg-accent-50 transition"
        >
          <LogOut className="w-5 h-5" /> Log out
        </button>
      </div>
    </div>
  );
}
