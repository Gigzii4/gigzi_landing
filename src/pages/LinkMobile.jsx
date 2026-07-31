import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, Lock } from 'lucide-react';
import { postMethod } from '../utils/apiService';
import { useAuthStore } from '../store/authStore';
import {
  getApiBody,
  getSendOtpAlert,
  isValidIndianMobile,
  normalizeMobile,
} from '../utils/authApi';
import { jwtDecode } from 'jwt-decode';

export default function LinkMobile() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const role =
    searchParams.get('role') === 'artist' || location.pathname.includes('/artist/')
      ? 'artist'
      : 'user';
  const navigate = useNavigate();
  const { setToken, setUsername, setCity, setUser, setRole } = useAuthStore();

  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  const title = useMemo(
    () => (role === 'artist' ? 'Link artist mobile' : 'Link your mobile'),
    [role]
  );

  const sendOtp = async () => {
    const emailToSend = String(email || '').trim().toLowerCase();
    const mobileToSend = normalizeMobile(mobile);

    if (!emailToSend || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailToSend)) {
      alert('Enter the email you registered with');
      return;
    }
    if (!isValidIndianMobile(mobileToSend)) {
      alert('Enter a valid 10-digit mobile number');
      return;
    }

    try {
      setOtpLoading(true);
      const response = await postMethod('/v3/auth/linkMobile/sendOtp', {
        email: emailToSend,
        mobile: mobileToSend,
        role,
      });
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

  const handleLink = async () => {
    const emailToSend = String(email || '').trim().toLowerCase();
    const mobileToSend = normalizeMobile(mobile);

    if (!emailToSend || !mobileToSend || otp.length !== 6) {
      alert('Enter email, mobile and 6-digit OTP');
      return;
    }

    try {
      setLoading(true);
      const response = await postMethod('/v3/auth/linkMobile/verify', {
        email: emailToSend,
        mobile: mobileToSend,
        otp,
        role,
      });
      const parsed = getApiBody(response);

      if (!parsed.ok) {
        alert(parsed.error || 'Could not link mobile');
        return;
      }

      const token = parsed.token;
      const userData = parsed.user;

      if (!token) {
        alert(parsed.message || 'Mobile linked. Please login.');
        navigate(role === 'artist' ? '/artist/login' : '/login');
        return;
      }

      try {
        const decoded = jwtDecode(token);
        const userRole = decoded.role || userData?.role || role;
        setToken(token);
        setUser(userData);
        setRole(userRole);
        setUsername(userData?.name || '');
        setCity(userData?.city || '');
        navigate(userRole === 'artist' ? '/artist/dashboard' : '/home');
      } catch {
        setToken(token);
        setUser(userData);
        setRole(role);
        setUsername(userData?.name || '');
        setCity(userData?.city || '');
        navigate(role === 'artist' ? '/artist/dashboard' : '/home');
      }
    } catch (error) {
      alert(error?.message || 'Could not link mobile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#4D55CC] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
        <Link
          to={role === 'artist' ? '/artist/login' : '/login'}
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-6"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back
        </Link>

        <h1 className="text-3xl font-bold text-gray-900 mb-2">{title}</h1>
        <p className="text-gray-600 mb-6 text-sm leading-relaxed">
          Already registered with email? Add your WhatsApp number to keep the same account
          and login with OTP.
        </p>

        <div className="bg-[#EEF6FF] border border-[#D6E6FF] rounded-2xl px-4 py-3 mb-6">
          <p className="text-[#021d5c] text-sm leading-5">
            Use the same email from your old Gigzi account. We’ll send a WhatsApp OTP to
            confirm your new mobile.
          </p>
        </div>

        <div className="space-y-5">
          <div>
            <label className="flex items-center text-sm font-semibold text-gray-700 mb-2">
              <Mail className="w-4 h-4 mr-2" />
              Registered email
            </label>
            <input
              type="email"
              placeholder="you@email.com"
              value={email}
              disabled={otpSent}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC] disabled:bg-gray-50"
            />
          </div>

          <div>
            <label className="flex items-center text-sm font-semibold text-gray-700 mb-2">
              <Phone className="w-4 h-4 mr-2" />
              WhatsApp mobile
            </label>
            <div className="flex items-center border border-gray-200 rounded-xl focus-within:ring-2 focus-within:ring-[#4D55CC]">
              <span className="pl-4 text-gray-500">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                placeholder="10-digit mobile number"
                value={mobile}
                disabled={otpSent}
                maxLength={10}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full px-4 py-3 border-0 rounded-xl focus:outline-none bg-transparent disabled:bg-transparent"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">OTP will be sent on WhatsApp</p>
          </div>

          {!otpSent ? (
            <button
              onClick={sendOtp}
              disabled={otpLoading || mobile.length !== 10 || !email}
              className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3 rounded-full font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {otpLoading ? 'Sending OTP...' : 'Send WhatsApp OTP'}
            </button>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="flex items-center text-sm font-semibold text-gray-700">
                    <Lock className="w-4 h-4 mr-2" />
                    Enter WhatsApp OTP
                  </label>
                  <button
                    onClick={sendOtp}
                    disabled={otpLoading}
                    className="text-xs text-[#4D55CC] font-semibold"
                  >
                    {otpLoading ? 'Sending...' : 'Resend'}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  maxLength={6}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-center text-xl tracking-[0.3em] font-bold focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
                />
              </div>

              <button
                onClick={handleLink}
                disabled={loading || otp.length !== 6}
                className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3 rounded-full font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {loading ? 'Linking...' : 'Verify & link mobile'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                }}
                className="w-full text-sm text-gray-500 hover:text-gray-800"
              >
                Change email / mobile
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
