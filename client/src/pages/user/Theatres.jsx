import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, Phone, Tv, Search } from 'lucide-react';
import api from '../../services/api';
import { useCity } from '../../context/CityContext';
import { PageLoader } from '../../components/common/Skeletons';
import { formatTime12h } from '../../utils/formatters';

const Theatres = () => {
  const { selectedCity, setCityModalOpen } = useCity();
  const [theatres, setTheatres] = useState([]);
  const [showsByTheatre, setShowsByTheatre] = useState({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [tRes, sRes] = await Promise.all([
          api.get(`/theatres?city=${encodeURIComponent(selectedCity)}&search=${encodeURIComponent(search)}`),
          api.get(`/shows?city=${encodeURIComponent(selectedCity)}`),
        ]);
        if (!active) return;
        setTheatres(tRes.data.theatres || []);

        const grouped = {};
        for (const show of sRes.data.shows || []) {
          const tid = show.theatre?._id;
          if (!tid) continue;
          if (!grouped[tid]) grouped[tid] = [];
          grouped[tid].push(show);
        }
        setShowsByTheatre(grouped);
      } finally {
        if (active) setLoading(false);
      }
    };
    const t = setTimeout(load, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [selectedCity, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-slate-900">
            {selectedCity === 'All'
              ? `All Theatres Across India (${theatres.length})`
              : `Theatres in ${selectedCity} (${theatres.length})`}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Explore screens, amenities, ticket price ranges, and upcoming showtimes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search theatre..."
              className="bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#E11D48]"
            />
          </div>
          <button
            onClick={() => setCityModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-800 hover:border-rose-300"
          >
            Switch City
          </button>
        </div>
      </div>

      {loading ? (
        <PageLoader label="Loading theatres..." />
      ) : theatres.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 shadow-sm">
          <p className="text-lg font-display font-bold text-slate-900">
            No theatres found in {selectedCity}
          </p>
          <button
            onClick={() => setCityModalOpen(true)}
            className="px-5 py-2.5 rounded-xl btn-primary-glow text-white text-sm font-bold"
          >
            Choose Another City
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {theatres.map((theatre) => {
            const tShows = showsByTheatre[theatre._id] || [];
            const prices = (theatre.screens || [])
              .flatMap((sc) => [
                sc.seatCategories?.Silver?.price,
                sc.seatCategories?.Platinum?.price,
              ])
              .filter(Boolean);
            const minPrice = prices.length ? Math.min(...prices) : 150;
            const maxPrice = prices.length ? Math.max(...prices) : 450;

            return (
              <div
                key={theatre._id}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                      <h2 className="text-xl font-display font-bold text-slate-900">
                        {theatre.name}
                      </h2>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {theatre.rating?.toFixed(1) || '4.5'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-[#E11D48]" />
                      {theatre.address}, {theatre.city}
                    </p>
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-4">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {theatre.contactNumber}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Tv className="h-3.5 w-3.5" /> {theatre.screens?.length || 0} Screens
                      </span>
                      <span>
                        Price Range:{' '}
                        <strong className="text-slate-900">
                          ₹{minPrice} – ₹{maxPrice}
                        </strong>
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(theatre.facilities || []).map((f) => (
                      <span
                        key={f}
                        className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Upcoming Shows
                  </p>
                  {tShows.length === 0 ? (
                    <p className="text-xs text-slate-500">No upcoming shows scheduled today.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2.5">
                      {tShows.slice(0, 8).map((show) => (
                        <Link
                          key={show._id}
                          to={`/shows/${show._id}/seats`}
                          className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#E11D48] hover:bg-rose-50 transition"
                        >
                          <p className="text-xs font-bold text-slate-900 line-clamp-1 max-w-[140px]">
                            {show.movie?.title}
                          </p>
                          <p className="text-xs font-extrabold text-emerald-700 mt-0.5">
                            {formatTime12h(show.startTime)} • {show.format}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Theatres;
