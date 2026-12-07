import { useState } from 'react';
import axiosInstance from '../../api/axiosInstance';
import Button from '../common/Button';
import { formatINRDecimal } from '../../utils/formatCurrency';

/**
 * Razorpay / Test-Mode Checkout Component.
 * Creates an order via backend /payments/create-order and verifies via /payments/verify.
 */
export default function CheckoutForm({
  purpose = 'session',
  sessionId = null,
  packageId = null,
  label = 'Session Payment',
  onSuccess,
}) {
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleInitOrder = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosInstance.post('/payments/create-order', {
        purpose,
        session_id: sessionId,
        package_id: packageId,
      });
      setOrderData(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to initiate payment order');
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePayment = async () => {
    if (!orderData) return;
    setLoading(true);
    setError('');
    try {
      // If live Razorpay script is loaded & keys are non-stubbed, open Razorpay modal
      if (!orderData.stubbed && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: orderData.razorpayKeyId,
          amount: orderData.razorpayOrder.amount,
          currency: 'INR',
          name: 'Unfazed Practice OS',
          description: label,
          order_id: orderData.razorpayOrder.id,
          handler: async (response) => {
            const verifyRes = await axiosInstance.post('/payments/verify', response);
            onSuccess && onSuccess(verifyRes.data.payment);
          },
        });
        rzp.open();
        setLoading(false);
        return;
      }

      // Test-mode / sandbox verification flow
      const verifyRes = await axiosInstance.post('/payments/verify', {
        razorpay_order_id: orderData.razorpayOrder.id,
        razorpay_payment_id: `pay_test_${Date.now()}`,
        razorpay_signature: 'stub_test_signature',
      });
      onSuccess && onSuccess(verifyRes.data.payment);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Razorpay Checkout
          </p>
          <h4 className="font-bold text-slate-900">{label}</h4>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
          Test Mode Ready
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!orderData ? (
        <Button onClick={handleInitOrder} disabled={loading} className="w-full">
          {loading ? 'Preparing Order...' : 'Proceed to Pay'}
        </Button>
      ) : (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Base Amount</span>
            <span className="font-medium">{formatINRDecimal(orderData.payment.amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">GST</span>
            <span className="font-medium">{formatINRDecimal(orderData.payment.gst_amount)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
            <span>Total Payable</span>
            <span>{formatINRDecimal(orderData.payment.total_amount)}</span>
          </div>
          <Button onClick={handleCompletePayment} disabled={loading} className="w-full mt-2">
            {loading
              ? 'Verifying Payment...'
              : orderData.stubbed
              ? 'Simulate Razorpay Test Payment'
              : 'Pay via Razorpay'}
          </Button>
        </div>
      )}
    </div>
  );
}
