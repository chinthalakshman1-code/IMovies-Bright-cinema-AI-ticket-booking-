import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, Tag, X, ShieldCheck, ArrowRight, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate, formatTime12h } from '../../utils/formatters';

const BookingSummary = () => {
  const { reservationId } = useParams();
  const navigate = useNavigate();
  const { registerPageHandler } = useVoiceAssistant();

  const [reservation, setReservation] = useState(null);
  const [pricing, setPricing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/reservations/${reservationId}`);
        if (!active) return;
        setReservation(data.reservation);
        setPricing(data.pricing);
        const diff = Math.max(
          0,
          Math.floor((new Date(data.reservation.expiresAt) - new Date()) / 1000)
        );
        setSecondsLeft(diff);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Reservation not found or expired'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [reservationId]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim() || !pricing) return;
    setApplyingCoupon(true);
    try {
      const { data } = await api.post('/coupons/validate', {
        code: couponCode.trim(),
        ticketAmount: pricing.ticketAmount,
      });
      setAppliedCoupon(data.coupon);
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid coupon code'));
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    toast.info('Coupon removed');
  };

  const handleReleaseAndBack = async () => {
    try {
      await api.delete(`/reservations/${reservationId}`);
    } catch {
      // ignore
    }
    navigate(`/shows/${reservation?.show?._id}/seats`);
  };

  const handleProceedToPayment = useCallback(async () => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/bookings', {
        reservationId,
        couponCode: appliedCoupon?.code || '',
      });
      navigate(`/payment/${data.booking._id}`);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not initiate booking'));
      return false;
    } finally {
      setSubmitting(false);
    }
  }, [appliedCoupon?.code, navigate, reservationId]);

  useEffect(() => {
    return registerPageHandler('summary', async (cmd) => {
      if (!reservation || !pricing) return 'Booking summary is still loading.';
      if (cmd.action === 'remove_coupon') {
        handleRemoveCoupon();
        return 'Coupon removed.';
      }
      if (cmd.action === 'apply_coupon') {
        try {
          const { data } = await api.post('/coupons/validate', {
            code: cmd.code,
            ticketAmount: pricing.ticketAmount,
          });
          setCouponCode(cmd.code);
          setAppliedCoupon(data.coupon);
          toast.success(data.message);
          return data.message;
        } catch (err) {
          const msg = getErrorMessage(err, 'Invalid coupon code');
          toast.error(msg);
          return msg;
        }
      }
      if (cmd.action === 'proceed') {
        const ok = await handleProceedToPayment();
        return ok ? 'Opening My QR payment page.' : 'Could not proceed to payment.';
      }
      if (cmd.action === 'read') {
        const seatList = pricing.seatDetails.map((s) => s.seatNumber).join(', ');
        const disc = appliedCoupon ? appliedCoupon.discount : 0;
        const total = Math.max(0, pricing.ticketAmount + pricing.convenienceFee + pricing.tax - disc);
        return `Booking summary for ${reservation.show?.movie?.title}, seats ${seatList}. Grand total is ${total} rupees.`;
      }
      return 'Say "Apply coupon WELCOME20" or "Proceed to payment".';
    });
  }, [appliedCoupon, handleProceedToPayment, pricing, registerPageHandler, reservation]);

  if (loading) return <PageLoader label="Preparing booking summary..." />;
  if (!reservation || !pricing) return null;

  const isExpired = reservation.reservationStatus !== 'active' || secondsLeft <= 0;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const discount = appliedCoupon ? appliedCoupon.discount : 0;
  const grandTotal = Math.max(
    0,
    pricing.ticketAmount + pricing.convenienceFee + pricing.tax - discount
  );

  const show = reservation.show;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div
        className={`rounded-2xl px-5 py-3.5 border flex flex-wrap items-center justify-between gap-3 ${
          isExpired
            ? 'bg-rose-50 border-rose-300 text-rose-700'
            : 'bg-amber-50 border-amber-300 text-amber-800'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Clock className="h-4 w-4" />
          {isExpired ? (
            <span>Seat reservation expired! Please select seats again.</span>
          ) : (
            <span>
              Seats locked for you. Complete payment within{' '}
              <strong className="text-slate-900 font-mono">
                {mins}:{secs}
              </strong>
            </span>
          )}
        </div>
        <button
          onClick={handleReleaseAndBack}
          className="text-xs font-bold underline hover:text-slate-950"
        >
          Change Seats
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex gap-5 shadow-sm">
            <img
              src={show?.movie?.poster}
              alt={show?.movie?.title}
              className="w-24 h-36 object-cover rounded-xl border border-slate-200 shrink-0"
            />
            <div className="space-y-1.5">
              <span className="inline-block px-2.5 py-0.5 rounded bg-rose-50 text-[#E11D48] text-xs font-bold">
                {show?.format} • {show?.language}
              </span>
              <h1 className="text-2xl font-display font-bold text-slate-900">{show?.movie?.title}</h1>
              <p className="text-sm text-slate-600">
                {show?.theatre?.name} — {show?.screen?.name}
              </p>
              <p className="text-xs text-slate-500">
                {show?.theatre?.address}, {show?.theatre?.city}
              </p>
              <p className="text-sm font-bold text-slate-900 pt-1">
                {formatDate(show?.showDate, 'ddd, DD MMM YYYY')} • {formatTime12h(show?.startTime)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <h2 className="font-display font-bold text-lg text-slate-900">Selected Seats</h2>
            <div className="flex flex-wrap gap-2.5">
              {pricing.seatDetails.map((s) => (
                <div
                  key={s.seatNumber}
                  className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <span className="font-bold text-slate-900">{s.seatNumber}</span>
                  <span className="text-xs text-slate-500 ml-2">
                    {s.category} • {formatCurrency(s.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm">
            <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
              <Tag className="h-4 w-4 text-[#E11D48]" />
              Apply Promo / Coupon Code
            </h2>
            {appliedCoupon ? (
              <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div>
                  <p className="text-sm font-bold text-emerald-700">{appliedCoupon.code} Applied</p>
                  <p className="text-xs text-emerald-600">
                    Discount: {formatCurrency(appliedCoupon.discount)}
                  </p>
                </div>
                <button
                  onClick={handleRemoveCoupon}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white"
                  aria-label="Remove coupon"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. WELCOME20, IMOVIES100)"
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 uppercase placeholder-slate-400 focus:outline-none focus:border-[#E11D48]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={applyingCoupon || !couponCode.trim()}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {applyingCoupon ? 'Checking...' : 'Apply'}
                </button>
              </div>
            )}
          </div>
        </div>

        <aside className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 h-fit shadow-sm">
          <h2 className="font-display font-bold text-lg text-slate-900">Order Breakdown</h2>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Tickets ({pricing.seatDetails.length})</span>
              <span className="text-slate-900 font-medium">{formatCurrency(pricing.ticketAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Convenience Fee</span>
              <span className="text-slate-900 font-medium">{formatCurrency(pricing.convenienceFee)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Taxes (GST)</span>
              <span className="text-slate-900 font-medium">{formatCurrency(pricing.tax)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Coupon Discount</span>
                <span>- {formatCurrency(discount)}</span>
              </div>
            )}
            <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-extrabold">
              <span className="text-slate-900">Grand Total</span>
              <span className="text-emerald-600">{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <button
            onClick={handleProceedToPayment}
            disabled={isExpired || submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl btn-primary-glow text-white font-bold text-sm disabled:opacity-40"
          >
            {submitting ? 'Preparing Payment...' : 'Proceed to My QR Payment'}
            <ArrowRight className="h-4 w-4" />
          </button>

          {isExpired && (
            <p className="text-xs text-rose-600 flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Reservation timed out. Click Change Seats to re-lock.
            </p>
          )}

          <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            Final amount is verified server-side before creating your My QR payment session.
          </p>
        </aside>
      </div>
    </div>
  );
};

export default BookingSummary;
