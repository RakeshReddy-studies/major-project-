const express = require('express');
const paymentController = require('../controllers/paymentController');
const { protect, requireRole } = require('../middleware/authMiddleware');
const { requireEntitlement } = require('../middleware/entitlementMiddleware');

const router = express.Router();

// Razorpay server-to-server webhook (no JWT; verified via HMAC signature)
router.post('/webhook', paymentController.handleWebhook);

// Orders & verification
router.post('/create-order', protect, paymentController.createOrder);
router.post('/verify', protect, paymentController.verifyPayment);

// Payments & GST PDF invoices
router.get('/', protect, paymentController.listPayments);
router.get('/:id/invoice', protect, paymentController.downloadInvoice);

// Session Packages (3 / 6 / 12)
router.get('/packages', protect, paymentController.listPackages);
router.post(
  '/packages',
  protect,
  requireRole('therapist'),
  requireEntitlement('packages_enabled'),
  paymentController.createPackage
);
router.delete(
  '/packages/:id',
  protect,
  requireRole('therapist'),
  paymentController.deletePackage
);

module.exports = router;
