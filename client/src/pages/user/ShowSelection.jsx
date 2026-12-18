import { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { Calendar, MapPin, Film, Users, ArrowLeft } from 'lucide-react';
import api from '../../services/api';
import { useCity } from '../../context/CityContext';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import { PageLoader } from '../../components/common/Skeletons';
import { formatShowDateLabel, formatTime12h, formatDuration } from '../../utils/formatters';

const ShowSelection = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCity, setCityModalOpen } = useCity();
  const { registerPageHandler } = useVoiceAssistant();

  const [movie, setMovie] = useState(null);
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('');
  const [formatFilter, setFormatFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');

  const dateTabs = useMemo(
    () => Array.from({ length: 5 }).map((_, i) => dayjs().add(i, 'day').format('YYYY-MM-DD')),
    []
  );

  useEffect(() => {
    setSelectedDate(dateTabs[0]);
  }, [dateTabs]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const movieRes = await api.get(`/movies/${id}`);
        if (!active) return;
        const m = movieRes.data.movie;
        setMovie(m);

        const params = new URLSearchParams({
          movieId: m._id,
          city: selectedCity,
          includePast: 'true',
        });
        if (selectedDate) params.set('date', selectedDate);
        if (formatFilter !== 'All') params.set('format', formatFilter);
        if (languageFilter !== 'All') params.set('language', languageFilter);

        const showsRes = await api.get(`/shows?${params.toString()}`);
        if (active) setShows(showsRes.data.shows || []);
      } finally {
        if (active) setLoading(false);
      }
    };
    if (selectedDate) load();
    return () => {
      active = false;
    };
  }, [id, selectedCity, selectedDate, formatFilter, languageFilter]);

  useEffect(() => {
    return registerPageHandler('shows', async ({ text }) => {
      if (text.includes('tomorrow') && dateTabs[1]) {
        setSelectedDate(dateTabs[1]);
        return 'Switched show date to tomorrow.';
      }
      if (text.includes('today') && dateTabs[0]) {
        setSelectedDate(dateTabs[0]);
        return 'Switched show date to today.';
      }

      const activeShows = shows.filter(
        (s) => s.status === 'scheduled' && new Date(s.showDateTime) > new Date() && s.availableSeats > 0
      );
      if (activeShows.length === 0) {
        return 'No bookable shows found on this date. Try saying "Select tomorrow".';
      }

      let chosen = null;
      if (text.includes('imax')) {
        chosen = activeShows.find((s) => s.format === 'IMAX');
      } else if (text.includes('3d')) {
        chosen = activeShows.find((s) => s.format === '3D');
      } else if (text.includes('4dx')) {
        chosen = activeShows.find((s) => s.format === '4DX');
      } else if (text.includes('morning')) {
        chosen = activeShows.find((s) => Number(s.startTime.split(':')[0]) < 12);
      } else if (text.includes('afternoon')) {
        chosen = activeShows.find((s) => {
          const h = Number(s.startTime.split(':')[0]);
          return h >= 12 && h < 17;
        });
      } else if (text.includes('evening')) {
        chosen = activeShows.find((s) => {
          const h = Number(s.startTime.split(':')[0]);
          return h >= 17 && h < 20;
        });
      } else if (text.includes('night')) {
        chosen = activeShows.find((s) => Number(s.startTime.split(':')[0]) >= 20);
      } else {
        const timeMatch = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
        if (timeMatch) {
          let hr = Number(timeMatch[1]);
          const ampm = (timeMatch[3] || '').toLowerCase();
          if (ampm === 'pm' && hr < 12) hr += 12;
          if (ampm === 'am' && hr === 12) hr = 0;
          chosen = activeShows.find((s) => Number(s.startTime.split(':')[0]) === hr) || activeShows[0];
        }
      }

      if (!chosen) chosen = activeShows[0];
      navigate(`/shows/${chosen._id}/seats`);
      return `Opening seat map for ${chosen.theatre?.name} at ${formatTime12h(chosen.startTime)} (${chosen.format}).`;
    });
  }, [dateTabs, navigate, registerPageHandler, shows]);

  if (loading && !movie) return <PageLoader label="Loading showtimes..." />;

  const groupedByTheatre = shows.reduce((acc, show) => {
    const tid = show.theatre?._id;
    if (!tid) return acc;
    if (!acc[tid]) acc[tid] = { theatre: show.theatre, shows: [] };
    acc[tid].shows.push(show);
    return acc;
  }, {});

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {movie && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-4">
            <img
              src={movie.poster}
              alt={movie.title}
              className="w-16 h-24 object-cover rounded-xl border border-slate-200 shrink-0"
            />
            <div>
              <Link
                to={`/movies/${movie.slug || movie._id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#E11D48] mb-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Movie Details
              </Link>
              <h1 className="text-2xl font-display font-extrabold text-slate-900">{movie.title}</h1>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                {movie.certification} • {formatDuration(movie.duration)} •{' '}
                {(movie.genre || []).join(', ')}
              </p>
            </div>
          </div>

          <button
            onClick={() => setCityModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 self-start sm:self-center"
          >
            <MapPin className="h-4 w-4 text-[#E11D48]" />
            {selectedCity === 'All' ? 'All India' : selectedCity}
          </button>
        </div>
      )}

      {/* Date & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {dateTabs.map((d) => {
            const active = selectedDate === d;
            return (
              <button
                key={d}
                onClick={() => setSelectedDate(d)}
                className={`px-4 py-2.5 rounded-xl border text-left shrink-0 transition ${
                  active
                    ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-lg shadow-rose-500/25'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300'
                }`}
              >
                <p className="text-xs font-bold">{formatShowDateLabel(d)}</p>
                <p className="text-[11px] opacity-85">{dayjs(d).format('DD MMM')}</p>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-800"
          >
            <option value="All">All Languages</option>
            {(movie?.language || []).map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-800"
          >
            <option value="All">All Formats</option>
            {['2D', '3D', 'IMAX', '4DX'].map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Theatre Showtime List */}
      {loading ? (
        <PageLoader label="Fetching showtimes..." />
      ) : Object.keys(groupedByTheatre).length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 shadow-sm">
          <Calendar className="h-8 w-8 text-[#E11D48] mx-auto" />
          <p className="text-lg font-display font-bold text-slate-900">
            No shows available in {selectedCity} on {dayjs(selectedDate).format('DD MMM YYYY')}
          </p>
          <p className="text-sm text-slate-500">
            Try choosing another date or switching your city.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.values(groupedByTheatre).map(({ theatre, shows: tShows }) => (
            <div
              key={theatre._id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900">{theatre.name}</h2>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3.5 w-3.5 text-[#E11D48]" />
                    {theatre.address}, {theatre.city}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(theatre.facilities || []).slice(0, 3).map((f) => (
                    <span key={f} className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700">
                      {f}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {tShows.map((show) => {
                  const isExpired =
                    show.status !== 'scheduled' || new Date(show.showDateTime) <= new Date();
                  const isSoldOut = show.availableSeats <= 0;
                  const disabled = isExpired || isSoldOut;

                  return disabled ? (
                    <div
                      key={show._id}
                      className="p-3 rounded-xl bg-slate-100 border border-slate-200 opacity-60 cursor-not-allowed text-center"
                    >
                      <p className="text-sm font-bold text-slate-400">
                        {formatTime12h(show.startTime)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isSoldOut ? 'Sold Out' : 'Closed'}
                      </p>
                    </div>
                  ) : (
                    <Link
                      key={show._id}
                      to={`/shows/${show._id}/seats`}
                      className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-300 hover:border-[#E11D48] hover:bg-rose-50 text-center transition group"
                    >
                      <p className="text-sm font-extrabold text-emerald-700 group-hover:text-[#E11D48]">
                        {formatTime12h(show.startTime)}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 flex items-center justify-center gap-1 font-medium">
                        <Film className="h-3 w-3" /> {show.format} • {show.language}
                      </p>
                      <p className="text-[11px] text-slate-700 mt-1 flex items-center justify-center gap-1 font-semibold">
                        <Users className="h-3 w-3 text-[#E11D48]" />
                        {show.availableSeats} seats • ₹{show.seatPricing?.Silver}+
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ShowSelection;
