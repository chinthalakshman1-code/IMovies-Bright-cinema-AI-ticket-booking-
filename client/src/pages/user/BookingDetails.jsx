import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Download, Printer, XCircle, MapPin, Calendar, Shield } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate, formatTime12h } from '../../utils/formatters';

const BookingDetails = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/bookings/${id}`);
      setData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleDownloadPdf = async () => {
    try {
      const response = await api.get(`/bookings/${id}/ticket`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `IMovies-Ticket-${data?.booking?.bookingId || id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCancelBooking = async () => {
    setCancelling(true);
    try {
      const res = await api.post(`/bookings/${id}/cancel`, {
        reason: 'Cancelled by customer from dashboard',
      });
      toast.success(res.data.message);
      setCancelOpen(false);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Cancellation failed'));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <PageLoader label="Loading booking details..." />;
  if (!data?.booking) return null;

  const { booking, payment, qrDataUrl, cancellationPolicy } = data;
  const hoursUntilShow =
    (new Date(booking.show?.showDateTime) - new Date()) / (1000 * 60 * 60);
  const canCancel =
    booking.bookingStatus === 'confirmed' &&
    !booking.checkedInAt &&
    cancellationPolicy?.allowCancellation &&
    hoursUntilShow >= (cancellationPolicy?.cutoffHoursBeforeShow || 2);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link
        to="/dashboard/bookings"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#E11D48] no-print"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Bookings
      </Link>

      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <span className="font-mono text-xs text-slate-500">{booking.bookingId}</span>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 mt-1">
              {booking.movie?.title}
            </h1>
            <p className="text-sm text-slate-600 mt-1 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#E11D48]" />
              {booking.theatre?.name} ({booking.screen?.name}), {booking.theatre?.city}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            {booking.bookingStatus === 'confirmed' && (
              <>
                <button
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-primary-glow text-white text-xs font-bold"
                >
                  <Download className="h-4 w-4" /> Download PDF
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 text-xs font-bold"
                >
                  <Printer className="h-4 w-4" /> Print
                </button>
              </>
            )}
            {canCancel && (
              <button
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100"
              >
                <XCircle className="h-4 w-4" /> Cancel Ticket
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-5 text-sm">
              <div>
                <p className="text-xs text-slate-500">Showtime</p>
                <p className="font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#E11D48]" />
                  {formatDate(booking.show?.showDate)} • {formatTime12h(booking.show?.startTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Booking Status</p>
                <p className="font-extrabold uppercase text-slate-900 mt-1">
                  {booking.bookingStatus}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Seats ({booking.seats.length})</p>
                <p className="font-bold text-[#E11D48] mt-1">
                  {booking.seats.map((s) => `${s.seatNumber} (${s.category})`).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Entry Check-In</p>
                <p className="font-semibold text-slate-900 mt-1">
                  {booking.checkedInAt
                    ? `Checked in (${formatDate(booking.checkedInAt)})`
                    : 'Not Checked In'}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2.5 text-sm">
              <h3 className="font-display font-bold text-slate-900 mb-2">Payment Breakdown</h3>
              <div className="flex justify-between text-slate-600">
                <span>Tickets Subtotal</span>
                <span className="text-slate-900 font-medium">
                  {formatCurrency(booking.ticketAmount)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Convenience Fee</span>
                <span className="text-slate-900 font-medium">
                  {formatCurrency(booking.convenienceFee)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Taxes (GST)</span>
                <span className="text-slate-900 font-medium">{formatCurrency(booking.tax)}</span>
              </div>
              {booking.discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discount ({booking.couponCode})</span>
                  <span>- {formatCurrency(booking.discount)}</span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-2 flex justify-between font-extrabold text-base">
                <span className="text-slate-900">Total Amount</span>
                <span className="text-emerald-600">{formatCurrency(booking.totalAmount)}</span>
              </div>
              {booking.refundAmount > 0 && (
                <div className="flex justify-between text-amber-600 font-semibold">
                  <span>Refund Amount</span>
                  <span>{formatCurrency(booking.refundAmount)}</span>
                </div>
              )}
              <p className="text-xs text-slate-500 pt-1">
                Payment Ref: {payment?.utrNumber || payment?.orderRef || 'N/A'} (
                {booking.paymentStatus})
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col items-center justify-center text-center h-fit">
            {qrDataUrl && booking.bookingStatus === 'confirmed' ? (
              <img src={qrDataUrl} alt="Ticket QR Code" className="w-44 h-44 rounded-xl bg-white p-1" />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
                {booking.bookingStatus === 'cancelled' ? 'Cancelled Ticket' : 'QR Unavailable'}
              </div>
            )}
            <p className="text-xs font-bold text-slate-900 mt-2">IMOVIES GATE PASS</p>
            <p className="text-[11px] font-mono text-slate-500">{booking.bookingId}</p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 flex items-start gap-2.5 no-print">
          <Shield className="h-4 w-4 text-[#E11D48] shrink-0 mt-0.5" />
          <p>
            Cancellation Policy: Tickets may be cancelled up to{' '}
            {cancellationPolicy?.cutoffHoursBeforeShow || 2} hours before showtime (90% refund &gt;24h,
            75% refund &gt;6h, 50% refund &gt;2h). Checked-in tickets cannot be cancelled.
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel Movie Ticket?"
        message="Confirming cancellation will release your seats immediately and initiate an eligible refund according to the theatre cancellation policy."
        confirmText="Yes, Cancel Ticket"
        loading={cancelling}
        onConfirm={handleCancelBooking}
        onClose={() => setCancelOpen(false)}
      />
    </div>
  );
};

export default BookingDetails;
