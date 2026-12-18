import { useEffect, useState } from 'react';
import { Save, QrCode, Upload } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const AdminSettings = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then(({ data }) => {
        const s = data.settings;
        setSettings({
          ...s,
          merchantPayment: {
            upiId: s.merchantPayment?.upiId || 'imovies@upi',
            merchantName: s.merchantPayment?.merchantName || 'IMovies Cinemas',
            customQrImageUrl: s.merchantPayment?.customQrImageUrl || '',
            paymentInstructions:
              s.merchantPayment?.paymentInstructions ||
              'Scan the My QR code with GPay, PhonePe, Paytm, or any UPI app, pay the exact total amount, and submit your 12-digit UTR / Transaction Reference ID below.',
          },
        });
      })
      .catch((err) => toast.error(getErrorMessage(err)));
  }, []);

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    fd.append('folder', 'imovies/qr');

    setUploadingQr(true);
    try {
      const { data } = await api.post('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSettings((prev) => ({
        ...prev,
        merchantPayment: {
          ...prev.merchantPayment,
          customQrImageUrl: data.url,
        },
      }));
      toast.success('Your personal QR image has been loaded. Click Save Settings to apply.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload QR image'));
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/admin/settings', settings);
      setSettings(data.settings);
      toast.success('Platform policy & My QR payment settings saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return null;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-display font-extrabold text-slate-900">
          My QR Payment &amp; Platform Policy
        </h2>
        <p className="text-xs text-slate-500">
          Configure your personal UPI / QR payment receiver, booking fees, seat lock timer, and
          cancellation rules.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs flex flex-wrap gap-6 shadow-sm">
        <div>
          <span className="text-slate-500">Admin Name:</span>{' '}
          <strong className="text-slate-900">{user?.name}</strong>
        </div>
        <div>
          <span className="text-slate-500">Email:</span>{' '}
          <strong className="text-slate-900">{user?.email}</strong>
        </div>
        <div>
          <span className="text-slate-500">Role:</span>{' '}
          <strong className="text-[#E11D48] uppercase">{user?.role}</strong>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 text-xs shadow-sm"
      >
        <div className="space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[#E11D48]" /> My QR (Direct UPI Payment Receiver)
          </h3>
          <p className="text-[11px] text-slate-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
            <strong>Important for UPI Apps:</strong> Replace <code>imovies@upi</code> with your real
            bank/GPay/PhonePe/Paytm UPI ID (e.g. <code>yourname@okaxis</code> or{' '}
            <code>9876543210@ybl</code>) OR upload your personal QR image below so customers can pay
            directly from any UPI app without NPCI rejection.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-600 font-bold mb-1">Your UPI ID *</label>
              <input
                required
                value={settings.merchantPayment?.upiId || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    merchantPayment: { ...settings.merchantPayment, upiId: e.target.value },
                  })
                }
                placeholder="yourname@okaxis / yourname@ybl"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-bold mb-1">
                Payee / Merchant Name *
              </label>
              <input
                required
                value={settings.merchantPayment?.merchantName || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    merchantPayment: {
                      ...settings.merchantPayment,
                      merchantName: e.target.value,
                    },
                  })
                }
                placeholder="IMovies Cinemas"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div className="sm:col-span-2 space-y-2">
              <label className="block text-slate-600 font-semibold">
                Upload Your Personal QR Code Image (Optional — leave blank to auto-generate exact
                amount UPI QR from your UPI ID)
              </label>
              <div className="flex gap-2">
                <input
                  value={settings.merchantPayment?.customQrImageUrl || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      merchantPayment: {
                        ...settings.merchantPayment,
                        customQrImageUrl: e.target.value,
                      },
                    })
                  }
                  placeholder="Paste QR image URL or upload file..."
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                />
                <label className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1.5 text-white font-semibold">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingQr ? 'Uploading...' : 'Upload QR'}
                  <input type="file" accept="image/*" hidden onChange={handleQrUpload} />
                </label>
              </div>
              <textarea
                rows={2}
                value={settings.merchantPayment?.paymentInstructions || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    merchantPayment: {
                      ...settings.merchantPayment,
                      paymentInstructions: e.target.value,
                    },
                  })
                }
                placeholder="Payment instructions shown to customers..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
              {settings.merchantPayment?.customQrImageUrl ? (
                <img
                  src={settings.merchantPayment.customQrImageUrl}
                  alt="Custom My QR Preview"
                  className="w-28 h-28 object-contain bg-white rounded-xl p-1 border border-slate-200"
                />
              ) : (
                <div className="w-28 h-28 rounded-xl bg-white border border-slate-200 flex flex-col items-center justify-center text-slate-500 p-2">
                  <QrCode className="h-8 w-8 mb-1 text-[#E11D48]" />
                  <span>Dynamic UPI QR</span>
                </div>
              )}
              <span className="text-[10px] text-slate-500 mt-1.5">Checkout QR Preview</span>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-slate-600 font-bold mb-1">Convenience Fee (%)</label>
            <input
              type="number"
              min="0"
              max="30"
              value={settings.convenienceFeePercent}
              onChange={(e) =>
                setSettings({ ...settings, convenienceFeePercent: Number(e.target.value) })
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-bold mb-1">GST / Tax on Fee (%)</label>
            <input
              type="number"
              min="0"
              max="30"
              value={settings.taxPercent}
              onChange={(e) => setSettings({ ...settings, taxPercent: Number(e.target.value) })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-bold mb-1">Seat Lock Duration (mins)</label>
            <input
              type="number"
              min="3"
              max="30"
              value={settings.reservationLockMinutes}
              onChange={(e) =>
                setSettings({ ...settings, reservationLockMinutes: Number(e.target.value) })
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-3">
          <h3 className="font-display font-bold text-sm text-slate-900">Cancellation Policy</h3>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-slate-800 font-medium">
              <input
                type="checkbox"
                checked={settings.cancellationPolicy?.allowCancellation}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    cancellationPolicy: {
                      ...settings.cancellationPolicy,
                      allowCancellation: e.target.checked,
                    },
                  })
                }
                className="accent-[#E11D48]"
              />
              Allow Customer Cancellations
            </label>
            <div>
              <label className="text-slate-600 mr-2">Cutoff Hours Before Show:</label>
              <input
                type="number"
                min="0"
                max="72"
                value={settings.cancellationPolicy?.cutoffHoursBeforeShow ?? 2}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    cancellationPolicy: {
                      ...settings.cancellationPolicy,
                      cutoffHoursBeforeShow: Number(e.target.value),
                    },
                  })
                }
                className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-primary-glow text-white font-bold"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
};

export default AdminSettings;
