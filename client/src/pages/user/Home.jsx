import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Star,
  Clock,
  Ticket,
  ChevronRight,
  Flame,
  Award,
  Sparkles,
  MapPin,
  Building2,
  Mic,
  Share2,
} from 'lucide-react';
import api from '../../services/api';
import { useCity } from '../../context/CityContext';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import MovieCard from '../../components/movies/MovieCard';
import { SectionSkeleton } from '../../components/common/Skeletons';
import { formatDuration } from '../../utils/formatters';

const MovieShelf = ({ title, icon: Icon, movies, viewAllLink, loading }) => (
  <section className="space-y-5">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="h-9 w-9 rounded-xl bg-rose-50 border border-rose-200 text-[#E11D48] flex items-center justify-center">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-900">{title}</h2>
      </div>
      {viewAllLink && (
        <Link
          to={viewAllLink}
          className="inline-flex items-center gap-1 text-sm font-bold text-[#E11D48] hover:text-rose-700 transition"
        >
          See All <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </div>

    {loading ? (
      <SectionSkeleton count={5} />
    ) : movies.length === 0 ? (
      <p className="text-sm text-slate-500 py-6">No movies available in this category yet.</p>
    ) : (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
        {movies.map((movie) => (
          <MovieCard key={movie._id} movie={movie} />
        ))}
      </div>
    )}
  </section>
);

const Home = () => {
  const { selectedCity, setCityModalOpen } = useCity();
  const { startListening, setShareModalOpen } = useVoiceAssistant();
  const [loading, setLoading] = useState(true);
  const [heroMovies, setHeroMovies] = useState([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [nowShowing, setNowShowing] = useState([]);
  const [comingSoon, setComingSoon] = useState([]);
  const [trending, setTrending] = useState([]);
  const [topRated, setTopRated] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [theatres, setTheatres] = useState([]);

  useEffect(() => {
    let active = true;
    const loadHomeData = async () => {
      setLoading(true);
      try {
        const [
          featuredRes,
          cityNowRes,
          allNowRes,
          soonRes,
          trendRes,
          topRes,
          recRes,
          theatreRes,
        ] = await Promise.all([
          api.get('/movies?featured=true&limit=5'),
          api.get(`/movies?status=now_showing&city=${encodeURIComponent(selectedCity)}&limit=10`),
          api.get('/movies?status=now_showing&limit=10'),
          api.get('/movies?status=coming_soon&limit=5'),
          api.get('/movies?trending=true&limit=5'),
          api.get('/movies?status=now_showing&sort=rating&limit=5'),
          api.get('/movies?recommended=true&limit=5'),
          api.get(`/theatres?city=${encodeURIComponent(selectedCity)}`),
        ]);

        if (!active) return;
        const featuredList = featuredRes.data.movies?.length
          ? featuredRes.data.movies
          : allNowRes.data.movies?.slice(0, 3) || [];
        setHeroMovies(featuredList);
        setNowShowing(
          cityNowRes.data.movies?.length ? cityNowRes.data.movies : allNowRes.data.movies || []
        );
        setComingSoon(soonRes.data.movies || []);
        setTrending(trendRes.data.movies || []);
        setTopRated(topRes.data.movies || []);
        setRecommended(recRes.data.movies || []);
        setTheatres(theatreRes.data.theatres || []);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadHomeData();
    return () => {
      active = false;
    };
  }, [selectedCity]);

  useEffect(() => {
    if (heroMovies.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroMovies.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [heroMovies.length]);

  const featured = heroMovies[heroIndex];

  return (
    <div className="space-y-14 pb-10">
      {/* Bright Framed Hero Banner */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <section className="relative min-h-[430px] sm:min-h-[500px] rounded-3xl flex items-end overflow-hidden shadow-2xl shadow-slate-900/15 border border-slate-200">
          {featured ? (
            <>
              <img
                src={featured.backdrop}
                alt={featured.title}
                className="absolute inset-0 w-full h-full object-cover object-center scale-105 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/20" />

              <div className="relative w-full px-6 sm:px-12 py-10 sm:py-14">
                <div className="max-w-2xl space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
                    <span className="px-3 py-1 rounded-full bg-[#E11D48] text-white uppercase tracking-wider shadow">
                      Featured Premiere
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white/90 text-slate-900">
                      {featured.certification}
                    </span>
                    {featured.rating > 0 && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-950">
                        <Star className="h-3.5 w-3.5 fill-slate-950" />
                        {featured.rating.toFixed(1)} / 10
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-slate-200">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(featured.duration)}
                    </span>
                  </div>

                  <h1 className="text-3xl sm:text-5xl lg:text-6xl font-display font-black text-gradient-crimson tracking-tight leading-tight">
                    {featured.title}
                  </h1>

                  <p className="text-sm sm:text-base text-slate-200 line-clamp-3 leading-relaxed">
                    {featured.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      to={`/movies/${featured.slug || featured._id}/shows`}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl btn-primary-glow text-white font-bold text-sm"
                    >
                      <Ticket className="h-4 w-4" />
                      Book Tickets
                    </Link>
                    <Link
                      to={`/movies/${featured.slug || featured._id}`}
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/95 hover:bg-white text-slate-900 font-bold text-sm shadow transition"
                    >
                      <Play className="h-4 w-4 text-[#E11D48]" />
                      Trailer &amp; Details
                    </Link>
                    <button
                      type="button"
                      onClick={startListening}
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow transition"
                    >
                      <Mic className="h-4 w-4" />
                      Voice Book
                    </button>
                  </div>
                </div>

                {heroMovies.length > 1 && (
                  <div className="flex items-center gap-2 mt-8">
                    {heroMovies.map((m, idx) => (
                      <button
                        key={m._id}
                        onClick={() => setHeroIndex(idx)}
                        aria-label={`Show featured movie ${m.title}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === heroIndex ? 'w-8 bg-[#E11D48]' : 'w-2.5 bg-white/50 hover:bg-white'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="w-full px-8 py-24 animate-pulse bg-slate-200" />
          )}
        </section>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Now Showing */}
        <MovieShelf
          title={selectedCity === 'All' ? 'Now Showing Across India' : `Now Showing in ${selectedCity}`}
          icon={Ticket}
          movies={nowShowing.slice(0, 5)}
          viewAllLink="/movies?status=now_showing"
          loading={loading}
        />

        {/* Trending */}
        <MovieShelf
          title="Trending Now"
          icon={Flame}
          movies={trending}
          viewAllLink="/movies?sort=popularity"
          loading={loading}
        />

        {/* Bright Promotional & Mobile Share Banner */}
        <section className="rounded-3xl cinema-gradient border border-rose-200 p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-lg shadow-rose-500/10">
          <div className="space-y-2 max-w-xl">
            <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-[#E11D48] text-xs font-extrabold uppercase tracking-wider">
              Instant Discounts &amp; Mobile Access
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900">
              Save 20% with Code <span className="text-gradient-brand">WELCOME20</span>
            </h2>
            <p className="text-sm text-slate-600">
              Use <strong className="text-slate-900">WELCOME20</strong> or{' '}
              <strong className="text-slate-900">IMOVIES100</strong> at checkout, pay instantly via
              My QR UPI, or share IMovies directly with friends on their phones!
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShareModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-bold text-sm shadow-sm transition"
            >
              <Share2 className="h-4 w-4 text-indigo-600" /> Send Mobile Link
            </button>
            <Link
              to="/movies"
              className="px-6 py-3.5 rounded-xl btn-primary-glow text-white font-bold text-sm whitespace-nowrap"
            >
              Explore Showtimes
            </Link>
          </div>
        </section>

        {/* Top Rated */}
        <MovieShelf
          title="Top Rated Blockbusters"
          icon={Award}
          movies={topRated}
          viewAllLink="/movies?sort=rating"
          loading={loading}
        />

        {/* Recommended */}
        <MovieShelf
          title="Recommended For You"
          icon={Sparkles}
          movies={recommended}
          viewAllLink="/movies"
          loading={loading}
        />

        {/* Coming Soon */}
        <MovieShelf
          title="Coming Soon"
          movies={comingSoon}
          viewAllLink="/movies?status=coming_soon"
          loading={loading}
        />

        {/* Popular Theatres in City */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-rose-50 border border-rose-200 text-[#E11D48] flex items-center justify-center">
                <Building2 className="h-5 w-5" />
              </span>
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-900">
                {selectedCity === 'All'
                  ? `Popular Theatres Across India (${theatres.length})`
                  : `Popular Theatres in ${selectedCity}`}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setCityModalOpen(true)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-rose-300"
              >
                Change City
              </button>
              <Link
                to="/theatres"
                className="inline-flex items-center gap-1 text-sm font-bold text-[#E11D48] hover:text-rose-700 transition"
              >
                All Theatres <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {theatres.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-500">
                No theatres listed in {selectedCity} yet. Try selecting Hyderabad, Bengaluru,
                Mumbai, or Chennai.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {theatres.map((theatre) => (
                <Link
                  key={theatre._id}
                  to={`/theatres?city=${encodeURIComponent(theatre.city)}`}
                  className="cinema-card rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-lg text-slate-900">
                        {theatre.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                        <MapPin className="h-3.5 w-3.5 text-[#E11D48] shrink-0" />
                        {theatre.address}, {theatre.city}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {theatre.rating?.toFixed(1) || '4.5'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(theatre.facilities || []).slice(0, 4).map((f) => (
                      <span
                        key={f}
                        className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700"
                      >
                        {f}
                      </span>
                    ))}
                  </div>

                  <p className="text-xs font-medium text-slate-500">
                    {theatre.screens?.length || 1} Screens • Tap to explore shows
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Home;
