const mongoose = require('mongoose');

const consentRecordSchema = new mongoose.Schema(
  {
    accepted: { type: Boolean, default: false },
    timestamp: { type: Date, default: null },
    ip_address: { type: String, default: '' },
    signature_name: { type: String, default: '' },
    consent_version: { type: String, default: 'v1.0' },
  },
  { _id: false }
);

const intakeDataSchema = new mongoose.Schema(
  {
    completed: { type: Boolean, default: false },
    completed_at: { type: Date, default: null },
    demographics: {
      age: { type: Number },
      gender: { type: String, default: '' },
      occupation: { type: String, default: '' },
      city: { type: String, default: '' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      emergency_contact_name: { type: String, default: '' },
      emergency_contact_phone: { type: String, default: '' },
    },
    presenting_concern: { type: String, default: '' },
    therapy_history: { type: String, default: '' },
    goals: { type: String, default: '' },
    custom_responses: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const clientSchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    password_hash: { type: String, select: false },
    status: {
      type: String,
      enum: ['active', 'onboarding', 'inactive', 'archived'],
      default: 'onboarding',
    },
    tags: [{ type: String, trim: true }],
    intake: { type: intakeDataSchema, default: () => ({}) },
    consent: { type: consentRecordSchema, default: () => ({}) },
    last_session_at: { type: Date, default: null },
  },
  { timestamps: true }
);

clientSchema.index({ therapist_id: 1, email: 1 }, { unique: true });

module.exports = mongoose.model('Client', clientSchema);
