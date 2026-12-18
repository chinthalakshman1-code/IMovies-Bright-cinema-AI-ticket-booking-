import { useEffect, useState } from 'react';
import {
  Users,
  Film,
  Building2,
  CalendarClock,
  Ticket,
  CheckCircle2,
  XCircle,
  IndianRupee,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate } from '../../utils/formatters';

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader label="Loading analytics..." />;
  if (!data) return null;

  const { stats, dailyTrend, popularMovies, popularTheatres, recentBookings, recentTransactions } =
    data;

  const cards = [
    { label: 'Total Revenue', value: formatCurrency(stats.totalRevenue), icon: IndianRupee, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Confirmed Bookings', value: stats.confirmedBookings, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Total Bookings', value: stats.totalBookings, icon: Ticket, color: 'text-[#E11D48] bg-rose-50' },
    { label: 'Cancelled Bookings', value: stats.cancelledBookings, icon: XCircle, color: 'text-rose-600 bg-rose-50' },
    { label: 'Registered Users', value: stats.totalUsers, icon: Users, color: 'text-sky-600 bg-sky-50' },
    { label: 'Active Movies', value: stats.totalMovies, icon: Film, color: 'text-amber-600 bg-amber-50' },
    { label: 'Active Theatres', value: stats.totalTheatres, icon: Building2, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Scheduled Shows', value: stats.totalShows, icon: CalendarClock, color: 'text-pink-600 bg-pink-50' },
  ];

  const maxRev = Math.max(1, ...(dailyTrend || []).map((d) => d.revenue));

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-display font-extrabold text-slate-900">Dashboard Overview</h2>
        <p className="text-xs text-slate-500 mt-1">Real-time platform metrics from MongoDB</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between shadow-sm"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="text-2xl font-display font-extrabold text-slate-900 mt-1">{value}</p>
            </div>
            <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h3 className="font-display font-bold text-lg text-slate-900">
            Revenue Trend (Last 14 Days)
          </h3>
          {dailyTrend.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No confirmed revenue data yet.</p>
          ) : (
            <div className="flex items-end gap-3 h-52 pt-4 overflow-x-auto">
              {dailyTrend.map((d) => {
                const heightPct = Math.max(10, Math.round((d.revenue / maxRev) * 100));
                return (
                  <div key={d._id} className="flex-1 min-w-[44px] flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[10px] text-emerald-600 font-bold">
                      {formatCurrency(d.revenue)}
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[36px] rounded-t-lg bg-gradient-to-t from-[#E11D48] to-[#FB7185]"
                    />
                    <span className="text-[10px] text-slate-500">{d._id.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h3 className="font-display font-bold text-lg text-slate-900">Top Performing Movies</h3>
          {popularMovies.length === 0 ? (
            <p className="text-sm text-slate-500">No confirmed movie bookings yet.</p>
          ) : (
            <div className="space-y-3">
              {popularMovies.map((pm) => (
                <div
                  key={pm._id}
                  className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 p-3 rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={pm.poster}
                      alt={pm.title}
                      className="w-10 h-14 object-cover rounded-lg shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{pm.title}</p>
                      <p className="text-xs text-slate-500">
                        {pm.bookings} bookings • {pm.tickets} tickets
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-600 shrink-0">
                    {formatCurrency(pm.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h3 className="font-display font-bold text-lg text-slate-900">Most Booked Theatres</h3>
          {popularTheatres.length === 0 ? (
            <p className="text-sm text-slate-500">No theatre bookings yet.</p>
          ) : (
            <div className="space-y-2.5">
              {popularTheatres.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-slate-900">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.city}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-emerald-600">{formatCurrency(t.revenue)}</p>
                    <p className="text-xs text-slate-500">{t.bookings} bookings</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
          <h3 className="font-display font-bold text-lg text-slate-900">Recent Transactions</h3>
          {recentTransactions.length === 0 ? (
            <p className="text-sm text-slate-500">No transactions yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentTransactions.slice(0, 5).map((tx) => (
                <div
                  key={tx._id}
                  className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {tx.user?.name} • {tx.booking?.bookingId}
                    </p>
                    <p className="text-slate-500 font-mono">{tx.utrNumber || tx.orderRef}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900">{formatCurrency(tx.amount)}</p>
                    <p className="uppercase text-emerald-600 font-bold">{tx.paymentStatus}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <h3 className="font-display font-bold text-lg text-slate-900">Recent Bookings</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-3 pr-4">Booking ID</th>
                <th className="py-3 pr-4">Customer</th>
                <th className="py-3 pr-4">Movie</th>
                <th className="py-3 pr-4">Theatre</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentBookings.map((b) => (
                <tr key={b._id}>
                  <td className="py-3 pr-4 font-mono text-slate-900 font-semibold">{b.bookingId}</td>
                  <td className="py-3 pr-4 text-slate-700">{b.user?.name}</td>
                  <td className="py-3 pr-4 text-slate-900 font-semibold">{b.movie?.title}</td>
                  <td className="py-3 pr-4 text-slate-500">{b.theatre?.name}</td>
                  <td className="py-3 pr-4 font-bold text-slate-900">{formatCurrency(b.totalAmount)}</td>
                  <td className="py-3 pr-4 uppercase font-bold text-emerald-600">{b.bookingStatus}</td>
                  <td className="py-3 text-slate-500">{formatDate(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
