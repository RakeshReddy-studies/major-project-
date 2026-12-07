const express = require('express');
const schedulingController = require('../controllers/schedulingController');
const { protect, requireRole } = require('../middleware/authMiddleware');
const { requireEntitlement } = require('../middleware/entitlementMiddleware');

const router = express.Router();

// Public booking & slot availability routes
router.get('/public/:slug/slots', schedulingController.getAvailableSlots);
router.post('/public/:slug/book', schedulingController.bookSession);
router.post('/public/:slug/waitlist', schedulingController.joinWaitlist);

// Therapist availability management
router.get(
  '/availability',
  protect,
  requireRole('therapist'),
  schedulingController.getAvailability
);
router.put(
  '/availability',
  protect,
  requireRole('therapist'),
  schedulingController.updateAvailability
);

// Sessions & Waitlist
router.get('/sessions', protect, schedulingController.listSessions);
router.patch(
  '/sessions/:id/status',
  protect,
  requireRole('therapist'),
  schedulingController.updateSessionStatus
);
router.post(
  '/sessions/send-reminders',
  protect,
  requireRole('therapist'),
  schedulingController.trigger24hReminders
);
router.get(
  '/waitlist',
  protect,
  requireRole('therapist'),
  requireEntitlement('waitlist_enabled'),
  schedulingController.listWaitlist
);

module.exports = router;
