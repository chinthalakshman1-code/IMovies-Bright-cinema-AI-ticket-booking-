import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, ShieldCheck, Ticket, Mic } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import SeatMap from '../../components/seats/SeatMap';
import { PageLoader } from '../../components/common/Skeletons';
import { formatCurrency, formatDate, formatTime12h } from '../../utils/formatters';

const pickSmartSeats = (rows, count, category = null) => {
  const candidateRows = category ? rows.filter((r) => r.category === category) : [...rows].reverse();
  for (const row of candidateRows) {
    const seatsInRow = row.seats;
    const mid = Math.floor(seatsInRow.length / 2);
    const windows = [];
    for (let i = 0; i <= seatsInRow.length - count; i++) {
      const slice = seatsInRow.slice(i, i + count);
      if (slice.every((s) => s.status === 'available' || s.lockedByMe)) {
        const centerDist = Math.abs(i + count / 2 - mid);
        windows.push({ slice, centerDist });
      }
    }
    if (windows.length > 0) {
      windows.sort((a, b) => a.centerDist - b.centerDist);
      return {
        category: row.category,
        seats: windows[0].slice.map((s) => s.seatNumber),
      };
    }
  }
  const fallback = candidateRows
    .flatMap((r) => r.seats)
    .filter((s) => s.status === 'available' || s.lockedByMe)
    .slice(0, count)
    .map((s) => s.seatNumber);
  return { category: category || '', seats: fallback };
};

const SeatSelection = () => {
  const { showId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { registerPageHandler, startListening } = useVoiceAssistant();

  const [seatData, setSeatData] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locking, setLocking] = useState(false);
  const voiceAutoAppliedRef = useRef(false);

  const loadSeatMap = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const { data } = await api.get(`/shows/${showId}/seats`);
        setSeatData(data);

        const availableSet = new Set();
        for (const row of data.rows || []) {
          for (const s of row.seats) {
            if (s.status === 'available' || s.lockedByMe) {
              availableSet.add(s.seatNumber);
            }
          }
        }
        setSelectedSeats((prev) => prev.filter((sn) => availableSet.has(sn)));

        // Auto-select seats when navigated via fast voice command (?voiceSeats=2&voiceCat=Gold)
        const voiceCount = Number(searchParams.get('voiceSeats') || 0);
        const voiceCat = searchParams.get('voiceCat') || null;
        if (!voiceAutoAppliedRef.current && voiceCount > 0 && data.rows?.length) {
          voiceAutoAppliedRef.current = true;
          const picked = pickSmartSeats(data.rows, Math.min(10, voiceCount), voiceCat);
          if (picked.seats.length > 0) {
            setSelectedSeats(picked.seats);
            toast.success(`Voice AI selected: ${picked.seats.join(', ')}`);
          }
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Unable to load seats'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [searchParams, showId]
  );

  useEffect(() => {
    loadSeatMap();
    const interval = setInterval(() => loadSeatMap(true), 15000);
    return () => clearInterval(interval);
  }, [loadSeatMap]);

  const toggleSeat = (seat) => {
    setSelectedSeats((prev) => {
      if (prev.includes(seat.seatNumber)) {
        return prev.filter((s) => s !== seat.seatNumber);
      }
      if (prev.length >= 10) {
        toast.warning('You can select up to 10 seats per booking');
        return prev;
      }
      return [...prev, seat.seatNumber];
    });
  };

  const seatLookup = new Map();
  for (const r of seatData?.rows || []) {
    for (const s of r.seats) seatLookup.set(s.seatNumber, s);
  }
  const selectedDetails = selectedSeats.map((sn) => seatLookup.get(sn)).filter(Boolean);
  const ticketSubtotal = selectedDetails.reduce((sum, s) => sum + (s.price || 0), 0);

  const handleProceed = useCallback(async () => {
    if (selectedSeats.length === 0) {
      toast.warning('Please select at least one seat');
      return false;
    }
    if (!isAuthenticated) {
      toast.info('Please log in to lock your seats and continue');
      navigate(`/login?redirect=${encodeURIComponent(`/shows/${showId}/seats`)}`);
      return false;
    }

    setLocking(true);
    try {
      const { data } = await api.post('/reservations', {
        showId,
        seats: selectedSeats,
      });
      toast.success('Seats locked for 10 minutes!');
      navigate(`/booking/summary/${data.reservation._id}`);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not lock selected seats'));
      await loadSeatMap(true);
      return false;
    } finally {
      setLocking(false);
    }
  }, [isAuthenticated, loadSeatMap, navigate, selectedSeats, showId]);

  useEffect(() => {
    return registerPageHandler('seats', async (cmd) => {
      if (!seatData?.rows) return 'Seat layout is still loading.';

      if (cmd.action === 'clear') {
        setSelectedSeats([]);
        return 'Cleared all selected seats.';
      }

      if (cmd.action === 'proceed') {
        if (selectedSeats.length === 0) {
          return 'Please select at least one seat first, for example say "Select 2 Gold seats".';
        }
        const ok = await handleProceed();
        return ok
          ? `Locking seats ${selectedSeats.join(', ')} and opening booking summary.`
          : 'Could not proceed yet. Please ensure you are signed in and seats are available.';
      }

      const allSeats = seatData.rows.flatMap((r) => r.seats);
      const seatByCode = new Map(allSeats.map((s) => [s.seatNumber, s]));

      if (cmd.action === 'deselect') {
        const toRemove = new Set(cmd.seats);
        setSelectedSeats((prev) => prev.filter((s) => !toRemove.has(s)));
        return `Deselected seats ${cmd.seats.join(', ')}.`;
      }

      if (cmd.action === 'select_explicit') {
        const added = [];
        const unavailable = [];
        for (const code of cmd.seats) {
          const seatObj = seatByCode.get(code);
          if (seatObj && (seatObj.status === 'available' || seatObj.lockedByMe)) {
            added.push(code);
          } else {
            unavailable.push(code);
          }
        }
        if (added.length > 0) {
          setSelectedSeats((prev) => [...new Set([...prev, ...added])].slice(0, 10));
        }
        if (added.length > 0 && unavailable.length === 0) {
          return `Selected seats ${added.join(', ')}. Say "Lock seats" when ready.`;
        }
        if (added.length > 0) {
          return `Selected ${added.join(', ')}. Seats ${unavailable.join(', ')} are unavailable.`;
        }
        return `Seats ${unavailable.join(', ')} are not available.`;
      }

      if (cmd.action === 'select_smart') {
        const count = Math.min(10, Math.max(1, cmd.count || 2));
        const picked = pickSmartSeats(seatData.rows, count, cmd.category);
        if (picked.seats.length > 0) {
          setSelectedSeats(picked.seats);
          return `Selected ${picked.seats.length} ${picked.category} seats: ${picked.seats.join(', ')}. Say "Lock seats" to proceed.`;
        }
        return `Sorry, no ${cmd.category || ''} seats are currently available.`;
      }

      return 'Try saying "Select 2 Gold seats" or "Select A1 and A2".';
    });
  }, [handleProceed, registerPageHandler, seatData, selectedSeats]);

  if (loading) return <PageLoader label="Loading live seat layout..." />;
  if (!seatData?.show) return null;

  const { show, rows, summary } = seatData;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <Link
            to={`/movies/${show.movie?.slug || show.movie?._id}/shows`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#E11D48]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Change Showtime
          </Link>
          <h1 className="text-xl sm:text-2xl font-display font-extrabold text-slate-900">
            {show.movie?.title}{' '}
            <span className="text-sm font-medium text-slate-500">
              ({show.format} • {show.language})
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {show.theatre?.name} ({show.screen?.name}) • {formatDate(show.showDate)} at{' '}
            {formatTime12h(show.startTime)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={startListening}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-[#E11D48]"
          >
            <Mic className="h-3.5 w-3.5" /> Voice Pick Seats
          </button>
          <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
            {summary?.availableCount} / {summary?.totalSeats} Available
          </span>
          <button
            onClick={() => loadSeatMap(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Seat Layout + Sticky Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 shadow-sm">
          <SeatMap
            rows={rows}
            aisleAfterCols={show.screen?.aisleAfterCols || []}
            selectedSeats={selectedSeats}
            onToggleSeat={toggleSeat}
          />
        </div>

        <aside className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 lg:sticky lg:top-20 shadow-sm">
          <h2 className="font-display font-bold text-lg text-slate-900">Booking Summary</h2>

          {selectedDetails.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Tap green seats on the map or use Voice AI (&ldquo;Select 2 Gold seats&rdquo;).
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {selectedDetails.map((s) => (
                  <span
                    key={s.seatNumber}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-[#E11D48]"
                  >
                    {s.seatNumber} ({s.category})
                  </span>
                ))}
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Seats ({selectedDetails.length})</span>
                  <span className="text-slate-900 font-bold">{formatCurrency(ticketSubtotal)}</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Convenience fee &amp; taxes are calculated on the next step.
                </p>
              </div>
            </div>
          )}

          <button
            onClick={handleProceed}
            disabled={selectedSeats.length === 0 || locking}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl btn-primary-glow text-white font-bold text-sm disabled:opacity-40"
          >
            <Ticket className="h-4 w-4" />
            {locking
              ? 'Locking Seats...'
              : `Lock ${selectedSeats.length || ''} Seat${selectedSeats.length === 1 ? '' : 's'} & Continue`}
          </button>

          <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            Atomic seat reservation prevents double booking while you complete payment.
          </p>
        </aside>
      </div>
    </div>
  );
};

export default SeatSelection;
