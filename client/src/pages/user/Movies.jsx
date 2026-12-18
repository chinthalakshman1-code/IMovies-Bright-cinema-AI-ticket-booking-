import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, MapPin } from 'lucide-react';
import api from '../../services/api';
import { useCity } from '../../context/CityContext';
import MovieCard from '../../components/movies/MovieCard';
import { SectionSkeleton } from '../../components/common/Skeletons';

const Movies = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedCity, setCityModalOpen } = useCity();
  const [movies, setMovies] = useState([]);
  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [onlyInCity, setOnlyInCity] = useState(false);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [genre, setGenre] = useState(searchParams.get('genre') || 'All');
  const [language, setLanguage] = useState(searchParams.get('language') || 'All');
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [year, setYear] = useState(searchParams.get('year') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'popularity');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  useEffect(() => {
    api
      .get('/movies/meta/filters')
      .then(({ data }) => setMeta({ genres: data.genres || [], languages: data.languages || [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null && q !== search) setSearch(q);
    const g = searchParams.get('genre');
    if (g !== null && g !== genre) setGenre(g);
    const st = searchParams.get('status');
    if (st && st !== status) setStatus(st);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const fetchMovies = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (genre !== 'All') params.set('genre', genre);
        if (language !== 'All') params.set('language', language);
        if (status !== 'all') params.set('status', status);
        if (minRating) params.set('minRating', minRating);
        if (year) params.set('year', year);
        if (onlyInCity && selectedCity !== 'All') params.set('city', selectedCity);
        params.set('sort', sort);
        params.set('page', String(page));
        params.set('limit', '10');

        const { data } = await api.get(`/movies?${params.toString()}`);
        if (!active) return;
        setMovies(data.movies || []);
        setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
      } finally {
        if (active) setLoading(false);
      }
    };

    const timer = setTimeout(fetchMovies, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, genre, language, status, minRating, year, sort, page, onlyInCity, selectedCity]);

  const resetFilters = () => {
    setSearch('');
    setGenre('All');
    setLanguage('All');
    setStatus('all');
    setMinRating('');
    setYear('');
    setSort('popularity');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-slate-900">Explore Movies</h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse {pagination.total} movies across genres, languages, and formats.
          </p>
        </div>
        <button
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#E11D48] px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs self-start"
        >
          <X className="h-3.5 w-3.5" />
          Reset Filters
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title or director..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#E11D48]"
            />
          </div>

          <select
            value={genre}
            onChange={(e) => {
              setGenre(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E11D48]"
          >
            <option value="All">All Genres</option>
            {meta.genres.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E11D48]"
          >
            <option value="All">All Languages</option>
            {meta.languages.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E11D48]"
          >
            <option value="all">All Status</option>
            <option value="now_showing">Now Showing</option>
            <option value="coming_soon">Coming Soon</option>
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E11D48]"
          >
            <option value="popularity">Sort: Popularity</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="alphabetical">Sort: A – Z</option>
            <option value="latest">Sort: Release Date</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#E11D48]" />
            Quick Filters:
          </span>
          <select
            value={minRating}
            onChange={(e) => {
              setMinRating(e.target.value);
              setPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900"
          >
            <option value="">Any Rating</option>
            <option value="8">8.0+ Stars</option>
            <option value="8.5">8.5+ Stars</option>
            <option value="9">9.0+ Stars</option>
          </select>

          <input
            type="number"
            min="1990"
            max="2030"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            placeholder="Release Year (e.g. 2026)"
            className="w-44 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400"
          />

          <button
            type="button"
            onClick={() => {
              setOnlyInCity((v) => !v);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition ${
              onlyInCity
                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-rose-300'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            {onlyInCity ? `Showing in ${selectedCity}` : `Filter by ${selectedCity}`}
          </button>

          <button
            type="button"
            onClick={() => setCityModalOpen(true)}
            className="text-xs font-bold text-[#E11D48] hover:underline"
          >
            Change City
          </button>
        </div>
      </div>

      {/* Movie Grid */}
      {loading ? (
        <SectionSkeleton count={10} />
      ) : movies.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <p className="text-lg font-display font-bold text-slate-900">
            No movies matched your filters
          </p>
          <p className="text-sm text-slate-500">
            Try clearing some filters or searching a different title.
          </p>
          <button
            onClick={resetFilters}
            className="mt-2 px-5 py-2.5 rounded-xl btn-primary-glow text-white text-sm font-bold"
          >
            Show All Movies
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
            {movies.map((movie) => (
              <MovieCard key={movie._id} movie={movie} />
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-800 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600 px-3">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-800 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Movies;
