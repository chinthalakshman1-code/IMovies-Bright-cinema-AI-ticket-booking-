import { useState, useMemo } from 'react';
import { MapPin, Search, X, Check, Globe } from 'lucide-react';
import { useCity } from '../../context/CityContext';

const CityModal = () => {
  const { cities, selectedCity, selectCity, cityModalOpen, setCityModalOpen } = useCity();
  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState('All States');

  const statesList = useMemo(() => {
    const unique = [...new Set(cities.map((c) => c.state).filter(Boolean))].sort();
    return ['All States', ...unique];
  }, [cities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cities.filter((c) => {
      const matchesState =
        selectedState === 'All States' || (c.state || '') === selectedState;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.state || '').toLowerCase().includes(q);
      return matchesState && matchesQuery;
    });
  }, [cities, search, selectedState]);

  if (!cityModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5 text-[#E11D48]" />
            <div>
              <h2 className="text-xl font-display font-bold text-slate-900">
                Select Location Across India
              </h2>
              <p className="text-xs text-slate-500">
                {cities.length} cities &amp; all states/UTs supported with partner theatres
              </p>
            </div>
          </div>
          <button
            onClick={() => setCityModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close city selector"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any Indian city or state..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#E11D48]"
            />
          </div>

          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#E11D48]"
          >
            {statesList.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* All India quick option */}
        <button
          onClick={() => selectCity('All')}
          className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-xs font-bold transition ${
            selectedCity === 'All'
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Globe className="h-4 w-4" />
            All India (Show Theatres &amp; Shows Across Every State)
          </span>
          {selectedCity === 'All' && <Check className="h-4 w-4" />}
        </button>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
          {filtered.map((city) => {
            const active = selectedCity.toLowerCase() === city.name.toLowerCase();
            return (
              <button
                key={city._id || city.name}
                onClick={() => selectCity(city.name)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'bg-rose-50 border-[#E11D48] text-slate-900'
                    : 'bg-slate-50 border-slate-200 hover:border-rose-300 text-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{city.name}</p>
                  {city.state && <p className="text-[11px] text-slate-500 truncate">{city.state}</p>}
                </div>
                {active && <Check className="h-4 w-4 text-[#E11D48] shrink-0" />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="col-span-full text-center text-sm text-slate-500 py-6">
              No matching cities found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default CityModal;
