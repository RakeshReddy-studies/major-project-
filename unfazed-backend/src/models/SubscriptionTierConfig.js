const mongoose = require('mongoose');

/**
 * Config-driven subscription tier definitions.
 * All monetary values, caps, and feature flags live here — never hardcoded in routes/UI.
 */
const subscriptionTierConfigSchema = new mongoose.Schema(
  {
    tier_key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true },
    tagline: { type: String, default: '' },
    monthly_price: { type: Number, required: true, min: 0 },
    annual_price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    platform_fee_rate: { type: Number, required: true, min: 0, max: 1 },
    caps: {
      max_active_clients: { type: Number, required: true }, // -1 means unlimited
      max_monthly_sessions: { type: Number, required: true }, // -1 means unlimited
    },
    feature_flags: {
      structured_notes: { type: Boolean, default: false },       // SOAP / DAP templates
      advanced_analytics: { type: Boolean, default: false },     // Deep cohort & package analytics
      custom_intake_builder: { type: Boolean, default: false },  // Dynamic intake form schema
      packages_enabled: { type: Boolean, default: true },        // 3/6/12 session packages
      whatsapp_notifications: { type: Boolean, default: false }, // Automated WhatsApp event stream
      waitlist_enabled: { type: Boolean, default: false },       // Slot waitlist automation
    },
    sort_order: { type: Number, default: 0 },
    is_active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SubscriptionTierConfig', subscriptionTierConfigSchema);
