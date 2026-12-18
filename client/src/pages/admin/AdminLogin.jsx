import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/api';
import Logo from '../../components/common/Logo';

const AdminLogin = () => {
  const { login, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await login({ email, password, rememberMe: true });
      if (res.user?.role !== 'admin') {
        await logout();
        toast.error('Access denied. Administrator credentials required.');
        return;
      }
      toast.success('Welcome to IMovies Admin');
      navigate('/admin');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid admin credentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo size="lg" to="/" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#E11D48] text-xs font-bold mt-2">
            <ShieldCheck className="h-4 w-4" /> Administrator Portal
          </div>
          <h1 className="text-2xl font-display font-extrabold text-slate-900">Admin Sign In</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@imovies.local"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl btn-primary-glow text-white font-bold text-sm disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In to Admin'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          <Link to="/" className="hover:text-[#E11D48] underline font-medium">
            ← Return to IMovies Customer Site
          </Link>
        </p>
      </div>
    </div>
  );
};

export default AdminLogin;
