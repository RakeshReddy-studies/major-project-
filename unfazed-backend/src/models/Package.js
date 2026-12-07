const mongoose = require('mongoose');

const packageSchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    session_count: {
      type: Number,
      enum: [3, 6, 12],
      required: true,
    },
    per_session_rate: { type: Number, required: true, min: 0 },
    total_price: { type: Number, required: true, min: 0 },
    discount_percent: { type: Number, default: 0, min: 0, max: 100 },
    validity_days: { type: Number, default: 90, min: 1 },
    duration_minutes: { type: Number, enum: [30, 45, 60, 90], default: 60 },
    is_active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Package', packageSchema);
