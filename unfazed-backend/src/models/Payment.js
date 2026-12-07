const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    session_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      default: null,
    },
    package_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      default: null,
    },
    client_package_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClientPackage',
      default: null,
    },
    purpose: {
      type: String,
      enum: ['session', 'package'],
      default: 'session',
    },
    amount: { type: Number, required: true, min: 0 }, // Gross subtotal before/inclusive
    gst_rate: { type: Number, default: 0 },
    gst_amount: { type: Number, default: 0 },
    total_amount: { type: Number, required: true, min: 0 },
    platform_fee: { type: Number, default: 0, min: 0 },
    net_amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    gateway: { type: String, default: 'razorpay' },
    gateway_order_id: { type: String, index: true },
    gateway_transaction_id: { type: String, default: '' },
    gateway_signature: { type: String, default: '' },
    invoice_number: { type: String, unique: true, sparse: true },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    paid_at: { type: Date, default: null },
    webhook_verified: { type: Boolean, default: false },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
