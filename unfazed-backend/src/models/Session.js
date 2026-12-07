const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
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
    start_time: { type: Date, required: true, index: true },
    end_time: { type: Date, required: true },
    duration_minutes: {
      type: Number,
      enum: [30, 45, 60, 90],
      default: 60,
    },
    client_timezone: { type: String, default: 'Asia/Kolkata' },
    service_title: { type: String, default: 'Individual Therapy Session' },
    mode: { type: String, enum: ['video', 'in_person'], default: 'video' },
    meeting_link: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending_payment', 'scheduled', 'completed', 'cancelled', 'no_show'],
      default: 'scheduled',
    },
    payment_status: {
      type: String,
      enum: ['unpaid', 'paid', 'package_credit', 'refunded'],
      default: 'unpaid',
    },
    payment_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    client_package_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClientPackage',
      default: null,
    },
    amount: { type: Number, default: 0 },
    notes_summary: { type: String, default: '' },
    reminder_24h_sent: { type: Boolean, default: false },
    followup_sent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Compound index to efficiently check and prevent overlapping double-bookings
sessionSchema.index({ therapist_id: 1, start_time: 1, end_time: 1 });

module.exports = mongoose.model('Session', sessionSchema);
