import { useEffect, useState } from 'react';
import axiosInstance from '../../api/axiosInstance';
import CheckoutForm from '../../components/payments/CheckoutForm';
import InvoiceView from '../../components/payments/InvoiceView';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import { formatINR } from '../../utils/formatCurrency';

export default function Payment() {
  const [packages, setPackages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');

  const loadBilling = async () => {
    setLoading(true);
    try {
      const [pkgRes, payRes] = await Promise.all([
        axiosInstance.get('/payments/packages'),
        axiosInstance.get('/payments'),
      ]);
      setPackages(pkgRes.data.packages || []);
      setPayments(payRes.data.payments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBilling();
  }, []);

  if (loading) return <Loader label="Loading packages & invoices..." />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Session Packages & Invoices</h1>
        <p className="text-sm text-slate-500">
          Purchase multi-session care packages (3 / 6 / 12 sessions) and download GST invoices.
        </p>
      </div>

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {packages.map((pkg) => (
          <div
            key={pkg._id}
            className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between shadow-2xs"
          >
            <div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#E6F4F1] text-[#0F5149]">
                {pkg.session_count} Sessions
              </span>
              <h3 className="mt-3 text-lg font-bold text-slate-900">{pkg.name}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {formatINR(pkg.per_session_rate)} per session • Valid {pkg.validity_days} days
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xl font-bold text-slate-900">
                {formatINR(pkg.total_price)}
              </span>
              <Button size="sm" onClick={() => setSelectedPkg(pkg)}>
                Select Package
              </Button>
            </div>
          </div>
        ))}
      </div>

      {selectedPkg && (
        <div className="max-w-md">
          <CheckoutForm
            purpose="package"
            packageId={selectedPkg._id}
            label={`${selectedPkg.name} (${selectedPkg.session_count} sessions)`}
            onSuccess={() => {
              setSuccessMsg(`Package "${selectedPkg.name}" purchased & credits added!`);
              setSelectedPkg(null);
              loadBilling();
            }}
          />
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Payment History & GST Invoices</h2>
        {payments.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
            No payments recorded yet.
          </div>
        ) : (
          payments.map((p) => <InvoiceView key={p._id} payment={p} />)
        )}
      </div>
    </div>
  );
}
