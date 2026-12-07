const express = require('express');
const noteController = require('../controllers/noteController');
const { protect, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

// Therapist routes (private + shared clinical notes)
router.get('/therapist', protect, requireRole('therapist'), noteController.listTherapistNotes);
router.post('/', protect, requireRole('therapist'), noteController.createNote);
router.patch('/:id', protect, requireRole('therapist'), noteController.updateNote);
router.delete('/:id', protect, requireRole('therapist'), noteController.deleteNote);

// Client-facing route — strictly returns ONLY shared notes
router.get('/client', protect, requireRole('client'), noteController.listClientSharedNotes);

module.exports = router;
