import { useState, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { postMethod } from '../utils/apiService';
import { useAuthStore } from '../store/authStore';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '../components/ui/kit';
import { jwtDecode } from 'jwt-decode';
import {
  getApiBody,
  getSendOtpAlert,
  isValidIndianMobile,
  normalizeMobile,
} from '../utils/authApi';

function safeNextPath(raw) {
  if (!raw || typeof raw !== 'string') return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

function loginCopy(nextPath) {
  if (nextPath?.startsWith('/booking')) {
    return {
      title: 'Complete your booking',
      subtitle: 'Enter your mobile to sign in and continue payment.',
      cta: 'Continue to booking',
    };
  }
  return {
    title: 'Log in',
    subtitle: 'Book artists and manage your orders on Gigzi.',
    cta: 'Log in',
  };
}

export default function Login() {
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));
  const copy = useMemo(() => loginCopy(nextPath), [nextPath]);
  const { setToken, setUsername, setCity, setUser, setRole } = useAuthStore();

  const goAfterLogin = (userRole) => {
    if (userRole === 'artist') {
      navigate('/artist/dashboard');
      return;
    }
    navigate(nextPath || '/home');
  };

  const handleLogin = async () => {
    const mobileToSend = normalizeMobile(mobile);
    if (!mobileToSend || !otp) {
      alert('Please enter mobile number and OTP');
      return;
    }
    try {
      setLoading(true);
      const response = await postMethod('/v3/auth/login', { mobile: mobileToSend, otp });
      const parsed = getApiBody(response);

      if (!parsed.ok) {
        alert(parsed.error || 'Login failed');
        return;
      }

      const token = parsed.token;
      const userData = parsed.user;
      if (!token) {
        alert('Login failed. Please try again.');
        return;
      }

      const userWithMobile = {
        ...(userData || {}),
        mobile: userData?.mobile || mobileToSend,
      };

      try {
        const decoded = jwtDecode(token);
        const userRole = decoded.role || userWithMobile?.role || 'user';
        setToken(token);
        setUser(userWithMobile);
        setRole(userRole);
        setUsername(userWithMobile?.name || decoded.name || '');
        setCity(userWithMobile?.city || decoded.city || '');
        try {
          sessionStorage.setItem('gigzi_last_mobile', mobileToSend);
        } catch {
          /* ignore */
        }
        goAfterLogin(userRole);
      } catch {
        setToken(token);
        setUser(userWithMobile);
        setRole(userWithMobile?.role || 'user');
        setUsername(userWithMobile?.name || '');
        setCity(userWithMobile?.city || '');
        try {
          sessionStorage.setItem('gigzi_last_mobile', mobileToSend);
        } catch {
          /* ignore */
        }
        goAfterLogin(userWithMobile?.role || 'user');
      }
    } catch (error) {
      alert(error?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    const mobileToSend = normalizeMobile(mobile);
    if (!isValidIndianMobile(mobileToSend)) {
      alert('Please enter a valid 10-digit mobile number');
      return;
    }

    try {
      setOtpLoading(true);
      const response = await postMethod('/v3/auth/sendOtp', { mobile: mobileToSend });
      const parsed = getApiBody(response);
      const alertInfo = getSendOtpAlert(parsed);
      alert(alertInfo.message);
      if (parsed.ok) setOtpSent(true);
    } catch (error) {
      alert(error?.message || 'Failed to send OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-hero flex flex-col">
      <header className="px-5 pt-5 pb-2 flex items-center justify-between max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate('/home');
          }}
          className="glass inline-flex items-center rounded-full pl-2.5 pr-4 py-1.5 text-white/90 hover:bg-white/20 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Back
        </button>
        <Logo />
      </header>

      <main className="flex-1 flex items-start sm:items-center justify-center px-4 pb-10 pt-6">
        <div className="w-full max-w-sm bg-white rounded-4xl shadow-2xl shadow-black/30 p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-ink mb-1">{copy.title}</h1>
          <p className="text-sm text-gray-500 mb-7 leading-relaxed">{copy.subtitle}</p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Mobile
              </label>
              <div className="flex items-center rounded-2xl border border-gray-200 bg-surface focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20">
                <span className="pl-4 text-sm font-medium text-gray-500">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  maxLength={10}
                  className="w-full px-3 py-3.5 bg-transparent border-0 rounded-2xl focus:outline-none text-ink"
                />
              </div>
              <p className="mt-1.5 text-xs text-gray-400">OTP via WhatsApp</p>
            </div>

            {otpSent ? (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    OTP
                  </label>
                  <button
                    type="button"
                    onClick={sendOtp}
                    disabled={otpLoading || mobile.length !== 10}
                    className="text-xs font-semibold text-brand-600 disabled:text-gray-300"
                  >
                    {otpLoading ? 'Sending…' : 'Resend'}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="••••••"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-surface focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 text-center text-xl font-semibold tracking-[0.35em] text-ink"
                />
              </div>
            ) : null}

            {!otpSent ? (
              <button
                type="button"
                onClick={sendOtp}
                disabled={otpLoading || mobile.length !== 10}
                className="w-full bg-accent text-white py-3.5 rounded-full font-bold shadow-glow hover:bg-accent-600 disabled:opacity-40 disabled:shadow-none transition"
              >
                {otpLoading ? 'Sending…' : 'Send OTP'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                disabled={loading || otp.length !== 6}
                className="w-full bg-accent text-white py-3.5 rounded-full font-bold shadow-glow hover:bg-accent-600 disabled:opacity-40 disabled:shadow-none transition"
              >
                {loading ? 'Signing in…' : copy.cta}
              </button>
            )}
          </div>

          <div className="mt-8 pt-5 border-t border-line space-y-2.5 text-center text-sm text-gray-500">
            <p>
              New here?{' '}
              <Link to="/signup" className="text-ink font-semibold hover:underline">
                Sign up
              </Link>
            </p>
            <p>
              Artist?{' '}
              <Link to="/artist/login" className="text-ink font-semibold hover:underline">
                Artist login
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
