import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Search, CheckCircle2, Globe } from 'lucide-react';
import { useCity } from '../../context/CityContext';

const Cities = () => {
  const { cities, selectedCity, selectCity } = useCity();
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All States');
  const navigate = useNavigate();

  const statesList = useMemo(() => {
    const unique = [...new Set(cities.map((c) => c.state).filter(Boolean))].sort();
    return ['All States', ...unique];
  }, [cities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cities.filter((c) => {
      const matchState = stateFilter === 'All States' || (c.state || '') === stateFilter;
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.state || '').toLowerCase().includes(q);
      return matchState && matchSearch;
    });
  }, [cities, search, stateFilter]);

  const handleChoose = async (cityName) => {
    await selectCity(cityName);
    navigate('/theatres');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-display font-extrabold text-slate-900">
            All India Locations ({cities.length} Cities)
          </h1>
          <p className="text-sm text-slate-600">
            Every state and union territory in India with IMovies partner theatres &amp; live shows.
          </p>
        </div>

        <button
          onClick={() => handleChoose('All')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition ${
            selectedCity === 'All'
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
          }`}
        >
          <Globe className="h-4 w-4" /> View All India Theatres
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search any city or state across India..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#E11D48] shadow-2xs"
          />
        </div>

        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800"
        >
          {statesList.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((city) => {
          const isCurrent = selectedCity.toLowerCase() === city.name.toLowerCase();
          return (
            <button
              key={city._id || city.name}
              onClick={() => handleChoose(city.name)}
              className={`p-5 rounded-2xl border text-left transition flex items-start justify-between shadow-2xs ${
                isCurrent
                  ? 'bg-rose-50 border-[#E11D48]'
                  : 'bg-white border-slate-200 hover:border-rose-300'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#E11D48]" />
                  <h3 className="font-display font-bold text-lg text-slate-900">{city.name}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">{city.state || 'India'}</p>
              </div>
              {isCurrent && <CheckCircle2 className="h-5 w-5 text-[#E11D48]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Cities;
