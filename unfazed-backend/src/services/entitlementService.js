const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const Session = require('../models/Session');

/**
 * Default seed configurations for SubscriptionTierConfig.
 * Monetary values, caps, and feature flags live exclusively in MongoDB config documents.
 */
const DEFAULT_TIER_CONFIGS = [
  {
    tier_key: 'starter',
    name: 'Starter',
    tagline: 'For solo practitioners launching their online practice',
    monthly_price: 0,
    annual_price: 0,
    currency: 'INR',
    platform_fee_rate: 0.05,
    caps: {
      max_active_clients: 5,
      max_monthly_sessions: 25,
    },
    feature_flags: {
      structured_notes: false,
      advanced_analytics: false,
      custom_intake_builder: false,
      packages_enabled: true,
      whatsapp_notifications: false,
      waitlist_enabled: false,
    },
    sort_order: 1,
    is_active: true,
  },
  {
    tier_key: 'growth',
    name: 'Growth',
    tagline: 'For growing practices needing clinical templates & automation',
    monthly_price: 1499,
    annual_price: 14990,
    currency: 'INR',
    platform_fee_rate: 0.03,
    caps: {
      max_active_clients: 35,
      max_monthly_sessions: 150,
    },
    feature_flags: {
      structured_notes: true,
      advanced_analytics: false,
      custom_intake_builder: true,
      packages_enabled: true,
      whatsapp_notifications: true,
      waitlist_enabled: true,
    },
    sort_order: 2,
    is_active: true,
  },
  {
    tier_key: 'scale',
    name: 'Scale',
    tagline: 'Unlimited practice CRM, deep analytics & lowest platform fee',
    monthly_price: 3499,
    annual_price: 34990,
    currency: 'INR',
    platform_fee_rate: 0.015,
    caps: {
      max_active_clients: -1,
      max_monthly_sessions: -1,
    },
    feature_flags: {
      structured_notes: true,
      advanced_analytics: true,
      custom_intake_builder: true,
      packages_enabled: true,
      whatsapp_notifications: true,
      waitlist_enabled: true,
    },
    sort_order: 3,
    is_active: true,
  },
];

/**
 * Ensures config-driven tiers exist in MongoDB if the collection is empty.
 */
async function ensureDefaultTierConfigs() {
  const count = await SubscriptionTierConfig.countDocuments();
  if (count === 0) {
    await SubscriptionTierConfig.insertMany(DEFAULT_TIER_CONFIGS);
  }
  return SubscriptionTierConfig.find({ is_active: true }).sort({ sort_order: 1 }).lean();
}

/**
 * Resolves the therapist's active SubscriptionTierConfig document.
 * Falls back to the lowest sort_order config if therapist has none assigned yet.
 */
async function resolveTherapistTierConfig(therapistId) {
  await ensureDefaultTierConfigs();
  const therapist = await Therapist.findById(therapistId)
    .populate('subscription_tier_id')
    .lean();

  if (!therapist) {
    return { therapist: null, tierConfig: null };
  }

  let tierConfig = therapist.subscription_tier_id;
  if (!tierConfig) {
    tierConfig = await SubscriptionTierConfig.findOne({ is_active: true })
      .sort({ sort_order: 1 })
      .lean();
  }

  return { therapist, tierConfig };
}

/**
 * Computes current usage counts for cap-based entitlements.
 */
async function getTherapistUsage(therapistId) {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [activeClientsCount, monthlySessionsCount] = await Promise.all([
    Client.countDocuments({
      therapist_id: therapistId,
      status: { $in: ['active', 'onboarding'] },
    }),
    Session.countDocuments({
      therapist_id: therapistId,
      createdAt: { $gte: startOfMonth },
      status: { $ne: 'cancelled' },
    }),
  ]);

  return {
    active_clients: activeClientsCount,
    monthly_sessions: monthlySessionsCount,
  };
}

/**
 * SINGLE SOURCE OF TRUTH for feature gating and tier caps.
 * No route, controller, or React component should ever check tier strings directly.
 *
 * Supported featureKeys:
 *  - 'active_client_cap'
 *  - 'monthly_session_cap'
 *  - 'structured_notes'
 *  - 'advanced_analytics'
 *  - 'custom_intake_builder'
 *  - 'packages_enabled'
 *  - 'whatsapp_notifications'
 *  - 'waitlist_enabled'
 */
async function canAccess(therapistId, featureKey) {
  const { therapist, tierConfig } = await resolveTherapistTierConfig(therapistId);

  if (!therapist || !tierConfig) {
    return {
      allowed: false,
      featureKey,
      reason: 'Therapist or subscription configuration not found',
      upgradeRequired: true,
    };
  }

  if (therapist.subscription_status === 'cancelled' || therapist.subscription_status === 'past_due') {
    return {
      allowed: false,
      featureKey,
      reason: `Subscription status is ${therapist.subscription_status}`,
      currentPlan: tierConfig.name,
      upgradeRequired: true,
    };
  }

  // Cap-based entitlements
  if (featureKey === 'active_client_cap') {
    const cap = tierConfig.caps?.max_active_clients ?? 0;
    if (cap === -1) {
      return { allowed: true, featureKey, cap: -1, currentUsage: null };
    }
    const usage = await getTherapistUsage(therapistId);
    const allowed = usage.active_clients < cap;
    return {
      allowed,
      featureKey,
      cap,
      currentUsage: usage.active_clients,
      currentPlan: tierConfig.name,
      reason: allowed
        ? null
        : `Active client limit reached (${usage.active_clients}/${cap} on ${tierConfig.name} plan).`,
      upgradeRequired: !allowed,
    };
  }

  if (featureKey === 'monthly_session_cap') {
    const cap = tierConfig.caps?.max_monthly_sessions ?? 0;
    if (cap === -1) {
      return { allowed: true, featureKey, cap: -1, currentUsage: null };
    }
    const usage = await getTherapistUsage(therapistId);
    const allowed = usage.monthly_sessions < cap;
    return {
      allowed,
      featureKey,
      cap,
      currentUsage: usage.monthly_sessions,
      currentPlan: tierConfig.name,
      reason: allowed
        ? null
        : `Monthly session limit reached (${usage.monthly_sessions}/${cap} on ${tierConfig.name} plan).`,
      upgradeRequired: !allowed,
    };
  }

  // Boolean feature-flag entitlements
  const flags = tierConfig.feature_flags || {};
  if (Object.prototype.hasOwnProperty.call(flags, featureKey)) {
    const allowed = Boolean(flags[featureKey]);
    return {
      allowed,
      featureKey,
      currentPlan: tierConfig.name,
      reason: allowed
        ? null
        : `Feature "${featureKey}" is not included in the ${tierConfig.name} plan.`,
      upgradeRequired: !allowed,
    };
  }

  return {
    allowed: false,
    featureKey,
    reason: `Unknown entitlement key: ${featureKey}`,
    upgradeRequired: true,
  };
}

/**
 * Returns the complete evaluated entitlement map + usage + available plans for frontend consumption.
 */
async function getTherapistEntitlements(therapistId) {
  const { therapist, tierConfig } = await resolveTherapistTierConfig(therapistId);
  if (!therapist || !tierConfig) {
    return null;
  }

  const [usage, allPlans] = await Promise.all([
    getTherapistUsage(therapistId),
    SubscriptionTierConfig.find({ is_active: true }).sort({ sort_order: 1 }).lean(),
  ]);

  const featureKeys = [
    'active_client_cap',
    'monthly_session_cap',
    'structured_notes',
    'advanced_analytics',
    'custom_intake_builder',
    'packages_enabled',
    'whatsapp_notifications',
    'waitlist_enabled',
  ];

  const evaluated = {};
  for (const key of featureKeys) {
    evaluated[key] = await canAccess(therapistId, key);
  }

  return {
    current_tier: {
      id: tierConfig._id,
      tier_key: tierConfig.tier_key,
      name: tierConfig.name,
      tagline: tierConfig.tagline,
      monthly_price: tierConfig.monthly_price,
      annual_price: tierConfig.annual_price,
      currency: tierConfig.currency,
      platform_fee_rate: tierConfig.platform_fee_rate,
      caps: tierConfig.caps,
      feature_flags: tierConfig.feature_flags,
    },
    usage,
    entitlements: evaluated,
    available_tiers: allPlans,
  };
}

module.exports = {
  DEFAULT_TIER_CONFIGS,
  ensureDefaultTierConfigs,
  resolveTherapistTierConfig,
  getTherapistUsage,
  canAccess,
  getTherapistEntitlements,
};
