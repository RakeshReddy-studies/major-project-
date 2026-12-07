const Client = require('../models/Client');
const Session = require('../models/Session');
const Payment = require('../models/Payment');
const SessionNote = require('../models/SessionNote');
const ClientPackage = require('../models/ClientPackage');
const Message = require('../models/Message');
const Therapist = require('../models/Therapist');

/**
 * GET /api/clients
 * Sortable & filterable CRM list for the logged-in therapist.
 */
exports.listClients = async (req, res, next) => {
  try {
    const { search = '', status = '', tag = '', sortBy = 'createdAt', sortDir = 'desc' } =
      req.query;

    const filter = { therapist_id: req.user.id };
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (tag) {
      filter.tags = tag;
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    const allowedSortFields = ['name', 'last_session_at', 'status', 'createdAt'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sortOrder = sortDir === 'asc' ? 1 : -1;

    const clients = await Client.find(filter)
      .select('-password_hash')
      .sort({ [sortField]: sortOrder })
      .lean();

    return res.json({ clients });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/clients
 * Protected by requireEntitlement('active_client_cap').
 */
exports.createClient = async (req, res, next) => {
  try {
    const { name, email, phone, status, tags } = req.body;
    if (!name || !email) {
      return res.status(400).json({ message: 'Client name and email are required' });
    }

    const client = await Client.create({
      therapist_id: req.user.id,
      name,
      email: email.toLowerCase(),
      phone: phone || '',
      status: status || 'onboarding',
      tags: Array.isArray(tags) ? tags : [],
    });

    const sanitized = client.toObject();
    delete sanitized.password_hash;

    return res.status(201).json({ client: sanitized });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/clients/:id
 * Aggregates client profile, session history, payment history, notes, and active packages.
 */
exports.getClientDetail = async (req, res, next) => {
  try {
    const client = await Client.findOne({
      _id: req.params.id,
      therapist_id: req.user.id,
    })
      .select('-password_hash')
      .lean();

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const [sessions, payments, notes, packages] = await Promise.all([
      Session.find({ therapist_id: req.user.id, client_id: client._id })
        .sort({ start_time: -1 })
        .lean(),
      Payment.find({ therapist_id: req.user.id, client_id: client._id })
        .sort({ createdAt: -1 })
        .lean(),
      SessionNote.find({ therapist_id: req.user.id, client_id: client._id })
        .sort({ createdAt: -1 })
        .lean(),
      ClientPackage.find({ therapist_id: req.user.id, client_id: client._id })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.json({ client, sessions, payments, notes, packages });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/clients/:id
 */
exports.updateClient = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.phone !== undefined) updates.phone = req.body.phone;
    if (req.body.status !== undefined) updates.status = req.body.status;
    if (req.body.tags !== undefined) updates.tags = req.body.tags;

    const client = await Client.findOneAndUpdate(
      { _id: req.params.id, therapist_id: req.user.id },
      { $set: updates },
      { new: true }
    )
      .select('-password_hash')
      .lean();

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    return res.json({ client });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/clients/portal/intake
 * Client submits intake form and auditable digital consent record.
 */
exports.submitIntakeAndConsent = async (req, res, next) => {
  try {
    const {
      demographics = {},
      presenting_concern = '',
      therapy_history = '',
      goals = '',
      custom_responses = {},
      consent_accepted,
      signature_name = '',
    } = req.body;

    if (!consent_accepted) {
      return res.status(400).json({ message: 'Digital consent acceptance is required' });
    }

    const client = await Client.findById(req.user.id);
    if (!client) {
      return res.status(404).json({ message: 'Client record not found' });
    }

    client.intake = {
      completed: true,
      completed_at: new Date(),
      demographics,
      presenting_concern,
      therapy_history,
      goals,
      custom_responses,
    };

    client.consent = {
      accepted: true,
      timestamp: new Date(),
      ip_address: req.ip || req.headers['x-forwarded-for'] || 'unknown',
      signature_name: signature_name || client.name,
      consent_version: 'v1.0',
    };

    if (client.status === 'onboarding') {
      client.status = 'active';
    }

    await client.save();
    const result = client.toObject();
    delete result.password_hash;

    return res.json({ client: result });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/clients/portal/overview
 * Client portal overview: sessions, shared notes ONLY, packages, payments, intake status.
 */
exports.getClientPortalOverview = async (req, res, next) => {
  try {
    const client = await Client.findById(req.user.id)
      .select('-password_hash')
      .lean();

    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const [therapist, sessions, sharedNotes, packages, payments] = await Promise.all([
      Therapist.findById(client.therapist_id)
        .select('name slug credentials avatar_url timezone location intake_schema')
        .lean(),
      Session.find({ client_id: client._id }).sort({ start_time: -1 }).lean(),
      // CRITICAL: API-level enforcement of shared-only notes on client routes
      SessionNote.find({ client_id: client._id, type: 'shared' })
        .select('title format content structured_fields session_id createdAt updatedAt type')
        .sort({ createdAt: -1 })
        .lean(),
      ClientPackage.find({ client_id: client._id }).sort({ createdAt: -1 }).lean(),
      Payment.find({ client_id: client._id }).sort({ createdAt: -1 }).lean(),
    ]);

    return res.json({
      client,
      therapist,
      sessions,
      sharedNotes,
      packages,
      payments,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/clients/messages/:peerId
 * Fetches persistent chat messages between therapist and client.
 */
exports.getChatMessages = async (req, res, next) => {
  try {
    const therapistId =
      req.user.role === 'therapist' ? req.user.id : req.user.therapist_id;
    const clientId =
      req.user.role === 'client' ? req.user.id : req.params.peerId;

    const messages = await Message.find({
      therapist_id: therapistId,
      client_id: clientId,
    })
      .sort({ createdAt: 1 })
      .lean();

    return res.json({ messages });
  } catch (err) {
    return next(err);
  }
};
