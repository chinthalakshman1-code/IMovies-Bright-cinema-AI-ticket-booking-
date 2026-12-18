import { useEffect, useRef, useState } from 'react';
import { QrCode, Camera, CameraOff, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatDate, formatTime12h } from '../../utils/formatters';

const VerifyTicket = () => {
  const [code, setCode] = useState('');
  const [shows, setShows] = useState([]);
  const [selectedShowId, setSelectedShowId] = useState('');
  const [result, setResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [scannerActive, setScannerActive] = useState(false);
  const scannerRef = useRef(null);

  useEffect(() => {
    api
      .get('/shows?includePast=true')
      .then(({ data }) => setShows(data.shows || []))
      .catch(() => {});

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const runVerification = async (ticketCode, markCheckedIn = false) => {
    if (!ticketCode?.trim()) return;
    setVerifying(true);
    try {
      const { data } = await api.post('/admin/verify-ticket', {
        code: ticketCode.trim(),
        showId: selectedShowId || null,
        markCheckedIn,
      });
      setResult(data);
      if (data.status === 'checked_in') {
        toast.success('Ticket checked in!');
      } else if (data.status === 'valid') {
        toast.success('Valid ticket found');
      } else {
        toast.warning(data.message);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    runVerification(code, false);
  };

  const toggleScanner = async () => {
    if (scannerActive) {
      if (scannerRef.current) {
        await scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
      setScannerActive(false);
      return;
    }

    try {
      const html5Qr = new Html5Qrcode('qr-reader');
      scannerRef.current = html5Qr;
      setScannerActive(true);
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          setCode(decodedText);
          runVerification(decodedText, false);
          html5Qr.stop().catch(() => {});
          setScannerActive(false);
        },
        () => {}
      );
    } catch {
      setScannerActive(false);
      toast.error('Camera access unavailable or denied. Use manual ticket code entry.');
    }
  };

  const statusVisual = {
    valid: { icon: CheckCircle2, color: 'text-emerald-700', border: 'border-emerald-300 bg-emerald-50' },
    checked_in: { icon: CheckCircle2, color: 'text-emerald-700', border: 'border-emerald-300 bg-emerald-50' },
    already_checked_in: { icon: AlertTriangle, color: 'text-amber-700', border: 'border-amber-300 bg-amber-50' },
    cancelled: { icon: XCircle, color: 'text-rose-700', border: 'border-rose-300 bg-rose-50' },
    invalid: { icon: XCircle, color: 'text-rose-700', border: 'border-rose-300 bg-rose-50' },
  };

  const activeVis = result ? statusVisual[result.status] || statusVisual.invalid : null;
  const StatusIcon = activeVis?.icon;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-display font-extrabold text-slate-900 flex items-center gap-2">
          <QrCode className="h-6 w-6 text-[#E11D48]" /> Ticket Verification &amp; Gate Check-In
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Scan the customer&apos;s QR code with your camera or enter their Booking ID / QR token manually.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Optional: Restrict to Specific Show
            </label>
            <select
              value={selectedShowId}
              onChange={(e) => setSelectedShowId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900"
            >
              <option value="">Any Scheduled Show</option>
              {shows.slice(0, 40).map((s) => (
                <option key={s._id} value={s._id}>
                  {s.movie?.title} — {s.theatre?.name} ({formatDate(s.showDate)} {s.startTime})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <label className="block text-xs font-bold text-slate-600">
              Booking ID (e.g. IMV-SEED-1001) or QR Token
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="IMV-XXXXXX-XXXXXX or IMV...."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-mono"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={verifying || !code.trim()}
                className="flex-1 py-2.5 rounded-xl btn-primary-glow text-white text-xs font-bold disabled:opacity-50"
              >
                {verifying ? 'Verifying...' : 'Verify Ticket'}
              </button>
              <button
                type="button"
                onClick={toggleScanner}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                {scannerActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                {scannerActive ? 'Stop Cam' : 'Scan QR'}
              </button>
            </div>
          </form>

          <div
            id="qr-reader"
            className={`rounded-xl overflow-hidden bg-black ${scannerActive ? 'min-h-[240px]' : 'hidden'}`}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          {!result ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-400 space-y-2">
              <QrCode className="h-12 w-12 opacity-40" />
              <p className="text-sm">Scan or enter a ticket code to verify authenticity.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`rounded-xl border p-4 flex items-start gap-3 ${activeVis.border}`}>
                <StatusIcon className={`h-6 w-6 shrink-0 ${activeVis.color}`} />
                <div>
                  <p className={`font-display font-bold uppercase text-sm ${activeVis.color}`}>
                    {result.status.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-slate-800 mt-0.5">{result.message}</p>
                </div>
              </div>

              {result.booking && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                  <p className="text-slate-900 font-bold text-sm">{result.booking.movie?.title}</p>
                  <p className="text-slate-600">
                    Customer: <strong className="text-slate-900">{result.booking.user?.name}</strong> (
                    {result.booking.user?.email})
                  </p>
                  <p className="text-slate-600">
                    Theatre: <strong className="text-slate-900">{result.booking.theatre?.name}</strong> (
                    {result.booking.screen?.name})
                  </p>
                  <p className="text-slate-600">
                    Show: {formatDate(result.booking.show?.showDate)} at{' '}
                    {formatTime12h(result.booking.show?.startTime)}
                  </p>
                  <p className="text-slate-600">
                    Seats:{' '}
                    <strong className="text-[#E11D48]">
                      {result.booking.seats?.map((s) => s.seatNumber).join(', ')}
                    </strong>
                  </p>
                </div>
              )}

              {result.status === 'valid' && (
                <button
                  onClick={() => runVerification(code, true)}
                  disabled={verifying}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition"
                >
                  Approve &amp; Mark Checked In
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerifyTicket;
