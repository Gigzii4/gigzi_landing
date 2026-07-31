import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod } from '../utils/apiService';
import { formatMobile, getInitials } from '../utils/authApi';
import {
  Package,
  Heart,
  Settings,
  MapPin,
  LogOut,
  Edit,
  ShoppingCart,
  Bell,
  History,
  Tag,
  HelpCircle,
  Info,
  FileText,
  Lock,
  MessageCircle,
} from 'lucide-react';

export default function Account() {
  const { username, city, token, logout, setUsername, setCity } = useAuthStore();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(true);
  const [userStats, setUserStats] = useState({
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    wishlistItems: 0,
    cartItems: 0,
  });

  useEffect(() => {
    const fetchUserData = async () => {
      if (!token) return;
      try {
        setLoading(true);
        const [profileRes, statsRes] = await Promise.all([
          getMethod('/client/profile', token),
          getMethod('/client/stats', token).catch(() => null),
        ]);

        if (profileRes?.success || profileRes?.data) {
          const data = profileRes.data || profileRes;
          if (data.name) setUsername?.(data.name);
          if (data.city) setCity?.(data.city);
          if (data.mobile) setMobile(data.mobile);
        }

        if (statsRes?.success && statsRes?.data) {
          setUserStats({
            totalOrders: statsRes.data.totalOrders || 0,
            pendingOrders: statsRes.data.pendingOrders || 0,
            completedOrders: statsRes.data.completedOrders || 0,
            wishlistItems: statsRes.data.wishlistItems || 0,
            cartItems: statsRes.data.cartItems || 0,
          });
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchUserData();
  }, [token, setUsername, setCity]);

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      logout();
      navigate('/');
    }
  };

  const quickActions = [
    { icon: Package, label: 'My Orders', path: '/orders', count: userStats.totalOrders },
    { icon: ShoppingCart, label: 'Cart', path: '/cart', count: userStats.cartItems },
    { icon: Heart, label: 'Wishlist', path: '/wishlist', count: userStats.wishlistItems },
    { icon: MapPin, label: 'Addresses', path: '/account/addresses' },
  ];

  const menuSections = [
    {
      title: 'Account',
      items: [
        { icon: Edit, label: 'Edit Profile', path: '/account/edit', hint: 'Name, city & address' },
        { icon: Bell, label: 'Notifications', path: '/notifications', hint: 'Order updates & alerts' },
        { icon: History, label: 'Recently Viewed', path: '/recently-viewed', hint: "Artists you've browsed" },
        { icon: Tag, label: 'Coupons & Discounts', path: '/coupons', hint: 'Save on bookings' },
      ],
    },
    {
      title: 'Preferences',
      items: [
        { icon: Settings, label: 'Settings', path: '/account/settings', hint: 'App preferences' },
      ],
    },
    {
      title: 'Support',
      items: [
        { icon: HelpCircle, label: 'Help & Support', path: '/support' },
        { icon: Info, label: 'About Gigzi', path: '/about' },
        { icon: Lock, label: 'Privacy Policy', path: '/privacy' },
        { icon: FileText, label: 'Terms & Conditions', path: '/terms' },
      ],
    },
  ];

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#021d5c]" />
        <p className="text-gray-500 mt-4">Loading...</p>
      </div>
    );
  }

  const displayMobile = formatMobile(mobile);

  return (
    <div className="bg-[#F7F8FC] min-h-[calc(100vh-4rem)] pb-10">
      {/* Hero — matches mobile Account */}
      <div className="bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] pb-14">
        <div className="max-w-lg mx-auto px-5 pt-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-white/70 text-sm font-medium tracking-wide uppercase">Gigzi</span>
            <button
              onClick={() => navigate('/account/edit')}
              className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
              aria-label="Edit profile"
            >
              <Edit className="w-4 h-4 text-white" />
            </button>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="w-[92px] h-[92px] rounded-full flex items-center justify-center mb-4 border-[3px] border-white/45 bg-white/18">
              <span className="text-white text-3xl font-bold tracking-widest">
                {getInitials(username)}
              </span>
            </div>
            <h1 className="text-white text-2xl font-bold">{username || 'User'}</h1>

            {displayMobile ? (
              <div className="flex items-center mt-2 bg-white/12 px-3 py-1.5 rounded-full">
                <MessageCircle className="w-3.5 h-3.5 text-emerald-200" />
                <span className="text-white/90 text-sm ml-1.5 font-medium">{displayMobile}</span>
              </div>
            ) : null}

            <button
              onClick={() => navigate('/account/addresses')}
              className="flex items-center mt-2 text-white/70 text-sm hover:text-white"
            >
              <MapPin className="w-3.5 h-3.5 mr-1" />
              {city || 'Select city'}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-5 -mt-9">
        {/* Order summary card */}
        <div className="bg-white rounded-3xl px-2 py-4 flex shadow-lg shadow-[#021d5c]/10">
          {[
            { label: 'Orders', value: userStats.totalOrders },
            { label: 'Pending', value: userStats.pendingOrders },
            { label: 'Done', value: userStats.completedOrders },
          ].map((stat, idx) => (
            <div
              key={stat.label}
              className={`flex-1 text-center ${idx > 0 ? 'border-l border-[#EEF0F6]' : ''}`}
            >
              <p className="text-[#021d5c] text-xl font-bold">{stat.value}</p>
              <p className="text-gray-500 text-xs mt-1 font-medium">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Quick actions */}
        <div className="mt-7">
          <h2 className="text-[#021d5c] text-base font-bold mb-3">Quick actions</h2>
          <div className="grid grid-cols-4 gap-2">
            {quickActions.map((action) => (
              <button
                key={action.path}
                onClick={() => navigate(action.path)}
                className="flex flex-col items-center"
              >
                <div className="relative w-14 h-14 rounded-2xl bg-white border border-[#EEF0F6] flex items-center justify-center mb-2">
                  <action.icon className="w-6 h-6 text-[#021d5c]" />
                  {action.count > 0 ? (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {action.count > 99 ? '99+' : action.count}
                    </span>
                  ) : null}
                </div>
                <span className="text-gray-600 text-[11px] font-semibold text-center leading-tight">
                  {action.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Menus */}
        {menuSections.map((section) => (
          <div key={section.title} className="mt-7">
            <h2 className="text-[#021d5c] text-base font-bold mb-3">{section.title}</h2>
            <div className="bg-white rounded-2xl border border-[#EEF0F6] overflow-hidden">
              {section.items.map((item, itemIndex) => (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors text-left ${
                    itemIndex !== section.items.length - 1 ? 'border-b border-[#EEF0F6]' : ''
                  }`}
                >
                  <div className="flex items-center flex-1 min-w-0">
                    <div className="w-10 h-10 bg-[#F3F5FB] rounded-xl flex items-center justify-center mr-3 shrink-0">
                      <item.icon className="w-5 h-5 text-[#021d5c]" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 text-sm">{item.label}</p>
                      {item.hint ? (
                        <p className="text-gray-400 text-xs mt-0.5 truncate">{item.hint}</p>
                      ) : null}
                    </div>
                  </div>
                  <span className="text-gray-300 ml-2">›</span>
                </button>
              ))}
            </div>
          </div>
        ))}

        <div className="text-center my-6">
          <p className="text-gray-400 text-sm">App Version 1.0.0</p>
          <p className="text-gray-400 text-xs mt-1">© 2024 Gigzi. All rights reserved.</p>
        </div>

        <button
          onClick={handleLogout}
          className="w-full bg-red-50 hover:bg-red-100 text-red-600 rounded-2xl p-4 font-semibold flex items-center justify-center"
        >
          <LogOut className="w-5 h-5 mr-2" />
          Logout
        </button>
      </div>
    </div>
  );
}
