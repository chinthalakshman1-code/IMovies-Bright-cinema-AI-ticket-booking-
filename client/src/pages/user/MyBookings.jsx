import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Calendar, MapPin, Eye, Download } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate, formatTime12h } from '../../utils/formatters';

const STATUS_TABS = [
  { key: 'all', label: 'All Bookings' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'pending', label: 'Pending' },
];

const MyBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get(`/bookings/my-bookings?status=${status}&limit=30`)
      .then(({ data }) => {
        if (active) setBookings(data.bookings || []);
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status]);

  const handleDownload = async (booking) => {
    try {
      const response = await api.get(`/bookings/${booking._id}/ticket`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `IMovies-Ticket-${booking.bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to download ticket'));
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-slate-900">My Bookings</h1>
          <p className="text-sm text-slate-600 mt-1">
            View digital QR passes, download PDF tickets, or cancel eligible shows.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/dashboard/profile"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
          >
            Profile &amp; Saved
          </Link>
          <Link
            to="/dashboard/settings"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
          >
            Settings
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setStatus(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
              status === t.key
                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <Ticket className="h-10 w-10 text-[#E11D48] mx-auto" />
          <p className="text-lg font-display font-bold text-slate-900">No bookings found</p>
          <p className="text-sm text-slate-500">Explore current releases and reserve your seats.</p>
          <Link
            to="/movies"
            className="inline-block mt-2 px-5 py-2.5 rounded-xl btn-primary-glow text-white text-sm font-bold"
          >
            Browse Movies
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const badgeColor =
              b.bookingStatus === 'confirmed'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : b.bookingStatus === 'cancelled'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200';

            return (
              <div
                key={b._id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-sm"
              >
                <div className="flex gap-4">
                  <img
                    src={b.movie?.poster}
                    alt={b.movie?.title}
                    className="w-20 h-28 object-cover rounded-xl border border-slate-200 shrink-0"
                  />
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{b.bookingId}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border uppercase ${badgeColor}`}
                      >
                        {b.bookingStatus}
                      </span>
                    </div>
                    <h2 className="font-display font-bold text-lg text-slate-900">
                      {b.movie?.title}
                    </h2>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#E11D48]" />
                      {b.theatre?.name} • {b.screen?.name} ({b.theatre?.city})
                    </p>
                    <p className="text-xs text-slate-700 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#E11D48]" />
                      {formatDate(b.show?.showDate)} at {formatTime12h(b.show?.startTime)} • Seats:{' '}
                      <strong className="text-[#E11D48]">
                        {b.seats.map((s) => s.seatNumber).join(', ')}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3">
                  <div className="md:text-right">
                    <p className="text-lg font-display font-extrabold text-slate-900">
                      {formatCurrency(b.totalAmount)}
                    </p>
                    <p className="text-[11px] text-slate-500 uppercase">
                      Payment: {b.paymentStatus}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {b.bookingStatus === 'confirmed' && (
                      <button
                        onClick={() => handleDownload(b)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-primary-glow text-white text-xs font-bold"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </button>
                    )}
                    <Link
                      to={`/dashboard/bookings/${b._id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold"
                    >
                      <Eye className="h-3.5 w-3.5" /> Details
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyBookings;
