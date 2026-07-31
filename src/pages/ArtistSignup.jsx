import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { postMethod } from '../utils/apiService';
import { useAuthStore } from '../store/authStore';
import { Phone, Lock, User, ArrowLeft, Brush } from 'lucide-react';
import { jwtDecode } from 'jwt-decode';
import {
  getApiBody,
  getSendOtpAlert,
  isValidIndianMobile,
  normalizeMobile,
} from '../utils/authApi';

export default function ArtistSignup() {
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const navigate = useNavigate();
  const { setToken, setUsername, setCity: setCityStore, setUser, setRole } = useAuthStore();

  const handleSignup = async () => {
    const mobileToSend = normalizeMobile(mobile);
    if (!mobileToSend || !otp || !name) {
      alert('Please fill all fields');
      return;
    }
    try {
      setLoading(true);
      const response = await postMethod('/v3/auth/artistSignup', {
        mobile: mobileToSend,
        otp,
        name,
      });
      const parsed = getApiBody(response);

      if (!parsed.ok) {
        alert(parsed.error || 'Signup failed');
        return;
      }

      const token = parsed.token;
      const userData = parsed.user;
      if (!token) {
        alert('Signup failed. Please try again.');
        return;
      }

      try {
        const decoded = jwtDecode(token);
        setToken(token);
        setUser(userData);
        setRole(decoded.role || userData?.role || 'artist');
        setUsername(name);
        setCityStore(userData?.city || decoded.city || '');
        navigate('/artist/dashboard');
      } catch {
        setToken(token);
        setUser(userData);
        setUsername(name);
        setCityStore(userData?.city || '');
        setRole('artist');
        navigate('/artist/dashboard');
      }
    } catch (error) {
      alert(error?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    if (!name.trim()) {
      alert('Please enter your name first');
      return;
    }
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
    <div className="min-h-screen bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#4D55CC] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
        <Link to="/preauth" className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-6">
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back
        </Link>

        <div className="flex items-center mb-6">
          <div className="w-12 h-12 bg-[#4D55CC] rounded-full flex items-center justify-center mr-3">
            <Brush className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-1">Artist Sign Up</h1>
            <p className="text-gray-600 text-sm">Join as an artist with WhatsApp OTP</p>
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <label className="flex items-center text-sm font-semibold text-gray-700 mb-2">
              <User className="w-4 h-4 mr-2" />
              Full Name
            </label>
            <input
              type="text"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
            />
          </div>

          <div>
            <label className="flex items-center text-sm font-semibold text-gray-700 mb-2">
              <Phone className="w-4 h-4 mr-2" />
              Mobile Number
            </label>
            <div className="flex items-center border border-gray-200 rounded-xl focus-within:ring-2 focus-within:ring-[#4D55CC]">
              <span className="pl-4 text-gray-500">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                placeholder="10-digit mobile number"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                maxLength={10}
                className="w-full px-4 py-3 border-0 rounded-xl focus:outline-none bg-transparent"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">OTP will be sent on WhatsApp</p>
          </div>

          {otpSent && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center text-sm font-semibold text-gray-700">
                  <Lock className="w-4 h-4 mr-2" />
                  Enter 6-digit OTP
                </label>
                <button
                  onClick={sendOtp}
                  disabled={otpLoading || mobile.length !== 10}
                  className={`text-xs px-3 py-1 rounded-full ${
                    otpLoading || mobile.length !== 10
                      ? 'bg-gray-200 text-gray-500'
                      : 'bg-[#4D55CC] text-white'
                  }`}
                >
                  {otpLoading ? 'Sending...' : 'Resend'}
                </button>
              </div>
              <input
                type="text"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
              />
            </div>
          )}

          {!otpSent ? (
            <button
              onClick={sendOtp}
              disabled={otpLoading || mobile.length !== 10 || !name}
              className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3 rounded-full font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {otpLoading ? 'Sending OTP...' : 'Send WhatsApp OTP'}
            </button>
          ) : (
            <button
              onClick={handleSignup}
              disabled={loading || otp.length !== 6}
              className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3 rounded-full font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Sign Up as Artist'}
            </button>
          )}

          <div className="text-center space-y-2">
            <div>
              <span className="text-gray-600">Already have an account? </span>
              <Link to="/artist/login" className="text-[#4D55CC] font-semibold hover:underline">
                Login
              </Link>
            </div>
            <div>
              <Link
                to="/artist/link-mobile"
                className="text-[#021d5c] font-semibold text-sm underline"
              >
                Registered with email? Link your mobile
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
