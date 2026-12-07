const Therapist = require('../models/Therapist');
const Package = require('../models/Package');
const Lead = require('../models/Lead');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const { generateUniqueSlug } = require('../utils/generateSlug');
const {
  getTherapistEntitlements,
  ensureDefaultTierConfigs,
  canAccess,
} = require('../services/entitlementService');
const {
  captureLeadForTherapist,
  convertLeadToClient,
} = require('../services/leadDistributionService');
const { getRecentNotificationEvents } = require('../services/notificationService');

/**
 * GET /api/therapists/public
 * Lists public therapist profiles for discovery on the landing page.
 */
exports.listPublicTherapists = async (req, res, next) => {
  try {
    const therapists = await Therapist.find()
      .select('name slug credentials bio specializations languages experience_years location session_fee avatar_url')
      .sort({ createdAt: 1 })
      .lean();
    return res.json({ therapists });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/therapists/public/:slug
 * Public branded link profile payload (strictly public fields only).
 */
exports.getPublicProfileBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const therapist = await Therapist.findOne({ slug: slug.toLowerCase() })
      .select(
        'name slug credentials bio specializations languages experience_years location timezone avatar_url session_fee default_duration services intake_schema'
      )
      .lean();

    if (!therapist) {
      return res.status(404).json({ message: 'Therapist page not found' });
    }

    const packages = await Package.find({
      therapist_id: therapist._id,
      is_active: true,
    })
      .sort({ session_count: 1 })
      .lean();

    return res.json({ therapist, packages });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/therapists/profile
 */
exports.updateProfile = async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'credentials',
      'bio',
      'specializations',
      'languages',
      'experience_years',
      'location',
      'timezone',
      'avatar_url',
      'session_fee',
      'default_duration',
      'gstin',
      'services',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (req.body.slug) {
      updates.slug = await generateUniqueSlug(req.body.slug, req.user.id);
    }

    const therapist = await Therapist.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password_hash');

    return res.json({ therapist });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/therapists/intake-schema
 * Gated via custom_intake_builder entitlement.
 */
exports.updateIntakeSchema = async (req, res, next) => {
  try {
    const { intake_schema } = req.body;
    const therapist = await Therapist.findByIdAndUpdate(
      req.user.id,
      { $set: { intake_schema: Array.isArray(intake_schema) ? intake_schema : [] } },
      { new: true }
    ).select('-password_hash');

    return res.json({ intake_schema: therapist.intake_schema });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/therapists/entitlements
 * Returns evaluated feature entitlements, usage caps, and available tier configs.
 */
exports.getEntitlements = async (req, res, next) => {
  try {
    const data = await getTherapistEntitlements(req.user.id);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/therapists/subscription/switch
 * Switches the therapist's active SubscriptionTierConfig (config-driven).
 */
exports.switchSubscriptionTier = async (req, res, next) => {
  try {
    await ensureDefaultTierConfigs();
    const { tierId } = req.body;

    const targetTier = await SubscriptionTierConfig.findById(tierId);
    if (!targetTier || !targetTier.is_active) {
      return res.status(404).json({ message: 'Subscription tier configuration not found' });
    }

    await Therapist.findByIdAndUpdate(req.user.id, {
      $set: {
        subscription_tier_id: targetTier._id,
        subscription_status: 'active',
      },
    });

    const data = await getTherapistEntitlements(req.user.id);
    return res.json({
      message: `Switched plan to ${targetTier.name}`,
      ...data,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/therapists/public/:slug/leads
 */
exports.submitPublicLead = async (req, res, next) => {
  try {
    const { name, email, phone, concern } = req.body;
    if (!name || !email) {
      return res.status(400).json({ message: 'Name and email are required' });
    }
    const lead = await captureLeadForTherapist({
      slug: req.params.slug,
      name,
      email,
      phone,
      concern,
    });
    return res.status(201).json({ lead });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/therapists/leads
 */
exports.listLeads = async (req, res, next) => {
  try {
    const leads = await Lead.find({ therapist_id: req.user.id })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ leads });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/therapists/leads/:leadId/convert
 */
exports.convertLead = async (req, res, next) => {
  try {
    const access = await canAccess(req.user.id, 'active_client_cap');
    if (!access.allowed) {
      return res.status(403).json({
        code: 'FEATURE_GATED',
        featureKey: 'active_client_cap',
        message: access.reason,
        upgradeRequired: true,
        currentPlan: access.currentPlan,
      });
    }

    const result = await convertLeadToClient({
      leadId: req.params.leadId,
      therapistId: req.user.id,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/therapists/notifications
 */
exports.getNotificationEvents = async (req, res) => {
  return res.json({ events: getRecentNotificationEvents() });
};
