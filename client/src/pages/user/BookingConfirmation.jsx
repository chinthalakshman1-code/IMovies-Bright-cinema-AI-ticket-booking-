import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, Download, Printer, Ticket, MapPin, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate, formatTime12h } from '../../utils/formatters';

const BookingConfirmation = () => {
  const { bookingId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get(`/bookings/${bookingId}`)
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load booking')))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  const handleDownloadPdf = async () => {
    try {
      const response = await api.get(`/bookings/${bookingId}/ticket`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `IMovies-Ticket-${data?.booking?.bookingId || bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to download PDF ticket'));
    }
  };

  if (loading) return <PageLoader label="Loading your digital ticket..." />;
  if (!data?.booking) return null;

  const { booking, payment, qrDataUrl } = data;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="text-center space-y-2 no-print">
        <div className="inline-flex h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-600 items-center justify-center">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-display font-extrabold text-slate-900">
          {booking.bookingStatus === 'confirmed'
            ? 'Booking Confirmed!'
            : `Booking Status: ${booking.bookingStatus}`}
        </h1>
        <p className="text-sm text-slate-600">
          Present the QR code below at the cinema entrance or download your PDF ticket.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl">
        <div className="bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#4F46E5] px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2 font-display font-extrabold text-lg">
            <Ticket className="h-5 w-5" /> IMovies E-Ticket
          </div>
          <span className="font-mono text-sm font-bold">{booking.bookingId}</span>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="md:col-span-2 space-y-4">
            <div className="flex gap-4">
              <img
                src={booking.movie?.poster}
                alt={booking.movie?.title}
                className="w-20 h-28 object-cover rounded-xl border border-slate-200 shrink-0"
              />
              <div>
                <h2 className="text-2xl font-display font-bold text-slate-900">
                  {booking.movie?.title}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {booking.show?.format} • {booking.show?.language} • {booking.movie?.certification}
                </p>
                <p className="text-sm text-slate-900 font-semibold mt-2 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#E11D48]" />
                  {booking.theatre?.name} ({booking.screen?.name})
                </p>
                <p className="text-xs text-slate-500 ml-5">
                  {booking.theatre?.address}, {booking.theatre?.city}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Date &amp; Time</p>
                <p className="font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                  <Calendar className="h-3.5 w-3.5 text-[#E11D48]" />
                  {formatDate(booking.show?.showDate)} • {formatTime12h(booking.show?.startTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Seats ({booking.seats.length})</p>
                <p className="font-bold text-[#E11D48] mt-0.5">
                  {booking.seats.map((s) => s.seatNumber).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Amount Paid</p>
                <p className="font-bold text-emerald-600 mt-0.5">
                  {formatCurrency(booking.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Transaction / UTR ID</p>
                <p className="font-mono text-xs text-slate-900 mt-1 truncate">
                  {payment?.utrNumber || payment?.orderRef || 'Confirmed'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-2xl p-4 text-center">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Ticket Verification QR Code" className="w-40 h-40 rounded-lg bg-white p-1" />
            ) : (
              <div className="w-40 h-40 flex items-center justify-center text-slate-400 text-xs">
                QR pending confirmation
              </div>
            )}
            <p className="text-[11px] font-bold text-slate-900 mt-2 tracking-wide">
              SCAN AT ENTRANCE
            </p>
            <p className="text-[10px] font-mono text-slate-500">{booking.bookingId}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 no-print">
        {booking.bookingStatus === 'confirmed' && (
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl btn-primary-glow text-white font-bold text-sm"
          >
            <Download className="h-4 w-4" />
            Download Ticket PDF
          </button>
        )}
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-bold text-sm transition"
        >
          <Printer className="h-4 w-4" />
          Print Ticket
        </button>
        <Link
          to="/dashboard/bookings"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm transition"
        >
          Go to My Bookings
        </Link>
      </div>
    </div>
  );
};

export default BookingConfirmation;
