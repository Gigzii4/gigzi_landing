import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Search, Package, User, LayoutDashboard, CalendarDays, Wallet, CircleUser, LogIn } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const CLIENT_TABS = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/orders', label: 'Orders', icon: Package },
  { to: '/account', label: 'Account', icon: User },
];

const ARTIST_TABS = [
  { to: '/artist/dashboard', label: 'Bookings', icon: LayoutDashboard },
  { to: '/artist/slots', label: 'Slots', icon: CalendarDays },
  { to: '/artist/wallet', label: 'Wallet', icon: Wallet },
  { to: '/artist/profile', label: 'Me', icon: CircleUser },
];

const GUEST_TABS = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/login', label: 'Log in', icon: LogIn },
];

const NAV_HEIGHT = '4rem';

/** App-style tab bar for phones (hidden on md+ where the top navbar has the links). */
export default function BottomNav() {
  const { token, role } = useAuthStore();
  const tabs = !token ? GUEST_TABS : role === 'artist' ? ARTIST_TABS : CLIENT_TABS;

  // Lets floating UI (e.g. the install banner) sit above the tab bar.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bottom-nav-h', NAV_HEIGHT);
    return () => root.style.removeProperty('--bottom-nav-h');
  }, []);

  return (
    <nav
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-line shadow-[0_-8px_24px_-16px_rgb(11_15_46/0.25)] pb-[env(safe-area-inset-bottom)]"
      aria-label="Main"
    >
      <ul className="flex" style={{ height: NAV_HEIGHT }}>
        {tabs.map(({ to, label, icon }) => {
          const Icon = icon;
          return (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                `h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
                  isActive ? 'text-ink font-bold' : 'text-ink-soft/70 hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`flex items-center justify-center rounded-full px-4 py-1 transition ${isActive ? 'bg-gradient-to-r from-brand-600 to-accent text-white shadow-glow' : ''}`}>
                    <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
          );
        })}
      </ul>
    </nav>
  );
}
