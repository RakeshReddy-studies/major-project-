const Razorpay = require('razorpay');
const crypto = require('crypto');

const hasValidRazorpayKeys = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return Boolean(
    keyId &&
      keySecret &&
      !keyId.startsWith('your_') &&
      !keySecret.startsWith('your_')
  );
};

let razorpayInstance = null;

if (hasValidRazorpayKeys()) {
  razorpayInstance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

/**
 * Isolated payment gateway adapter so Razorpay can be used in test/live mode
 * or gracefully stubbed in local development when test keys are not set.
 */
const paymentGateway = {
  isStubbed: () => !hasValidRazorpayKeys(),

  getPublicKey: () =>
    hasValidRazorpayKeys() ? process.env.RAZORPAY_KEY_ID : 'rzp_test_stub_key',

  async createOrder({ amountInPaise, currency = 'INR', receipt, notes = {} }) {
    if (razorpayInstance) {
      return razorpayInstance.orders.create({
        amount: Math.round(amountInPaise),
        currency,
        receipt,
        notes,
      });
    }

    // Deterministic stub order for local/sandbox verification without live Razorpay keys
    return {
      id: `order_stub_${crypto.randomBytes(8).toString('hex')}`,
      entity: 'order',
      amount: Math.round(amountInPaise),
      currency,
      receipt,
      status: 'created',
      notes,
      stubbed: true,
    };
  },

  verifyClientSignature({ orderId, paymentId, signature }) {
    if (!hasValidRazorpayKeys()) {
      return Boolean(orderId && paymentId);
    }
    const body = `${orderId}|${paymentId}`;
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');
    return expected === signature;
  },

  verifyWebhookSignature({ rawBody, signature }) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || webhookSecret.startsWith('your_')) {
      return true;
    }
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');
    return expected === signature;
  },
};

module.exports = paymentGateway;
