const mongoose = require('mongoose');

const serviceOfferingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    duration_minutes: { type: Number, enum: [30, 45, 60, 90], default: 50 },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    mode: { type: String, enum: ['video', 'in_person', 'hybrid'], default: 'video' },
  },
  { _id: true }
);

const intakeFieldSchema = new mongoose.Schema(
  {
    field_key: { type: String, required: true },
    label: { type: String, required: true },
    type: {
      type: String,
      enum: ['text', 'textarea', 'select', 'number', 'checkbox'],
      default: 'text',
    },
    required: { type: Boolean, default: false },
    options: [{ type: String }],
    placeholder: { type: String, default: '' },
  },
  { _id: false }
);

const therapistSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password_hash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    credentials: { type: String, default: 'M.Phil Clinical Psychology' },
    bio: { type: String, default: '' },
    specializations: [{ type: String, trim: true }],
    languages: [{ type: String, trim: true }],
    experience_years: { type: Number, default: 1, min: 0 },
    location: { type: String, default: 'Bengaluru, India' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    avatar_url: { type: String, default: '' },
    session_fee: { type: Number, default: 1500, min: 0 },
    default_duration: { type: Number, enum: [30, 45, 60, 90], default: 60 },
    gstin: { type: String, default: '' },
    services: [serviceOfferingSchema],
    intake_schema: [intakeFieldSchema],
    subscription_tier_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionTierConfig',
      default: null,
    },
    subscription_status: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'cancelled'],
      default: 'active',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Therapist', therapistSchema);
