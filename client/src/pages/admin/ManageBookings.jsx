import { useEffect, useState } from 'react';
import { Search, Download, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

const ManageBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const loadBookings = async () => {
    try {
      const { data } = await api.get(
        `/admin/bookings?status=${status}&search=${encodeURIComponent(search)}&limit=50`
      );
      setBookings(data.bookings || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    const t = setTimeout(loadBookings, 200);
    return () => clearTimeout(t);
  }, [search, status]);

  const handleExportCsv = async () => {
    try {
      const response = await api.get(`/admin/reports?format=csv&status=${status}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', 'imovies-bookings-report.csv');
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export report'));
    }
  };

  const handleAdminCancel = async (id) => {
    try {
      const { data } = await api.post(`/bookings/${id}/cancel`, {
        reason: 'Cancelled by administrator',
      });
      toast.success(data.message);
      await loadBookings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">Manage Bookings</h2>
          <p className="text-xs text-slate-500">Search bookings, inspect seats, and export reports.</p>
        </div>
        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold self-start"
        >
          <Download className="h-4 w-4" /> Export CSV Report
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Booking ID or customer name/email..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800"
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="pending">Pending</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Movie &amp; Theatre</th>
                <th className="py-3 px-4">Seats</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => (
                <tr key={b._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">{b.bookingId}</td>
                  <td className="py-3 px-4">
                    <p className="text-slate-900 font-semibold">{b.user?.name}</p>
                    <p className="text-slate-500">{b.user?.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-slate-900 font-medium">{b.movie?.title}</p>
                    <p className="text-slate-500">
                      {b.theatre?.name} • {formatDate(b.show?.showDate)}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-[#E11D48] font-bold">
                    {b.seats.map((s) => s.seatNumber).join(', ')}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">{formatCurrency(b.totalAmount)}</td>
                  <td className="py-3 px-4 uppercase text-slate-500">{b.paymentStatus}</td>
                  <td className="py-3 px-4 uppercase font-bold text-emerald-600">{b.bookingStatus}</td>
                  <td className="py-3 px-4 text-right">
                    {b.bookingStatus === 'confirmed' && !b.checkedInAt && (
                      <button
                        onClick={() => handleAdminCancel(b._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-semibold"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ManageBookings;
