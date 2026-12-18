import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Search,
  User,
  LogOut,
  Ticket,
  Settings,
  LayoutDashboard,
  Menu,
  X,
  ChevronDown,
  Mic,
  Share2,
} from 'lucide-react';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useCity } from '../../context/CityContext';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { selectedCity, setCityModalOpen } = useCity();
  const { startListening, isListening, setShareModalOpen } = useVoiceAssistant();
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/movies?search=${encodeURIComponent(searchQuery.trim())}`);
      setMenuOpen(false);
    } else {
      navigate('/movies');
    }
  };

  const handleLogout = async () => {
    await logout();
    setProfileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-slate-200/80 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Logo />
            <nav className="hidden lg:flex items-center gap-5 text-sm font-semibold text-slate-600">
              <Link to="/" className="hover:text-[#E11D48] transition">
                Home
              </Link>
              <Link to="/movies" className="hover:text-[#E11D48] transition">
                Movies
              </Link>
              <Link to="/theatres" className="hover:text-[#E11D48] transition">
                Theatres
              </Link>
              <Link to="/cities" className="hover:text-[#E11D48] transition">
                Cities
              </Link>
            </nav>
          </div>

          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search movies, genres, or directors..."
              className="w-full bg-slate-100 border border-slate-200 rounded-full pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#E11D48]"
            />
          </form>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startListening}
              title="Voice Book Assistant (Ctrl+Shift+V)"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition ${
                isListening
                  ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-lg shadow-rose-500/30'
                  : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-[#E11D48]'
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{isListening ? 'Listening...' : 'Voice AI'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              title="Open & Share on Mobile"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-700 transition"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Mobile Link</span>
            </button>

            <button
              onClick={() => setCityModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 transition"
            >
              <MapPin className="h-3.5 w-3.5 text-[#E11D48]" />
              <span className="max-w-[85px] truncate">{selectedCity}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            </button>

            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setProfileOpen((v) => !v)}
                  className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-sm text-slate-900 transition"
                >
                  <span className="h-7 w-7 rounded-full bg-gradient-to-br from-[#E11D48] to-[#4F46E5] text-white font-bold text-xs flex items-center justify-center">
                    {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                  </span>
                  <span className="hidden sm:inline font-semibold max-w-[95px] truncate">
                    {user?.name?.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                </button>

                {profileOpen && (
                  <div
                    onMouseLeave={() => setProfileOpen(false)}
                    className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-2xl py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-sm font-bold text-slate-900 truncate">{user?.name}</p>
                      <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    </div>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#E11D48] hover:bg-rose-50 font-semibold"
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        Admin Dashboard
                      </Link>
                    )}

                    <Link
                      to="/dashboard/bookings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Ticket className="h-4 w-4 text-slate-400" />
                      My Bookings
                    </Link>
                    <Link
                      to="/dashboard/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <User className="h-4 w-4 text-slate-400" />
                      Profile &amp; Saved
                    </Link>
                    <Link
                      to="/dashboard/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Settings className="h-4 w-4 text-slate-400" />
                      Account Settings
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 text-left border-t border-slate-100 mt-1 pt-2.5 font-medium"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl text-sm font-bold btn-primary-glow text-white transition"
                >
                  Register
                </Link>
              </div>
            )}

            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-800"
              aria-label="Toggle mobile menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden pb-4 pt-2 border-t border-slate-200 space-y-3">
            <form onSubmit={handleSearch} className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies..."
                className="w-full bg-slate-100 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-900"
              />
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800"
              >
                Home
              </Link>
              <Link
                to="/movies"
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800"
              >
                Movies
              </Link>
              <Link
                to="/theatres"
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800"
              >
                Theatres
              </Link>
              <Link
                to="/cities"
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800"
              >
                Cities
              </Link>
            </div>
            {!isAuthenticated && (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 text-center py-2 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 text-center py-2 rounded-xl btn-primary-glow text-white text-sm font-bold"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
