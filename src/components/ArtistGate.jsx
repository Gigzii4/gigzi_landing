import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { resolveArtistHome } from '../utils/artistOnboarding';
import { Spinner } from './ui/PageShell';

// Tokens already confirmed as onboarded + verified this session, so tab
// switches between dashboard / slots / wallet don't re-check every time.
const cleared = new Set();

/**
 * Sends an artist to onboarding or the pending-verification screen when
 * they aren't ready for the full dashboard yet (same rule as the app).
 */
export default function ArtistGate({ children }) {
  const { token } = useAuthStore();
  const location = useLocation();
  const [target, setTarget] = useState(() => (cleared.has(token) ? '/artist/dashboard' : null));

  useEffect(() => {
    if (!token || cleared.has(token)) return;
    let alive = true;
    resolveArtistHome(token).then((path) => {
      if (!alive) return;
      if (path === '/artist/dashboard') cleared.add(token);
      setTarget(path);
    });
    return () => {
      alive = false;
    };
  }, [token]);

  if (!target) return <div className="py-24"><Spinner label="Loading…" /></div>;
  if (target !== '/artist/dashboard' && target !== location.pathname) return <Navigate to={target} replace />;
  return children;
}
