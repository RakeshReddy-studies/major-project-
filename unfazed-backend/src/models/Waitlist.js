const mongoose = require('mongoose');

const waitlistSchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    client_name: { type: String, required: true, trim: true },
    client_email: { type: String, required: true, lowercase: true, trim: true },
    client_phone: { type: String, default: '' },
    preferred_date: { type: String, required: true }, // YYYY-MM-DD
    preferred_duration: { type: Number, default: 60 },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['waiting', 'notified', 'booked', 'expired'],
      default: 'waiting',
    },
    notified_at: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Waitlist', waitlistSchema);
