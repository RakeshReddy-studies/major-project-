const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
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
    sender_role: {
      type: String,
      enum: ['therapist', 'client'],
      required: true,
    },
    sender_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    content: { type: String, required: true, trim: true },
    read_at: { type: Date, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ therapist_id: 1, client_id: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
