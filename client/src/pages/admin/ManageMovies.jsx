import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, X, Search } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate } from '../../utils/formatters';

const EMPTY_FORM = {
  title: '',
  description: '',
  poster: '',
  backdrop: '',
  trailerUrl: '',
  genre: 'Action, Thriller',
  language: 'English, Hindi',
  duration: 140,
  releaseDate: '2026-12-20',
  certification: 'UA',
  director: '',
  cast: [{ name: '', role: '', image: '' }],
  crew: [{ name: '', role: 'Producer', department: 'Production', image: '' }],
  rating: 8.5,
  formats: '2D, IMAX',
  status: 'now_showing',
  isFeatured: false,
  isTrending: false,
  isRecommended: false,
};

const ManageMovies = () => {
  const [movies, setMovies] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadMovies = async () => {
    try {
      const { data } = await api.get(`/movies?limit=50&status=all&search=${encodeURIComponent(search)}`);
      setMovies(data.movies || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    const t = setTimeout(loadMovies, 200);
    return () => clearTimeout(t);
  }, [search]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (movie) => {
    setEditingId(movie._id);
    setForm({
      title: movie.title,
      description: movie.description,
      poster: movie.poster,
      backdrop: movie.backdrop,
      trailerUrl: movie.trailerUrl || '',
      genre: (movie.genre || []).join(', '),
      language: (movie.language || []).join(', '),
      duration: movie.duration,
      releaseDate: movie.releaseDate ? movie.releaseDate.slice(0, 10) : '2026-12-20',
      certification: movie.certification || 'UA',
      director: movie.director,
      cast: (movie.cast || []).length
        ? movie.cast.map((c) => ({ name: c.name || '', role: c.role || '', image: c.image || '' }))
        : [{ name: '', role: '', image: '' }],
      crew: (movie.crew || []).length
        ? movie.crew.map((c) => ({
            name: c.name || '',
            role: c.role || '',
            department: c.department || 'Production',
            image: c.image || '',
          }))
        : [{ name: '', role: 'Producer', department: 'Production', image: '' }],
      rating: movie.rating || 0,
      formats: (movie.formats || ['2D']).join(', '),
      status: movie.status || 'now_showing',
      isFeatured: Boolean(movie.isFeatured),
      isTrending: Boolean(movie.isTrending),
      isRecommended: Boolean(movie.isRecommended),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    fd.append('folder', `imovies/${field}s`);

    setUploadingField(field);
    try {
      const { data } = await api.post('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({
        ...prev,
        [field]: data.url,
        [`${field}PublicId`]: data.publicId,
      }));
      toast.success(`${field} uploaded`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Image upload failed'));
    } finally {
      setUploadingField('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        duration: Number(form.duration),
        rating: Number(form.rating),
        genre: form.genre.split(',').map((s) => s.trim()).filter(Boolean),
        language: form.language.split(',').map((s) => s.trim()).filter(Boolean),
        formats: form.formats.split(',').map((s) => s.trim()).filter(Boolean),
        cast: (form.cast || [])
          .filter((c) => c.name.trim())
          .map((c) => ({ name: c.name.trim(), role: c.role.trim() || 'Actor', image: c.image.trim() })),
        crew: (form.crew || [])
          .filter((c) => c.name.trim())
          .map((c) => ({
            name: c.name.trim(),
            role: c.role.trim() || 'Crew',
            department: c.department.trim() || 'Production',
            image: c.image.trim(),
          })),
      };

      if (editingId) {
        await api.put(`/movies/${editingId}`, payload);
        toast.success('Movie updated');
      } else {
        await api.post('/movies', payload);
        toast.success('Movie created');
      }
      setModalOpen(false);
      await loadMovies();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/movies/${deleteTarget._id}`);
      toast.success('Movie deleted');
      setDeleteTarget(null);
      await loadMovies();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">Manage Movies</h2>
          <p className="text-xs text-slate-500">Add, edit, upload posters, and toggle movie visibility.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search movies..."
              className="bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900"
            />
          </div>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-primary-glow text-white text-xs font-bold"
          >
            <Plus className="h-4 w-4" /> Add Movie
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-3.5 px-4">Movie</th>
                <th className="py-3.5 px-4">Genres</th>
                <th className="py-3.5 px-4">Languages</th>
                <th className="py-3.5 px-4">Release</th>
                <th className="py-3.5 px-4">Rating</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movies.map((m) => (
                <tr key={m._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 flex items-center gap-3">
                    <img src={m.poster} alt={m.title} className="w-10 h-14 object-cover rounded-lg border border-slate-200" />
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{m.title}</p>
                      <p className="text-slate-500">{m.director} • {m.duration}m</p>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{(m.genre || []).join(', ')}</td>
                  <td className="py-3 px-4 text-slate-500">{(m.language || []).join(', ')}</td>
                  <td className="py-3 px-4 text-slate-500">{formatDate(m.releaseDate)}</td>
                  <td className="py-3 px-4 font-bold text-amber-600">{m.rating || '—'}</td>
                  <td className="py-3 px-4 uppercase font-bold text-emerald-600">{m.status}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      onClick={() => openEdit(m)}
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                      title="Edit Movie"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(m)}
                      className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                      title="Delete Movie"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 my-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-display font-bold text-slate-900">
                {editingId ? 'Edit Movie' : 'Add New Movie'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Movie Title *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Director *</label>
                  <input
                    required
                    value={form.director}
                    onChange={(e) => setForm({ ...form, director: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Poster URL (or Upload)</label>
                  <div className="flex gap-2">
                    <input
                      required
                      value={form.poster}
                      onChange={(e) => setForm({ ...form, poster: e.target.value })}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                    />
                    <label className="px-3 py-2 rounded-xl bg-slate-900 text-white cursor-pointer inline-flex items-center gap-1">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === 'poster' ? '...' : 'Up'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleImageUpload(e, 'poster')}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-bold mb-1">Backdrop URL (or Upload)</label>
                  <div className="flex gap-2">
                    <input
                      required
                      value={form.backdrop}
                      onChange={(e) => setForm({ ...form, backdrop: e.target.value })}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                    />
                    <label className="px-3 py-2 rounded-xl bg-slate-900 text-white cursor-pointer inline-flex items-center gap-1">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === 'backdrop' ? '...' : 'Up'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleImageUpload(e, 'backdrop')}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    required
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Release Date</label>
                  <input
                    type="date"
                    required
                    value={form.releaseDate}
                    onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Certification</label>
                  <select
                    value={form.certification}
                    onChange={(e) => setForm({ ...form, certification: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  >
                    {['U', 'UA', 'U/A 7+', 'U/A 13+', 'U/A 16+', 'A', 'S'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Rating (0-10)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Genres (comma separated)</label>
                  <input
                    required
                    value={form.genre}
                    onChange={(e) => setForm({ ...form, genre: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Languages (comma separated)</label>
                  <input
                    required
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  >
                    <option value="now_showing">Now Showing</option>
                    <option value="coming_soon">Coming Soon</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">
                  Trailer URL (YouTube watch/share/embed, Vimeo, or MP4)
                </label>
                <input
                  value={form.trailerUrl}
                  onChange={(e) => setForm({ ...form, trailerUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                />
              </div>

              {/* Cast Builder */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Cast Members</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        cast: [...(prev.cast || []), { name: '', role: '', image: '' }],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Cast
                  </button>
                </div>
                {(form.cast || []).map((member, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-7 gap-2 items-center">
                    <input
                      placeholder="Actor Name"
                      value={member.name}
                      onChange={(e) => {
                        const next = [...form.cast];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setForm({ ...form, cast: next });
                      }}
                      className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
                    />
                    <input
                      placeholder="Character / Role"
                      value={member.role}
                      onChange={(e) => {
                        const next = [...form.cast];
                        next[idx] = { ...next[idx], role: e.target.value };
                        setForm({ ...form, cast: next });
                      }}
                      className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
                    />
                    <input
                      placeholder="Photo URL (optional)"
                      value={member.image}
                      onChange={(e) => {
                        const next = [...form.cast];
                        next[idx] = { ...next[idx], image: e.target.value };
                        setForm({ ...form, cast: next });
                      }}
                      className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          cast: prev.cast.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600 justify-self-end"
                      title="Remove Cast Member"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Crew Builder */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Crew Details</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        crew: [
                          ...(prev.crew || []),
                          { name: '', role: 'Music Composer', department: 'Music', image: '' },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                  >
                    <Plus className="h-3 w-3" /> Add Crew
                  </button>
                </div>
                {(form.crew || []).map((member, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-7 gap-2 items-center">
                    <input
                      placeholder="Crew Name"
                      value={member.name}
                      onChange={(e) => {
                        const next = [...form.crew];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setForm({ ...form, crew: next });
                      }}
                      className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
                    />
                    <input
                      placeholder="Role (e.g. Producer)"
                      value={member.role}
                      onChange={(e) => {
                        const next = [...form.crew];
                        next[idx] = { ...next[idx], role: e.target.value };
                        setForm({ ...form, crew: next });
                      }}
                      className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
                    />
                    <input
                      placeholder="Department (e.g. Music)"
                      value={member.department}
                      onChange={(e) => {
                        const next = [...form.crew];
                        next[idx] = { ...next[idx], department: e.target.value };
                        setForm({ ...form, crew: next });
                      }}
                      className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          crew: prev.crew.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600 justify-self-end"
                      title="Remove Crew Member"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-slate-800 font-medium">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="accent-[#E11D48]"
                  />
                  Featured Hero
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isTrending}
                    onChange={(e) => setForm({ ...form, isTrending: e.target.checked })}
                    className="accent-[#E11D48]"
                  />
                  Trending
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isRecommended}
                    onChange={(e) => setForm({ ...form, isRecommended: e.target.checked })}
                    className="accent-[#E11D48]"
                  />
                  Recommended
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl btn-primary-glow text-white font-bold"
                >
                  {saving ? 'Saving...' : editingId ? 'Update Movie' : 'Create Movie'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Movie?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmText="Delete"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ManageMovies;
