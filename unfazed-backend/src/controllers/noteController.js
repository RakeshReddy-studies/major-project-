const SessionNote = require('../models/SessionNote');
const Client = require('../models/Client');
const { canAccess } = require('../services/entitlementService');

/**
 * Serializer for client-facing routes.
 * Enforces at the API/serializer level that private notes can NEVER be returned to a client.
 */
function serializeClientNote(note) {
  if (!note || note.type !== 'shared') {
    return null;
  }
  return {
    _id: note._id,
    session_id: note.session_id,
    type: 'shared',
    format: note.format,
    title: note.title,
    content: note.content,
    structured_fields: note.structured_fields,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

/**
 * GET /api/notes/therapist
 * Therapist-only route: returns both private and shared notes for their clients.
 */
exports.listTherapistNotes = async (req, res, next) => {
  try {
    const { client_id, type, format } = req.query;
    const filter = { therapist_id: req.user.id };

    if (client_id) filter.client_id = client_id;
    if (type && ['private', 'shared'].includes(type)) filter.type = type;
    if (format && ['freeform', 'soap', 'dap'].includes(format)) filter.format = format;

    const notes = await SessionNote.find(filter)
      .populate('client_id', 'name email')
      .populate('session_id', 'start_time service_title')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ notes });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/notes
 * Creates a private or shared clinical note.
 * Structured templates (SOAP / DAP) are gated via EntitlementService.canAccess.
 */
exports.createNote = async (req, res, next) => {
  try {
    const {
      client_id,
      session_id = null,
      type = 'private',
      format = 'freeform',
      title,
      content = '',
      structured_fields = {},
    } = req.body;

    if (!client_id || !title) {
      return res.status(400).json({ message: 'client_id and title are required' });
    }

    const client = await Client.findOne({
      _id: client_id,
      therapist_id: req.user.id,
    }).lean();
    if (!client) {
      return res.status(404).json({ message: 'Client not found in your practice' });
    }

    if (format !== 'freeform') {
      const access = await canAccess(req.user.id, 'structured_notes');
      if (!access.allowed) {
        return res.status(403).json({
          code: 'FEATURE_GATED',
          featureKey: 'structured_notes',
          message: access.reason,
          upgradeRequired: true,
          currentPlan: access.currentPlan,
        });
      }
    }

    const note = await SessionNote.create({
      therapist_id: req.user.id,
      client_id,
      session_id,
      type: type === 'shared' ? 'shared' : 'private',
      format,
      title,
      content,
      structured_fields,
    });

    const populated = await SessionNote.findById(note._id)
      .populate('client_id', 'name email')
      .lean();

    return res.status(201).json({ note: populated });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/notes/:id
 */
exports.updateNote = async (req, res, next) => {
  try {
    const { type, format, title, content, structured_fields } = req.body;

    if (format && format !== 'freeform') {
      const access = await canAccess(req.user.id, 'structured_notes');
      if (!access.allowed) {
        return res.status(403).json({
          code: 'FEATURE_GATED',
          featureKey: 'structured_notes',
          message: access.reason,
          upgradeRequired: true,
          currentPlan: access.currentPlan,
        });
      }
    }

    const updates = {};
    if (type !== undefined) updates.type = type === 'shared' ? 'shared' : 'private';
    if (format !== undefined) updates.format = format;
    if (title !== undefined) updates.title = title;
    if (content !== undefined) updates.content = content;
    if (structured_fields !== undefined) updates.structured_fields = structured_fields;

    const note = await SessionNote.findOneAndUpdate(
      { _id: req.params.id, therapist_id: req.user.id },
      { $set: updates },
      { new: true }
    )
      .populate('client_id', 'name email')
      .lean();

    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    return res.json({ note });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/notes/:id
 */
exports.deleteNote = async (req, res, next) => {
  try {
    const deleted = await SessionNote.findOneAndDelete({
      _id: req.params.id,
      therapist_id: req.user.id,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Note not found' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/notes/client
 * Client-facing route: enforces type === 'shared' at query AND serializer layers.
 * Private clinical notes are NEVER returned here.
 */
exports.listClientSharedNotes = async (req, res, next) => {
  try {
    const rawNotes = await SessionNote.find({
      client_id: req.user.id,
      type: 'shared',
    })
      .sort({ createdAt: -1 })
      .lean();

    const notes = rawNotes.map(serializeClientNote).filter(Boolean);
    return res.json({ notes });
  } catch (err) {
    return next(err);
  }
};
