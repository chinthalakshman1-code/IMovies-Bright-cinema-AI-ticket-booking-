import { useEffect, useState } from 'react';
import { Search, Shield, UserCheck, UserX, History, X } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

const ManageUsers = () => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [historyUser, setHistoryUser] = useState(null);
  const [historyBookings, setHistoryBookings] = useState([]);

  const loadUsers = async () => {
    try {
      const { data } = await api.get(`/admin/users?search=${encodeURIComponent(search)}&limit=50`);
      setUsers(data.users || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    const t = setTimeout(loadUsers, 200);
    return () => clearTimeout(t);
  }, [search]);

  const toggleActive = async (u) => {
    try {
      await api.put(`/admin/users/${u._id}`, { isActive: !u.isActive });
      toast.success(`Account ${u.isActive ? 'deactivated' : 'activated'}`);
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await api.put(`/admin/users/${u._id}`, { role: nextRole });
      toast.success(`Role updated to ${nextRole}`);
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openHistory = async (u) => {
    setHistoryUser(u);
    try {
      const { data } = await api.get(`/admin/users/${u._id}/bookings`);
      setHistoryBookings(data.bookings || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">Manage Users</h2>
          <p className="text-xs text-slate-500">Control user access, roles, and view booking history.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Phone &amp; City</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-900">{u.name}</p>
                    <p className="text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {u.phone} • {u.city}
                  </td>
                  <td className="py-3 px-4 uppercase font-bold text-slate-900">{u.role}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">{formatDate(u.createdAt)}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      onClick={() => openHistory(u)}
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                      title="Booking History"
                    >
                      <History className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => toggleRole(u)}
                      className="p-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-600"
                      title="Toggle Admin/User Role"
                    >
                      <Shield className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => toggleActive(u)}
                      className={`p-2 rounded-lg ${
                        u.isActive ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
                      }`}
                      title={u.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {historyUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-slate-900">
                Bookings by {historyUser.name}
              </h3>
              <button onClick={() => setHistoryUser(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {historyBookings.length === 0 ? (
                <p className="text-xs text-slate-500">No bookings for this user.</p>
              ) : (
                historyBookings.map((hb) => (
                  <div
                    key={hb._id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{hb.movie?.title}</p>
                      <p className="text-slate-500">
                        {hb.bookingId} • {hb.theatre?.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">{formatCurrency(hb.totalAmount)}</p>
                      <p className="uppercase text-emerald-600 font-bold">{hb.bookingStatus}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageUsers;
