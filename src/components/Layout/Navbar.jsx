import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useState } from 'react';
import { Menu, X, LogOut, Bell } from 'lucide-react';
import { initials, gradientFor, Logo } from '../ui/kit';

const linkCls = ({ isActive }) =>
  `px-3.5 py-2 rounded-full text-sm font-semibold transition ${
    isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:text-white hover:bg-white/8'
  }`;

export default function Navbar() {
  const { token, username, role, logout } = useAuthStore();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isArtist = token && role === 'artist';

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMenuOpen(false);
  };

  const links = !token
    ? [
        { to: '/home', label: 'Browse' },
        { to: '/search', label: 'Search' },
      ]
    : isArtist
      ? [
          { to: '/artist/dashboard', label: 'Dashboard' },
          { to: '/artist/slots', label: 'Slots' },
          { to: '/artist/wallet', label: 'Wallet' },
          { to: '/artist/portfolio', label: 'Portfolio' },
        ]
      : [
          { to: '/home', label: 'Home' },
          { to: '/search', label: 'Search' },
          { to: '/orders', label: 'Bookings' },
          { to: '/support', label: 'Help' },
        ];

  return (
    <nav className="bg-hero-1/95 backdrop-blur-md sticky top-0 z-50 border-b border-white/8 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-4">
          <Link to="/" aria-label="Gigzi home">
            <Logo />
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkCls}>
                {l.label}
              </NavLink>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {token ? (
              <>
                {!isArtist && (
                  <Link to="/notifications" className="w-10 h-10 rounded-full grid place-items-center text-white/80 hover:text-white hover:bg-white/10" aria-label="Notifications">
                    <Bell className="w-5 h-5" />
                  </Link>
                )}
                <Link
                  to={isArtist ? '/artist/profile' : '/account'}
                  className="hidden md:inline-flex items-center gap-2 rounded-full pl-1 pr-3.5 py-1 hover:bg-white/10"
                >
                  <span className="w-8 h-8 rounded-full grid place-items-center text-white text-xs font-extrabold" style={{ background: gradientFor(username || 'G') }}>
                    {initials(username || 'G')}
                  </span>
                  <span className="text-sm font-semibold text-white max-w-32 truncate">{username || 'Account'}</span>
                </Link>
                <button onClick={handleLogout} className="hidden md:grid w-10 h-10 rounded-full place-items-center text-white/60 hover:text-white hover:bg-white/10" aria-label="Log out" title="Log out">
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex px-4 py-2 rounded-full text-sm font-semibold text-white/85 hover:text-white hover:bg-white/10">
                  Log in
                </Link>
                <Link to="/preauth" className="inline-flex px-4 sm:px-5 py-2 rounded-full text-sm font-bold bg-accent text-white shadow-glow hover:bg-accent-600 transition">
                  Get started
                </Link>
              </>
            )}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden w-10 h-10 rounded-full grid place-items-center text-white hover:bg-white/10"
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMenuOpen}
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {isMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-hero-1">
          <div className="px-4 pt-2 pb-4 space-y-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                onClick={() => setIsMenuOpen(false)}
                className={({ isActive }) => `block px-4 py-3 rounded-2xl font-semibold ${isActive ? 'bg-white/10 text-white' : 'text-white/75'}`}
              >
                {l.label}
              </NavLink>
            ))}
            {token ? (
              <>
                <NavLink
                  to={isArtist ? '/artist/profile' : '/account'}
                  onClick={() => setIsMenuOpen(false)}
                  className="block px-4 py-3 rounded-2xl font-semibold text-white/75"
                >
                  {isArtist ? 'My profile' : 'Account'}
                </NavLink>
                <button onClick={handleLogout} className="block w-full text-left px-4 py-3 rounded-2xl font-semibold text-accent">
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setIsMenuOpen(false)} className="block px-4 py-3 rounded-2xl font-semibold text-white/75">
                  Log in
                </Link>
                <Link to="/artist/signup" onClick={() => setIsMenuOpen(false)} className="block px-4 py-3 rounded-2xl font-semibold text-white/75">
                  Join as artist
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
