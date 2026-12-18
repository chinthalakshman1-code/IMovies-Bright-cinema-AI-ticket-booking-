import { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil, X } from 'lucide-react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/formatters';

const EMPTY_COUPON = {
  code: '',
  description: '',
  discountType: 'percentage',
  discountValue: 15,
  maxDiscount: 150,
  minimumAmount: 300,
  usageLimit: 200,
  startDate: dayjs().format('YYYY-MM-DD'),
  expiryDate: dayjs().add(90, 'day').format('YYYY-MM-DD'),
  isActive: true,
};

const ManageCoupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);

  const loadCoupons = async () => {
    try {
      const { data } = await api.get('/coupons');
      setCoupons(data.coupons || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_COUPON);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c._id);
    setForm({
      code: c.code,
      description: c.description || '',
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxDiscount: c.maxDiscount || 0,
      minimumAmount: c.minimumAmount || 0,
      usageLimit: c.usageLimit || 100,
      startDate: c.startDate?.slice(0, 10) || dayjs().format('YYYY-MM-DD'),
      expiryDate: c.expiryDate?.slice(0, 10) || dayjs().add(30, 'day').format('YYYY-MM-DD'),
      isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        discountValue: Number(form.discountValue),
        maxDiscount: Number(form.maxDiscount),
        minimumAmount: Number(form.minimumAmount),
        usageLimit: Number(form.usageLimit),
      };
      if (editingId) {
        await api.put(`/coupons/${editingId}`, payload);
        toast.success('Coupon updated');
      } else {
        await api.post('/coupons', payload);
        toast.success('Coupon created');
      }
      setModalOpen(false);
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleActive = async (c) => {
    await api.put(`/coupons/${c._id}`, { isActive: !c.isActive });
    toast.success(`Coupon ${c.isActive ? 'disabled' : 'enabled'}`);
    await loadCoupons();
  };

  const handleDelete = async (id) => {
    await api.delete(`/coupons/${id}`);
    toast.success('Coupon deleted');
    await loadCoupons();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">Manage Coupons</h2>
          <p className="text-xs text-slate-500">Create promo codes, discount rules, and usage caps.</p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-primary-glow text-white text-xs font-bold"
        >
          <Plus className="h-4 w-4" /> Create Coupon
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {coupons.map((c) => (
          <div
            key={c._id}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-xs shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono font-extrabold text-base text-[#E11D48]">{c.code}</span>
              <button
                onClick={() => toggleActive(c)}
                className={`px-2.5 py-0.5 rounded-full font-bold uppercase ${
                  c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {c.isActive ? 'Active' : 'Disabled'}
              </button>
            </div>
            <p className="text-slate-600">{c.description || 'Promotional discount'}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-slate-700">
              <p>
                Discount:{' '}
                <strong className="text-slate-900">
                  {c.discountType === 'percentage' ? `${c.discountValue}%` : `₹${c.discountValue}`}
                </strong>
                {c.maxDiscount > 0 ? ` (Max ₹${c.maxDiscount})` : ''}
              </p>
              <p>Min Booking: ₹{c.minimumAmount}</p>
              <p>
                Usage: {c.usedCount} / {c.usageLimit}
              </p>
              <p>Expires: {formatDate(c.expiryDate)}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => openEdit(c)}
                className="p-2 rounded-lg bg-slate-100 text-slate-800"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleDelete(c._id)}
                className="p-2 rounded-lg bg-rose-50 text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">
                {editingId ? 'Edit Coupon' : 'Create Coupon'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <input
                required
                placeholder="Coupon Code (e.g. SAVE25)"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 uppercase"
              />
              <input
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                </select>
                <input
                  type="number"
                  required
                  placeholder="Value"
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-slate-600 font-bold">Max Disc ₹</label>
                  <input
                    type="number"
                    value={form.maxDiscount}
                    onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-900 mt-1"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-bold">Min Order ₹</label>
                  <input
                    type="number"
                    value={form.minimumAmount}
                    onChange={(e) => setForm({ ...form, minimumAmount: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-900 mt-1"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-bold">Usage Limit</label>
                  <input
                    type="number"
                    value={form.usageLimit}
                    onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-900 mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold">Start Date</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 mt-1"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-bold">Expiry Date</label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 mt-1"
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
                  Save Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageCoupons;
