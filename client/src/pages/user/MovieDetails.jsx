import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Star,
  Clock,
  Calendar,
  Ticket,
  Bookmark,
  Play,
  MapPin,
  User,
  Users,
  Clapperboard,
  Film,
  X,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCity } from '../../context/CityContext';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import { PageLoader } from '../../components/common/Skeletons';
import { formatDuration, formatDate } from '../../utils/formatters';
import { parseTrailerSource } from '../../utils/trailer';

const MovieDetails = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, toggleSaveMovie } = useAuth();
  const { selectedCity, selectCity } = useCity();
  const { registerPageHandler } = useVoiceAssistant();

  const [movie, setMovie] = useState(null);
  const [availableCities, setAvailableCities] = useState([]);
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [useNoCookie, setUseNoCookie] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/movies/${id}`);
        if (!active) return;
        setMovie(data.movie);
        setAvailableCities(data.availableCities || []);

        const showsRes = await api.get(
          `/shows?movieId=${data.movie._id}&city=${encodeURIComponent(selectedCity)}`
        );
        if (active) setShows(showsRes.data.shows || []);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load movie'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, selectedCity]);

  useEffect(() => {
    if (searchParams.get('playTrailer') === '1' && movie?.trailerUrl) {
      setTrailerOpen(true);
    }
  }, [movie?.trailerUrl, searchParams]);

  useEffect(() => {
    if (!movie) return;
    return registerPageHandler('movieDetails', async (cmd) => {
      if (cmd?.text && /trailer/i.test(cmd.text)) {
        if (!movie.trailerUrl) return `${movie.title} does not have a trailer yet.`;
        setTrailerOpen(true);
        return `Playing trailer for ${movie.title}.`;
      }
      if (movie.status === 'coming_soon') {
        return `${movie.title} is coming soon and bookings are not open yet.`;
      }
      navigate(`/movies/${movie.slug || movie._id}/shows`);
      return `Opening showtimes for ${movie.title}.`;
    });
  }, [movie, navigate, registerPageHandler]);

  const isSaved = user?.savedMovies?.some(
    (m) => String(typeof m === 'object' ? m._id : m) === String(movie?._id)
  );

  const handleToggleSave = async () => {
    if (!isAuthenticated) {
      toast.info('Please log in to save movies');
      navigate('/login');
      return;
    }
    try {
      const res = await toggleSaveMovie(movie._id);
      toast.success(res.saved ? 'Saved to your watchlist' : 'Removed from watchlist');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <PageLoader label="Loading movie details..." />;
  if (!movie) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-display font-bold text-slate-900">Movie Not Found</h2>
        <Link to="/movies" className="inline-block px-5 py-2.5 rounded-xl btn-primary-glow text-white">
          Back to Movies
        </Link>
      </div>
    );
  }

  const showsByTheatre = shows.reduce((acc, s) => {
    const tid = s.theatre?._id;
    if (!tid) return acc;
    if (!acc[tid]) acc[tid] = { theatre: s.theatre, items: [] };
    acc[tid].items.push(s);
    return acc;
  }, {});

  return (
    <div className="pb-16">
      {/* Backdrop Hero */}
      <div className="relative min-h-[420px] overflow-hidden shadow-lg">
        <img
          src={movie.backdrop}
          alt={movie.title}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/35" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row gap-8 items-start md:items-end">
          <img
            src={movie.poster}
            alt={movie.title}
            className="w-44 sm:w-56 aspect-[2/3] object-cover rounded-2xl border-2 border-white/30 shadow-2xl shrink-0"
          />

          <div className="space-y-4 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
              <span className="px-3 py-1 rounded-lg bg-[#E11D48] text-white">
                {movie.status === 'coming_soon' ? 'Coming Soon' : 'Now Showing'}
              </span>
              <span className="px-3 py-1 rounded-lg bg-white text-slate-900">
                {movie.certification}
              </span>
              {(movie.formats || []).map((f) => (
                <span key={f} className="px-3 py-1 rounded-lg bg-white/15 backdrop-blur text-white">
                  {f}
                </span>
              ))}
            </div>

            <h1 className="text-3xl sm:text-5xl font-display font-extrabold text-white">
              {movie.title}
            </h1>

            <div className="flex flex-wrap items-center gap-5 text-sm text-slate-200">
              {movie.rating > 0 && (
                <span className="inline-flex items-center gap-1.5 text-white font-bold">
                  <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                  {movie.rating.toFixed(1)}/10
                  <span className="text-xs font-normal text-slate-300">
                    ({(movie.votesCount || 0).toLocaleString()} votes)
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-rose-400" />
                {formatDuration(movie.duration)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-rose-400" />
                {formatDate(movie.releaseDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Film className="h-4 w-4 text-rose-400" />
                {(movie.genre || []).join(', ')}
              </span>
            </div>

            <p className="text-sm text-slate-200">
              Languages: <span className="text-white font-semibold">{(movie.language || []).join(', ')}</span>
              {' • '}
              Director: <span className="text-white font-semibold">{movie.director}</span>
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {movie.status !== 'coming_soon' && (
                <Link
                  to={`/movies/${movie.slug || movie._id}/shows`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl btn-primary-glow text-white font-bold text-sm"
                >
                  <Ticket className="h-4 w-4" />
                  Book Tickets
                </Link>
              )}

              {movie.trailerUrl && (
                <button
                  onClick={() => setTrailerOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm shadow transition"
                >
                  <Play className="h-4 w-4 text-[#E11D48]" />
                  Watch Trailer
                </button>
              )}

              <button
                onClick={handleToggleSave}
                className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-semibold transition ${
                  isSaved
                    ? 'bg-rose-500 border-rose-400 text-white'
                    : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                }`}
              >
                <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-white' : ''}`} />
                {isSaved ? 'Saved' : 'Save Movie'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Details Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-2xl font-display font-bold text-slate-900">About the Movie</h2>
            <p className="text-slate-600 leading-relaxed">{movie.description}</p>

            {/* Cast Section */}
            {movie.cast?.length > 0 && (
              <div className="pt-4 space-y-4">
                <h3 className="text-xl font-display font-bold text-slate-900 flex items-center gap-2">
                  <Users className="h-5 w-5 text-[#E11D48]" /> Cast
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {movie.cast.map((member, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs hover:border-rose-300 transition"
                    >
                      {member.image ? (
                        <img
                          src={member.image}
                          alt={member.name}
                          className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-full bg-gradient-to-br from-rose-100 to-indigo-100 text-[#E11D48] flex items-center justify-center font-display font-extrabold text-base shrink-0">
                          {member.name?.charAt(0)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{member.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          as {member.role || 'Actor'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Crew Section */}
            {(() => {
              const hasDirectorInCrew = (movie.crew || []).some(
                (c) => c.name?.toLowerCase() === movie.director?.toLowerCase()
              );
              const crewList = [
                ...(movie.director && !hasDirectorInCrew
                  ? [{ name: movie.director, role: 'Director', department: 'Direction' }]
                  : []),
                ...(movie.crew || []),
              ];
              if (crewList.length === 0) return null;

              return (
                <div className="pt-4 space-y-4">
                  <h3 className="text-xl font-display font-bold text-slate-900 flex items-center gap-2">
                    <Clapperboard className="h-5 w-5 text-indigo-600" /> Crew
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {crewList.map((member, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs hover:border-indigo-300 transition"
                      >
                        {member.image ? (
                          <img
                            src={member.image}
                            alt={member.name}
                            className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                            <User className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{member.name}</p>
                          <p className="text-xs font-semibold text-indigo-700 truncate">
                            {member.role || 'Crew'}
                          </p>
                          {member.department && (
                            <p className="text-[11px] text-slate-400 truncate">
                              {member.department}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Available Cities */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 h-fit shadow-sm">
            <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#E11D48]" />
              Available Cities
            </h3>
            {availableCities.length === 0 ? (
              <p className="text-sm text-slate-500">Showtimes will be announced soon.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableCities.map((city) => (
                  <button
                    key={city}
                    onClick={() => selectCity(city)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      selectedCity.toLowerCase() === city.toLowerCase()
                        ? 'bg-[#E11D48] border-[#E11D48] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-rose-300'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Theatres & Upcoming Showtimes in Selected City */}
        {movie.status !== 'coming_soon' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-display font-bold text-slate-900">
                {selectedCity === 'All'
                  ? 'Showtimes Across India'
                  : `Showtimes in ${selectedCity}`}
              </h2>
              <Link
                to={`/movies/${movie.slug || movie._id}/shows`}
                className="text-sm font-bold text-[#E11D48] hover:underline"
              >
                Full Showtime Schedule →
              </Link>
            </div>

            {Object.keys(showsByTheatre).length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <p className="text-sm text-slate-500">
                  No shows scheduled in {selectedCity} right now. Select an available city on the
                  right to view theatres.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.values(showsByTheatre).map(({ theatre, items }) => (
                  <div
                    key={theatre._id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
                  >
                    <div>
                      <h3 className="font-display font-bold text-lg text-slate-900">
                        {theatre.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {theatre.address}, {theatre.city}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {items.slice(0, 6).map((show) => (
                        <Link
                          key={show._id}
                          to={`/shows/${show._id}/seats`}
                          className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-300 hover:border-[#E11D48] hover:bg-rose-50 text-center transition"
                        >
                          <p className="text-sm font-extrabold text-emerald-700">{show.startTime}</p>
                          <p className="text-[10px] text-slate-600 font-medium">
                            {show.format} • ₹{show.seatPricing?.Silver}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Trailer Modal */}
      {trailerOpen && (() => {
        const trailer = parseTrailerSource(movie.trailerUrl, { noCookie: useNoCookie });
        return (
          <div
            onClick={() => setTrailerOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
                <h3 className="font-display font-bold text-slate-900">
                  {movie.title} — Official Trailer
                </h3>
                <button
                  onClick={() => setTrailerOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  aria-label="Close trailer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="aspect-video bg-black">
                {trailer.type === 'video' ? (
                  <video
                    src={trailer.embedUrl}
                    controls
                    autoPlay
                    playsInline
                    className="w-full h-full"
                  />
                ) : (
                  <iframe
                    src={trailer.embedUrl}
                    title={`${movie.title} Trailer`}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                )}
              </div>
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center gap-3">
                  <span>Video not loading?</span>
                  {trailer.type === 'youtube' && (
                    <button
                      type="button"
                      onClick={() => setUseNoCookie((v) => !v)}
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      {useNoCookie ? 'Switch to Standard Player' : 'Try Privacy Player'}
                    </button>
                  )}
                </div>
                {trailer.externalUrl && (
                  <a
                    href={trailer.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-bold text-[#E11D48] hover:underline"
                  >
                    Open Trailer in New Tab <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default MovieDetails;
