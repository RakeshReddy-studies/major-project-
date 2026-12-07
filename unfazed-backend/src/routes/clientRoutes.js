const express = require('express');
const clientController = require('../controllers/clientController');
const { protect, requireRole } = require('../middleware/authMiddleware');
const { requireEntitlement } = require('../middleware/entitlementMiddleware');

const router = express.Router();

// Client Portal routes (logged-in client)
router.get('/portal/overview', protect, requireRole('client'), clientController.getClientPortalOverview);
router.post('/portal/intake', protect, requireRole('client'), clientController.submitIntakeAndConsent);

// Shared chat message history (both therapist & client)
router.get('/messages/:peerId', protect, clientController.getChatMessages);

// Therapist CRM routes
router.get('/', protect, requireRole('therapist'), clientController.listClients);
router.post(
  '/',
  protect,
  requireRole('therapist'),
  requireEntitlement('active_client_cap'),
  clientController.createClient
);
router.get('/:id', protect, requireRole('therapist'), clientController.getClientDetail);
router.patch('/:id', protect, requireRole('therapist'), clientController.updateClient);

module.exports = router;
