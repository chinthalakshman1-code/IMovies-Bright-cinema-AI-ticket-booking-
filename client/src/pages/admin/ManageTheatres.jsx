import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, MapPin, Tv, X } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const ManageTheatres = () => {
  const [theatres, setTheatres] = useState([]);
  const [cities, setCities] = useState([]);
  const [newCityName, setNewCityName] = useState('');
  const [newCityState, setNewCityState] = useState('');

  const [tModalOpen, setTModalOpen] = useState(false);
  const [editingTheatre, setEditingTheatre] = useState(null);
  const [tForm, setTForm] = useState({
    name: '',
    address: '',
    city: 'Hyderabad',
    contactNumber: '',
    facilities: 'Dolby Atmos, Parking, Food Court',
    rating: 4.6,
    isActive: true,
  });

  const [sModalTheatre, setSModalTheatre] = useState(null);
  const [editingScreen, setEditingScreen] = useState(null);
  const [sForm, setSForm] = useState({
    name: 'Screen 1',
    rows: 6,
    cols: 10,
    platinumRows: 1,
    goldRows: 2,
    aisleAfterCols: '5',
    blockedSeats: '',
    platinumPrice: 350,
    goldPrice: 250,
    silverPrice: 180,
    supportedFormats: '2D, IMAX',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    try {
      const [tRes, cRes] = await Promise.all([
        api.get('/theatres?includeInactive=true'),
        api.get('/theatres/cities?includeInactive=true'),
      ]);
      setTheatres(tRes.data.theatres || []);
      setCities(cRes.data.cities || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddCity = async (e) => {
    e.preventDefault();
    if (!newCityName.trim()) return;
    try {
      await api.post('/theatres/cities', { name: newCityName.trim(), state: newCityState.trim() });
      toast.success('City added');
      setNewCityName('');
      setNewCityState('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openTheatreModal = (theatre = null) => {
    setEditingTheatre(theatre);
    if (theatre) {
      setTForm({
        name: theatre.name,
        address: theatre.address,
        city: theatre.city,
        contactNumber: theatre.contactNumber,
        facilities: (theatre.facilities || []).join(', '),
        rating: theatre.rating || 4.5,
        isActive: theatre.isActive,
      });
    } else {
      setTForm({
        name: '',
        address: '',
        city: cities[0]?.name || 'Hyderabad',
        contactNumber: '',
        facilities: 'Dolby Atmos, Parking, Food Court',
        rating: 4.6,
        isActive: true,
      });
    }
    setTModalOpen(true);
  };

  const saveTheatre = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...tForm,
        rating: Number(tForm.rating),
        facilities: tForm.facilities.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (editingTheatre) {
        await api.put(`/theatres/${editingTheatre._id}`, payload);
        toast.success('Theatre updated');
      } else {
        await api.post('/theatres', payload);
        toast.success('Theatre created');
      }
      setTModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openScreenModal = (theatre, screen = null) => {
    setSModalTheatre(theatre);
    setEditingScreen(screen);
    if (screen) {
      setSForm({
        name: screen.name,
        rows: screen.seatLayout?.rows || 6,
        cols: screen.seatLayout?.cols || 10,
        platinumRows: screen.seatCategories?.Platinum?.rows?.length || 1,
        goldRows: screen.seatCategories?.Gold?.rows?.length || 2,
        aisleAfterCols: (screen.seatLayout?.aisleAfterCols || [5]).join(','),
        blockedSeats: '',
        platinumPrice: screen.seatCategories?.Platinum?.price || 350,
        goldPrice: screen.seatCategories?.Gold?.price || 250,
        silverPrice: screen.seatCategories?.Silver?.price || 180,
        supportedFormats: (screen.supportedFormats || ['2D']).join(', '),
      });
    } else {
      setSForm({
        name: `Screen ${(theatre.screens?.length || 0) + 1}`,
        rows: 6,
        cols: 10,
        platinumRows: 1,
        goldRows: 2,
        aisleAfterCols: '5',
        blockedSeats: '',
        platinumPrice: 350,
        goldPrice: 250,
        silverPrice: 180,
        supportedFormats: '2D, 3D',
      });
    }
  };

  const saveScreen = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: sForm.name,
        rows: Number(sForm.rows),
        cols: Number(sForm.cols),
        platinumRows: Number(sForm.platinumRows),
        goldRows: Number(sForm.goldRows),
        aisleAfterCols: sForm.aisleAfterCols
          .split(',')
          .map((n) => parseInt(n.trim(), 10))
          .filter((n) => !Number.isNaN(n)),
        blockedSeats: sForm.blockedSeats
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
        prices: {
          Platinum: Number(sForm.platinumPrice),
          Gold: Number(sForm.goldPrice),
          Silver: Number(sForm.silverPrice),
        },
        supportedFormats: sForm.supportedFormats.split(',').map((s) => s.trim()).filter(Boolean),
      };

      if (editingScreen) {
        await api.put(`/theatres/screens/${editingScreen._id}`, payload);
        toast.success('Screen & seat layout updated');
      } else {
        await api.post(`/theatres/${sModalTheatre._id}/screens`, payload);
        toast.success('Screen & seat layout created');
      }
      setSModalTheatre(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'theatre') {
        await api.delete(`/theatres/${deleteTarget.item._id}`);
      } else if (deleteTarget.type === 'screen') {
        await api.delete(`/theatres/screens/${deleteTarget.item._id}`);
      } else if (deleteTarget.type === 'city') {
        await api.delete(`/theatres/cities/${deleteTarget.item._id}`);
      }
      toast.success('Deleted successfully');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">
            Theatres, Screens &amp; Cities
          </h2>
          <p className="text-xs text-slate-500">
            Manage cities, partner theatres, screens, and configurable seat layouts.
          </p>
        </div>
        <button
          onClick={() => openTheatreModal()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-primary-glow text-white text-xs font-bold self-start"
        >
          <Plus className="h-4 w-4" /> Add Theatre
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
        <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#E11D48]" /> Active Cities ({cities.length})
        </h3>
        <form onSubmit={handleAddCity} className="flex flex-wrap gap-2">
          <input
            value={newCityName}
            onChange={(e) => setNewCityName(e.target.value)}
            placeholder="City name (e.g. Kochi)"
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
          />
          <input
            value={newCityState}
            onChange={(e) => setNewCityState(e.target.value)}
            placeholder="State (e.g. Kerala)"
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white"
          >
            Add City
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {cities.map((c) => (
            <span
              key={c._id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
            >
              {c.name}
              <button
                onClick={() => setDeleteTarget({ type: 'city', item: c })}
                className="text-slate-400 hover:text-rose-600"
                title="Remove city"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {theatres.map((t) => (
          <div
            key={t._id}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  {t.name}{' '}
                  {!t.isActive && (
                    <span className="text-xs text-rose-600 ml-2">(Inactive)</span>
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {t.address}, {t.city} • {t.contactNumber}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openScreenModal(t)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Screen
                </button>
                <button
                  onClick={() => openTheatreModal(t)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setDeleteTarget({ type: 'theatre', item: t })}
                  className="p-2 rounded-xl bg-rose-50 text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(t.screens || []).map((sc) => (
                <div
                  key={sc._id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Tv className="h-3.5 w-3.5 text-[#E11D48]" />
                      {sc.name}
                    </p>
                    <p className="text-slate-600">
                      {sc.totalSeats} seats • {(sc.supportedFormats || []).join(', ')}
                    </p>
                    <p className="text-slate-500">
                      Platinum ₹{sc.seatCategories?.Platinum?.price} | Gold ₹
                      {sc.seatCategories?.Gold?.price} | Silver ₹{sc.seatCategories?.Silver?.price}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => openScreenModal(t, sc)}
                      className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-800"
                      title="Configure Screen Seats"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ type: 'screen', item: sc })}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {tModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">
                {editingTheatre ? 'Edit Theatre' : 'Add Theatre'}
              </h3>
              <button onClick={() => setTModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={saveTheatre} className="space-y-3 text-xs">
              <input
                required
                placeholder="Theatre Name"
                value={tForm.name}
                onChange={(e) => setTForm({ ...tForm, name: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
              />
              <input
                required
                placeholder="Address"
                value={tForm.address}
                onChange={(e) => setTForm({ ...tForm, address: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={tForm.city}
                  onChange={(e) => setTForm({ ...tForm, city: e.target.value })}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
                >
                  {cities.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Contact Number"
                  value={tForm.contactNumber}
                  onChange={(e) => setTForm({ ...tForm, contactNumber: e.target.value })}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
                />
              </div>
              <input
                placeholder="Facilities (comma separated)"
                value={tForm.facilities}
                onChange={(e) => setTForm({ ...tForm, facilities: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
              />
              <label className="inline-flex items-center gap-2 text-slate-800 font-medium">
                <input
                  type="checkbox"
                  checked={tForm.isActive}
                  onChange={(e) => setTForm({ ...tForm, isActive: e.target.checked })}
                  className="accent-[#E11D48]"
                />
                Active Theatre
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-primary-glow text-white font-bold"
                >
                  Save Theatre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {sModalTheatre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">
                {editingScreen ? `Edit ${editingScreen.name}` : `Add Screen — ${sModalTheatre.name}`}
              </h3>
              <button onClick={() => setSModalTheatre(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={saveScreen} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Screen Name</label>
                  <input
                    required
                    value={sForm.name}
                    onChange={(e) => setSForm({ ...sForm, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Formats</label>
                  <input
                    value={sForm.supportedFormats}
                    onChange={(e) => setSForm({ ...sForm, supportedFormats: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Rows</label>
                  <input
                    type="number"
                    min="2"
                    max="20"
                    value={sForm.rows}
                    onChange={(e) => setSForm({ ...sForm, rows: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Cols</label>
                  <input
                    type="number"
                    min="4"
                    max="24"
                    value={sForm.cols}
                    onChange={(e) => setSForm({ ...sForm, cols: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Plat Rows</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={sForm.platinumRows}
                    onChange={(e) => setSForm({ ...sForm, platinumRows: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Gold Rows</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={sForm.goldRows}
                    onChange={(e) => setSForm({ ...sForm, goldRows: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Platinum ₹</label>
                  <input
                    type="number"
                    value={sForm.platinumPrice}
                    onChange={(e) => setSForm({ ...sForm, platinumPrice: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Gold ₹</label>
                  <input
                    type="number"
                    value={sForm.goldPrice}
                    onChange={(e) => setSForm({ ...sForm, goldPrice: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Silver ₹</label>
                  <input
                    type="number"
                    value={sForm.silverPrice}
                    onChange={(e) => setSForm({ ...sForm, silverPrice: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Aisle After Cols</label>
                  <input
                    value={sForm.aisleAfterCols}
                    onChange={(e) => setSForm({ ...sForm, aisleAfterCols: e.target.value })}
                    placeholder="e.g. 5"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-bold mb-1">Blocked Seats (optional)</label>
                  <input
                    value={sForm.blockedSeats}
                    onChange={(e) => setSForm({ ...sForm, blockedSeats: e.target.value })}
                    placeholder="e.g. A1, A10"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSModalTheatre(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-primary-glow text-white font-bold"
                >
                  Save Screen Layout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        message="This action will remove the selected item permanently."
        confirmText="Delete"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ManageTheatres;
