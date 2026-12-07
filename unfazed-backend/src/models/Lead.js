const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    concern: { type: String, default: '' },
    source: { type: String, default: 'branded_link' },
    status: {
      type: String,
      enum: ['new', 'contacted', 'converted', 'archived'],
      default: 'new',
    },
    assigned_by_rule: { type: String, default: 'direct_slug' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lead', leadSchema);
