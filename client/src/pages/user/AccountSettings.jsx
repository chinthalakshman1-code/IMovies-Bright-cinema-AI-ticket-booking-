import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage, setStoredTokens } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

const AccountSettings = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updating, setUpdating] = useState(false);
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    api
      .get('/payments/my-transactions')
      .then(({ data }) => setTransactions(data.payments || []))
      .catch(() => {});
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setUpdating(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (data?.accessToken || data?.refreshToken) {
        setStoredTokens(data.accessToken, data.refreshToken);
      }
      toast.success(data.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-slate-900">Account Settings</h1>
          <p className="text-sm text-slate-600">
            Update your password and review payment history.
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handlePasswordChange}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#E11D48]" /> Change Password
          </h2>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, uppercase, lowercase & number"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={updating}
            className="px-5 py-2.5 rounded-xl btn-primary-glow text-white text-sm font-bold disabled:opacity-50"
          >
            {updating ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#E11D48]" /> Transaction History
          </h2>
          {transactions.length === 0 ? (
            <p className="text-sm text-slate-500">No payment transactions recorded yet.</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {transactions.map((tx) => (
                <div
                  key={tx._id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {tx.booking?.movie?.title || 'Movie Booking'} ({tx.booking?.bookingId})
                    </p>
                    <p className="text-slate-500 font-mono mt-0.5">
                      {tx.utrNumber || tx.orderRef}
                    </p>
                    <p className="text-slate-400 mt-0.5">{formatDate(tx.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900 text-sm">{formatCurrency(tx.amount)}</p>
                    <span
                      className={`uppercase font-bold ${
                        tx.paymentStatus === 'captured'
                          ? 'text-emerald-600'
                          : tx.paymentStatus === 'failed'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {tx.paymentStatus}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountSettings;
