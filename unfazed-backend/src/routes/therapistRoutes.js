const express = require('express');
const therapistController = require('../controllers/therapistController');
const { protect, requireRole } = require('../middleware/authMiddleware');
const { requireEntitlement } = require('../middleware/entitlementMiddleware');

const router = express.Router();

// Public branded link routes
router.get('/public', therapistController.listPublicTherapists);
router.get('/public/:slug', therapistController.getPublicProfileBySlug);
router.post('/public/:slug/leads', therapistController.submitPublicLead);

// Authenticated therapist routes
router.put('/profile', protect, requireRole('therapist'), therapistController.updateProfile);
router.put(
  '/intake-schema',
  protect,
  requireRole('therapist'),
  requireEntitlement('custom_intake_builder'),
  therapistController.updateIntakeSchema
);
router.get('/entitlements', protect, requireRole('therapist'), therapistController.getEntitlements);
router.post(
  '/subscription/switch',
  protect,
  requireRole('therapist'),
  therapistController.switchSubscriptionTier
);
router.get('/leads', protect, requireRole('therapist'), therapistController.listLeads);
router.post(
  '/leads/:leadId/convert',
  protect,
  requireRole('therapist'),
  therapistController.convertLead
);
router.get(
  '/notifications',
  protect,
  requireRole('therapist'),
  therapistController.getNotificationEvents
);

module.exports = router;
