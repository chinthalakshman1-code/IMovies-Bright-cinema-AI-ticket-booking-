import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

const ManagePayments = () => {
  const [payments, setPayments] = useState([]);
  const [status, setStatus] = useState('all');
  const [processingId, setProcessingId] = useState('');

  const loadPayments = async () => {
    try {
      const { data } = await api.get(`/admin/payments?status=${status}&limit=50`);
      setPayments(data.payments || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadPayments();
  }, [status]);

  const handleApprove = async (paymentId) => {
    setProcessingId(paymentId);
    try {
      const { data } = await api.post(`/admin/payments/${paymentId}/approve`);
      toast.success(data.message);
      await loadPayments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessingId('');
    }
  };

  const handleReject = async (paymentId) => {
    setProcessingId(paymentId);
    try {
      const { data } = await api.post(`/admin/payments/${paymentId}/reject`, {
        reason: 'UTR not matched in merchant UPI statement',
      });
      toast.info(data.message);
      await loadPayments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessingId('');
    }
  };

  const statusColor = (st) => {
    if (st === 'captured') return 'text-emerald-600';
    if (st === 'pending_verification') return 'text-amber-600';
    if (st === 'failed') return 'text-rose-600';
    return 'text-slate-500';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">
            My QR Payments &amp; Verification
          </h2>
          <p className="text-xs text-slate-500">
            Verify customer UTR transaction references received on your UPI QR and approve tickets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadPayments}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800"
          >
            <option value="all">All Statuses</option>
            <option value="pending_verification">Awaiting Verification</option>
            <option value="captured">Captured / Approved</option>
            <option value="created">Created (Unpaid)</option>
            <option value="failed">Failed / Rejected</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-3 px-4">UTR / Order Ref</th>
                <th className="py-3 px-4">Booking</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Verify Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono">
                    <p className="text-slate-900 font-bold">{p.utrNumber || '—'}</p>
                    <p className="text-slate-500">{p.orderRef}</p>
                    {p.payerUpiId && <p className="text-slate-400">From: {p.payerUpiId}</p>}
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-slate-900 font-mono font-semibold">{p.booking?.bookingId}</p>
                    <p className="text-slate-500">{p.booking?.movie?.title}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{p.user?.email}</td>
                  <td className="py-3 px-4 font-bold text-slate-900">{formatCurrency(p.amount)}</td>
                  <td className={`py-3 px-4 uppercase font-extrabold ${statusColor(p.paymentStatus)}`}>
                    {p.paymentStatus.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3 px-4 text-slate-500">{formatDate(p.createdAt)}</td>
                  <td className="py-3 px-4 text-right">
                    {p.paymentStatus === 'pending_verification' ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleApprove(p._id)}
                          disabled={processingId === p._id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleReject(p._id)}
                          disabled={processingId === p._id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">
                        {p.refundAmount > 0 ? `Refunded ${formatCurrency(p.refundAmount)}` : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ManagePayments;
