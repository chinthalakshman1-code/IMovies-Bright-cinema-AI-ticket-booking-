import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

const AdminReports = () => {
  const [data, setData] = useState(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    api
      .get(`/admin/revenue?days=${days}`)
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [days]);

  const downloadCsv = async () => {
    const response = await api.get('/admin/reports?format=csv', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', 'imovies-full-report.csv');
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">
            Reports &amp; Analytics
          </h2>
          <p className="text-xs text-slate-500">Revenue breakdown by movie, city, and timeline.</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
          <button
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-primary-glow text-white text-xs font-bold"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <h3 className="font-display font-bold text-lg text-slate-900">Revenue by Movie</h3>
            <div className="space-y-2.5 text-xs">
              {data.byMovie.length === 0 ? (
                <p className="text-slate-500">No confirmed movie revenue yet.</p>
              ) : (
                data.byMovie.map((m) => (
                  <div
                    key={m.title}
                    className="flex justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3"
                  >
                    <span className="font-bold text-slate-900">
                      {m.title} ({m.bookings} bookings)
                    </span>
                    <span className="font-extrabold text-emerald-600">{formatCurrency(m.revenue)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <h3 className="font-display font-bold text-lg text-slate-900">Revenue by City</h3>
            <div className="space-y-2.5 text-xs">
              {data.byCity.length === 0 ? (
                <p className="text-slate-500">No city revenue yet.</p>
              ) : (
                data.byCity.map((c) => (
                  <div
                    key={c._id}
                    className="flex justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3"
                  >
                    <span className="font-bold text-slate-900">
                      {c._id} ({c.bookings} bookings)
                    </span>
                    <span className="font-extrabold text-emerald-600">{formatCurrency(c.revenue)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReports;
