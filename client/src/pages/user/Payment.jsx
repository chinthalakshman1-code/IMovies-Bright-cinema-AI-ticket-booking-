import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  QrCode,
  ShieldCheck,
  Copy,
  Check,
  ExternalLink,
  Clock,
  XCircle,
  Send,
  RefreshCw,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate, formatTime12h } from '../../utils/formatters';

const Payment = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { registerPageHandler } = useVoiceAssistant();

  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [qrSession, setQrSession] = useState(null);
  const [qrMode, setQrMode] = useState('basic'); // 'custom' | 'basic' | 'amount'
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const [utrNumber, setUtrNumber] = useState('');
  const [payerUpiId, setPayerUpiId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadCheckout = useCallback(async () => {
    try {
      const bookingRes = await api.get(`/bookings/${bookingId}`);
      const b = bookingRes.data.booking;
      setBooking(b);

      if (b.bookingStatus === 'confirmed') {
        navigate(`/booking/confirmation/${b._id}`, { replace: true });
        return;
      }

      if (b.bookingStatus === 'cancelled') {
        setLoading(false);
        return;
      }

      const qrRes = await api.post('/payments/create-qr', { bookingId: b._id });
      setPayment(qrRes.data.payment);
      setQrSession(qrRes.data.qrSession);
      if (qrRes.data.qrSession?.customQrImageUrl) {
        setQrMode('custom');
      } else {
        setQrMode('basic');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to load My QR checkout'));
    } finally {
      setLoading(false);
    }
  }, [bookingId, navigate]);

  useEffect(() => {
    loadCheckout();
  }, [loadCheckout]);

  useEffect(() => {
    if (payment?.paymentStatus !== 'pending_verification') return;
    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/bookings/${bookingId}`);
        if (res.data.booking?.bookingStatus === 'confirmed') {
          toast.success('Payment approved! Generating your ticket...');
          navigate(`/booking/confirmation/${res.data.booking._id}`, { replace: true });
        } else if (res.data.booking?.bookingStatus === 'cancelled') {
          toast.error('Payment was rejected by merchant.');
          setBooking(res.data.booking);
          setPayment(res.data.payment);
        }
      } catch {
        // ignore polling blip
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [bookingId, navigate, payment?.paymentStatus]);

  const handleCopyUpi = useCallback(async () => {
    if (!qrSession?.upiId) return;
    await navigator.clipboard.writeText(qrSession.upiId);
    setCopied(true);
    toast.success('UPI ID copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  }, [qrSession?.upiId]);

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    if (!utrNumber.trim() || utrNumber.trim().length < 8) {
      toast.error('Please enter a valid 8–40 character UTR / Transaction ID');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/payments/submit-utr', {
        bookingId: booking._id,
        orderRef: qrSession.orderRef,
        utrNumber: utrNumber.trim(),
        payerUpiId: payerUpiId.trim(),
      });
      setPayment(data.payment);
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit UTR'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPayment = useCallback(async () => {
    if (!booking) return;
    setCancelling(true);
    try {
      await api.post('/payments/cancel-qr', {
        bookingId: booking._id,
        reason: 'Customer cancelled My QR payment',
      });
      toast.info('Payment cancelled and seats released.');
      navigate(`/shows/${booking.show?._id || booking.show}/seats`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  }, [booking, navigate]);

  useEffect(() => {
    return registerPageHandler('payment', async ({ text }) => {
      if (text.includes('copy')) {
        await handleCopyUpi();
        return `Copied UPI ID ${qrSession?.upiId || ''} to clipboard.`;
      }
      if (text.includes('open upi') && qrSession?.upiDeepLink) {
        window.location.href = qrSession.upiDeepLink;
        return 'Opening your UPI app.';
      }
      if (text.includes('check') || text.includes('status')) {
        await loadCheckout();
        return 'Checked latest payment verification status.';
      }
      if (text.includes('cancel')) {
        await handleCancelPayment();
        return 'Payment cancelled and seats released.';
      }
      return null;
    });
  }, [handleCancelPayment, handleCopyUpi, loadCheckout, qrSession, registerPageHandler]);

  if (loading) return <PageLoader label="Generating My QR UPI checkout..." />;
  if (!booking) return null;

  const isAwaitingVerification = payment?.paymentStatus === 'pending_verification';
  const qrImageSrc =
    qrMode === 'custom' && qrSession?.customQrImageUrl
      ? qrSession.customQrImageUrl
      : qrMode === 'amount'
      ? qrSession?.amountQrDataUrl || qrSession?.generatedQrDataUrl
      : qrSession?.basicQrDataUrl || qrSession?.generatedQrDataUrl;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#E11D48] text-xs font-bold">
              <QrCode className="h-3.5 w-3.5" /> My QR • Direct UPI Payment
            </span>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 mt-2">
              Scan &amp; Pay {formatCurrency(booking.totalAmount)}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Booking ID: <strong className="text-slate-900 font-mono">{booking.bookingId}</strong> •{' '}
              {booking.movie?.title}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-500">Payable Amount</p>
            <p className="text-3xl font-display font-black text-emerald-600">
              {formatCurrency(booking.totalAmount)}
            </p>
          </div>
        </div>

        {qrSession?.isPlaceholderUpi && !qrSession?.customQrImageUrl && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Demo Placeholder UPI ID Detected ({qrSession.upiId})</p>
              <p className="mt-0.5">
                UPI apps reject <code>imovies@upi</code> because it is not a registered NPCI account.
                Set your real UPI ID (e.g. <code>yourname@okaxis</code> or{' '}
                <code>9876543210@ybl</code>) or upload your PhonePe/GPay QR photo in{' '}
                <Link to="/admin/settings" className="underline font-bold text-[#E11D48]">
                  Admin → My QR &amp; Policy
                </Link>
                .
              </p>
            </div>
          </div>
        )}

        {booking.bookingStatus === 'cancelled' ? (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-3">
            <XCircle className="h-10 w-10 text-rose-600 mx-auto" />
            <h2 className="font-display font-bold text-lg text-slate-900">
              Payment Cancelled / Rejected
            </h2>
            <p className="text-sm text-slate-600">{booking.cancellationReason}</p>
          </div>
        ) : isAwaitingVerification ? (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 sm:p-8 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <Clock className="h-7 w-7 animate-pulse" />
            </div>
            <h2 className="text-xl font-display font-bold text-slate-900">
              Awaiting Merchant QR Verification
            </h2>
            <p className="text-sm text-slate-700 max-w-lg mx-auto leading-relaxed">
              Your UTR Reference{' '}
              <strong className="text-slate-900 font-mono">{payment.utrNumber}</strong> has been
              submitted and your seats ({booking.seats.map((s) => s.seatNumber).join(', ')}) are
              safely locked. Once the merchant confirms receipt on their My QR account, your
              digital PDF ticket will unlock automatically.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={loadCheckout}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-900 shadow-2xs"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Check Status Now
              </button>
              <button
                onClick={handleCancelPayment}
                disabled={cancelling}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold"
              >
                Cancel &amp; Release Seats
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {/* Left: My QR Card */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
              {/* QR Mode Switcher */}
              <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-bold">
                {qrSession?.customQrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setQrMode('custom')}
                    className={`px-3 py-1 rounded-lg border ${
                      qrMode === 'custom'
                        ? 'bg-[#E11D48] border-[#E11D48] text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    Uploaded My QR
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQrMode('basic')}
                  className={`px-3 py-1 rounded-lg border ${
                    qrMode === 'basic'
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  Universal Personal QR
                </button>
                <button
                  type="button"
                  onClick={() => setQrMode('amount')}
                  className={`px-3 py-1 rounded-lg border ${
                    qrMode === 'amount'
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  Auto-Amount QR
                </button>
              </div>

              <div className="bg-white p-4 rounded-2xl shadow-lg border border-slate-200">
                {qrImageSrc ? (
                  <img
                    src={qrImageSrc}
                    alt="My QR UPI Payment Code"
                    className="w-56 h-56 object-contain"
                  />
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs">
                    QR Unavailable
                  </div>
                )}
              </div>

              {qrMode === 'basic' && (
                <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                  Universal mode: Scan &amp; manually enter{' '}
                  <strong>{formatCurrency(booking.totalAmount)}</strong> (recommended if GPay/PhonePe
                  blocks pre-filled amount QRs).
                </p>
              )}

              <div className="space-y-1">
                <p className="text-sm font-display font-bold text-slate-900">
                  {qrSession?.merchantName || 'IMovies Cinemas'}
                </p>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs">
                  <span className="font-mono font-semibold text-slate-800">{qrSession?.upiId}</span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="text-[#E11D48] hover:text-rose-700"
                    title="Copy UPI ID"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {/* Mobile UPI App Launchers + Download QR */}
              <div className="w-full space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={qrSession?.gpayLink}
                    className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-900 text-center"
                  >
                    Google Pay
                  </a>
                  <a
                    href={qrSession?.phonepeLink}
                    className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-900 text-center"
                  >
                    PhonePe
                  </a>
                  <a
                    href={qrSession?.paytmLink}
                    className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-900 text-center"
                  >
                    Paytm
                  </a>
                  <a
                    href={qrSession?.upiDeepLink}
                    className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#E11D48]"
                  >
                    <ExternalLink className="h-3 w-3" /> Any UPI
                  </a>
                </div>

                {qrImageSrc && (
                  <a
                    href={qrImageSrc}
                    download={`IMovies-Pay-${booking.bookingId}.png`}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Save QR Image (Scan from Gallery in UPI App)
                  </a>
                )}
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                {qrSession?.instructions}
              </p>
            </div>

            {/* Right: Summary + UTR Submission */}
            <div className="space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2.5 text-sm">
                <h2 className="font-display font-bold text-slate-900 mb-1">Ticket Summary</h2>
                <div className="flex justify-between">
                  <span className="text-slate-500">Movie</span>
                  <span className="font-bold text-slate-900">{booking.movie?.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Theatre</span>
                  <span className="text-slate-800 font-medium">{booking.theatre?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Showtime</span>
                  <span className="text-slate-800 font-medium">
                    {formatDate(booking.show?.showDate)} • {formatTime12h(booking.show?.startTime)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Seats</span>
                  <span className="text-[#E11D48] font-bold">
                    {booking.seats.map((s) => s.seatNumber).join(', ')}
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleSubmitUtr}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <h3 className="font-display font-bold text-base text-slate-900">
                  Confirm Your UPI Payment
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    UTR / UPI Transaction Reference ID *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. 435198234567"
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm font-mono text-slate-900 uppercase placeholder-slate-400 focus:outline-none focus:border-[#E11D48]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    Your UPI ID / Payer Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={payerUpiId}
                    onChange={(e) => setPayerUpiId(e.target.value)}
                    placeholder="e.g. arjun@okaxis"
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#E11D48]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl btn-primary-glow text-white font-bold text-sm disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'Submitting UTR...' : 'I Have Paid — Submit UTR'}
                </button>

                <button
                  type="button"
                  onClick={handleCancelPayment}
                  disabled={cancelling}
                  className="w-full py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
                >
                  Cancel Payment &amp; Release Seats
                </button>
              </form>

              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                Direct peer-to-merchant UPI QR verification with zero third-party card storage.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Payment;
