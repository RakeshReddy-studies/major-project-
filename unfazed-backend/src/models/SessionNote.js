const mongoose = require('mongoose');

const sessionNoteSchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    client_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    session_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      default: null,
    },
    // Critical security/compliance boundary: private notes are NEVER returned on client routes
    type: {
      type: String,
      enum: ['private', 'shared'],
      required: true,
      default: 'private',
      index: true,
    },
    format: {
      type: String,
      enum: ['freeform', 'soap', 'dap'],
      default: 'freeform',
    },
    title: { type: String, required: true, trim: true },
    content: { type: String, default: '' },
    structured_fields: {
      subjective: { type: String, default: '' },
      objective: { type: String, default: '' },
      data: { type: String, default: '' },
      assessment: { type: String, default: '' },
      plan: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SessionNote', sessionNoteSchema);
