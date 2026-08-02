import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useState } from 'react';
import { Menu, X, User, LogOut, Package } from 'lucide-react';

export default function Navbar() {
  const { token, username, role, logout } = useAuthStore();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMenuOpen(false);
  };

  return (
    <nav className="bg-white shadow-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center">
            <span className="text-2xl font-bold bg-gradient-to-r from-[#021d5c] to-[#4D55CC] bg-clip-text text-transparent">
              Gigzi
            </span>
          </Link>

          <div className="hidden md:flex items-center space-x-6">
            <Link to={token ? (role === 'artist' ? '/artist/dashboard' : '/home') : '/home'} className="text-gray-700 hover:text-[#4D55CC] font-medium">
              {token && role === 'artist' ? 'Dashboard' : 'Browse'}
            </Link>
            <Link to="/search" className="text-gray-700 hover:text-[#4D55CC] font-medium">
              Search
            </Link>
            {token ? (
              <>
                <Link to="/orders" className="text-gray-700 hover:text-[#4D55CC] font-medium flex items-center">
                  <Package className="w-5 h-5 mr-1" />
                  Orders
                </Link>
                {role === 'artist' ? (
                  <Link to="/artist/dashboard" className="text-gray-700 hover:text-[#4D55CC] font-medium">
                    Dashboard
                  </Link>
                ) : null}
                <Link to="/account" className="text-gray-700 hover:text-[#4D55CC] font-medium flex items-center">
                  <User className="w-5 h-5 mr-1" />
                  {username || 'Account'}
                </Link>
                <button
                  onClick={handleLogout}
                  className="text-gray-700 hover:text-red-600 font-medium flex items-center"
                >
                  <LogOut className="w-5 h-5 mr-1" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-gray-700 hover:text-[#4D55CC] font-medium">
                  Login
                </Link>
                <Link
                  to="/preauth"
                  className="bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white px-4 py-2 rounded-full font-medium hover:opacity-90"
                >
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden text-gray-700"
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {isMenuOpen && (
        <div className="md:hidden bg-white border-t">
          <div className="px-4 pt-2 pb-4 space-y-2">
            <Link to="/home" className="block py-2 text-gray-700 hover:text-[#4D55CC]" onClick={() => setIsMenuOpen(false)}>
              Browse
            </Link>
            <Link to="/search" className="block py-2 text-gray-700 hover:text-[#4D55CC]" onClick={() => setIsMenuOpen(false)}>
              Search
            </Link>
            {token ? (
              <>
                <Link to="/orders" className="block py-2 text-gray-700 hover:text-[#4D55CC]" onClick={() => setIsMenuOpen(false)}>
                  Orders
                </Link>
                {role === 'artist' && (
                  <Link to="/artist/dashboard" className="block py-2 text-gray-700 hover:text-[#4D55CC]" onClick={() => setIsMenuOpen(false)}>
                    Dashboard
                  </Link>
                )}
                <Link to="/account" className="block py-2 text-gray-700 hover:text-[#4D55CC]" onClick={() => setIsMenuOpen(false)}>
                  Account
                </Link>
                <button
                  onClick={handleLogout}
                  className="block w-full text-left py-2 text-gray-700 hover:text-red-600"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="block py-2 text-gray-700 hover:text-[#4D55CC]" onClick={() => setIsMenuOpen(false)}>
                  Login
                </Link>
                <Link
                  to="/preauth"
                  className="block py-2 bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white rounded-full text-center font-medium"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
