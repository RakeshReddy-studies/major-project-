const { canAccess } = require('../services/entitlementService');

/**
 * Centralized tier-gate middleware.
 * Every gated route passes through EntitlementService.canAccess(therapistId, featureKey).
 */
const requireEntitlement = (featureKey) => async (req, res, next) => {
  try {
    const therapistId =
      req.user?.role === 'therapist' ? req.user.id : req.user?.therapist_id;

    if (!therapistId) {
      return res.status(401).json({ message: 'Therapist context missing' });
    }

    const result = await canAccess(therapistId, featureKey);
    if (!result.allowed) {
      return res.status(403).json({
        code: 'FEATURE_GATED',
        featureKey,
        message: result.reason || 'Upgrade your subscription plan to access this feature.',
        upgradeRequired: true,
        currentPlan: result.currentPlan,
        cap: result.cap,
        currentUsage: result.currentUsage,
      });
    }

    req.entitlement = result;
    return next();
  } catch (err) {
    return next(err);
  }
};

module.exports = { requireEntitlement };
