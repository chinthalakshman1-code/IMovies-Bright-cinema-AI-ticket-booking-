import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { User, Bookmark, Bell, Save, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCity } from '../../context/CityContext';
import MovieCard from '../../components/movies/MovieCard';

const Profile = () => {
  const { user, refreshUser } = useAuth();
  const { cities } = useCity();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'Hyderabad');
  const [saving, setSaving] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setCity(user.city || 'Hyderabad');
    }
  }, [user]);

  useEffect(() => {
    api
      .get('/notifications')
      .then(({ data }) => setNotifications(data.notifications || []))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/auth/profile', { name, phone, city });
      await refreshUser();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast.success('All notifications marked read');
  };

  const savedMovies = (user?.savedMovies || []).filter((m) => typeof m === 'object');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-slate-900">My Profile</h1>
          <p className="text-sm text-slate-600">
            Manage your personal details, saved movies, and alerts.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/dashboard/bookings"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
          >
            My Bookings
          </Link>
          <Link
            to="/dashboard/settings"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
          >
            Account Settings
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#E11D48] to-[#4F46E5] text-white font-display font-bold text-xl flex items-center justify-center">
              {user?.name?.charAt(0)?.toUpperCase() || <User />}
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">{user?.name}</h2>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Mobile Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Preferred City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
              >
                {cities.map((c) => (
                  <option key={c._id || c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Role</label>
              <input
                type="text"
                disabled
                value={user?.role?.toUpperCase() || 'USER'}
                className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-primary-glow text-white text-sm font-bold"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#E11D48]" /> Notifications
            </h2>
            {notifications.length > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E11D48] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Read all
              </button>
            )}
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n._id}
                  className={`p-3 rounded-xl border text-xs ${
                    n.isRead
                      ? 'bg-slate-50 border-slate-200 text-slate-500'
                      : 'bg-rose-50 border-rose-200 text-slate-900'
                  }`}
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="mt-0.5">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-display font-bold text-slate-900 flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#E11D48]" /> Saved Movies ({savedMovies.length})
        </h2>
        {savedMovies.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            You haven&apos;t saved any movies yet. Tap &quot;Save Movie&quot; on any movie details page.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
            {savedMovies.map((m) => (
              <MovieCard key={m._id} movie={m} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Profile;
