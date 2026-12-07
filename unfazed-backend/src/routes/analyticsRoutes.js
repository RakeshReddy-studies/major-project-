const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect, requireRole } = require('../middleware/authMiddleware');
const { requireEntitlement } = require('../middleware/entitlementMiddleware');

const router = express.Router();

router.get('/overview', protect, requireRole('therapist'), analyticsController.getOverviewAnalytics);
router.get(
  '/advanced',
  protect,
  requireRole('therapist'),
  requireEntitlement('advanced_analytics'),
  analyticsController.getAdvancedAnalytics
);

module.exports = router;
