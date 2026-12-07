import axiosInstance from '../../api/axiosInstance';
import Button from '../common/Button';
import { formatINRDecimal } from '../../utils/formatCurrency';

export default function InvoiceView({ payment }) {
  if (!payment) return null;

  const handleDownload = async () => {
    const res = await axiosInstance.get(`/payments/${payment._id}/invoice`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${payment.invoice_number || 'unfazed-invoice'}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">
            {payment.invoice_number || payment.gateway_order_id}
          </span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
              payment.status === 'paid'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {payment.status}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          {payment.metadata?.description || payment.purpose} • Total:{' '}
          {formatINRDecimal(payment.total_amount)}
        </p>
      </div>
      {payment.status === 'paid' && (
        <Button size="sm" variant="outline" onClick={handleDownload}>
          Download GST Invoice PDF
        </Button>
      )}
    </div>
  );
}
