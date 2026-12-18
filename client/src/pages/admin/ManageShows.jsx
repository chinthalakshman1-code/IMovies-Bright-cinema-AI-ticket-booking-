import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatDate, formatTime12h } from '../../utils/formatters';

const ManageShows = () => {
  const [shows, setShows] = useState([]);
  const [movies, setMovies] = useState([]);
  const [theatres, setTheatres] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    movieId: '',
    theatreId: '',
    screenId: '',
    showDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    startTime: '18:00',
    language: 'English',
    format: '2D',
    platinumPrice: 380,
    goldPrice: 270,
    silverPrice: 190,
  });

  const loadAll = async () => {
    try {
      const [sRes, mRes, tRes] = await Promise.all([
        api.get('/shows?includePast=true'),
        api.get('/movies?status=now_showing&limit=50'),
        api.get('/theatres'),
      ]);
      setShows(sRes.data.shows || []);
      setMovies(mRes.data.movies || []);
      setTheatres(tRes.data.theatres || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectedTheatreObj = theatres.find((t) => t._id === form.theatreId);
  const availableScreens = selectedTheatreObj?.screens || [];

  const handleOpenAdd = () => {
    const firstTheatre = theatres[0];
    const firstScreen = firstTheatre?.screens?.[0];
    const firstMovie = movies[0];
    setForm({
      movieId: firstMovie?._id || '',
      theatreId: firstTheatre?._id || '',
      screenId: firstScreen?._id || '',
      showDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      startTime: '18:00',
      language: firstMovie?.language?.[0] || 'English',
      format: firstScreen?.supportedFormats?.[0] || '2D',
      platinumPrice: firstScreen?.seatCategories?.Platinum?.price || 350,
      goldPrice: firstScreen?.seatCategories?.Gold?.price || 250,
      silverPrice: firstScreen?.seatCategories?.Silver?.price || 180,
    });
    setModalOpen(true);
  };

  const handleCreateShow = async (e) => {
    e.preventDefault();
    try {
      await api.post('/shows', {
        movieId: form.movieId,
        theatreId: form.theatreId,
        screenId: form.screenId,
        showDate: form.showDate,
        startTime: form.startTime,
        language: form.language,
        format: form.format,
        seatPricing: {
          Platinum: Number(form.platinumPrice),
          Gold: Number(form.goldPrice),
          Silver: Number(form.silverPrice),
        },
      });
      toast.success('Show scheduled successfully');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create show'));
    }
  };

  const handleDeleteShow = async (id) => {
    try {
      const { data } = await api.delete(`/shows/${id}`);
      toast.success(data.message);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">Manage Shows</h2>
          <p className="text-xs text-slate-500">
            Assign movies to theatre screens and prevent overlapping schedules automatically.
          </p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-primary-glow text-white text-xs font-bold self-start"
        >
          <Plus className="h-4 w-4" /> Schedule Show
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Movie</th>
                <th className="py-3 px-4">Theatre &amp; Screen</th>
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Format</th>
                <th className="py-3 px-4">Seats</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shows.slice(0, 60).map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-bold text-slate-900">{s.movie?.title}</td>
                  <td className="py-3 px-4 text-slate-600">
                    {s.theatre?.name} ({s.screen?.name}) • {s.theatre?.city}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {formatDate(s.showDate)} • {formatTime12h(s.startTime)}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {s.format} ({s.language})
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {s.availableSeats}/{s.totalSeats}
                  </td>
                  <td className="py-3 px-4 uppercase font-bold text-emerald-600">{s.status}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => handleDeleteShow(s._id)}
                      className="p-2 rounded-lg bg-rose-50 text-rose-600"
                      title="Delete or cancel show"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">Schedule New Show</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateShow} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">Movie</label>
                <select
                  required
                  value={form.movieId}
                  onChange={(e) => setForm({ ...form, movieId: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
                >
                  {movies.map((m) => (
                    <option key={m._id} value={m._id}>{m.title}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Theatre</label>
                  <select
                    required
                    value={form.theatreId}
                    onChange={(e) => {
                      const t = theatres.find((x) => x._id === e.target.value);
                      setForm({
                        ...form,
                        theatreId: e.target.value,
                        screenId: t?.screens?.[0]?._id || '',
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
                  >
                    {theatres.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name} ({t.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Screen</label>
                  <select
                    required
                    value={form.screenId}
                    onChange={(e) => setForm({ ...form, screenId: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
                  >
                    {availableScreens.map((sc) => (
                      <option key={sc._id} value={sc._id}>{sc.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Show Date</label>
                  <input
                    type="date"
                    required
                    value={form.showDate}
                    onChange={(e) => setForm({ ...form, showDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Start Time (24h)</label>
                  <input
                    type="time"
                    required
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Language</label>
                  <input
                    required
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Format</label>
                  <select
                    value={form.format}
                    onChange={(e) => setForm({ ...form, format: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  >
                    {['2D', '3D', 'IMAX', '4DX'].map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Platinum ₹</label>
                  <input
                    type="number"
                    value={form.platinumPrice}
                    onChange={(e) => setForm({ ...form, platinumPrice: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Gold ₹</label>
                  <input
                    type="number"
                    value={form.goldPrice}
                    onChange={(e) => setForm({ ...form, goldPrice: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Silver ₹</label>
                  <input
                    type="number"
                    value={form.silverPrice}
                    onChange={(e) => setForm({ ...form, silverPrice: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-primary-glow text-white font-bold"
                >
                  Create Show
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageShows;
