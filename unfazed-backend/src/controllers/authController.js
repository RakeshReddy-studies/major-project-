const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const Availability = require('../models/Availability');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const { generateUniqueSlug } = require('../utils/generateSlug');
const { ensureDefaultTierConfigs } = require('../services/entitlementService');

const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

/**
 * POST /api/auth/therapist/register
 */
exports.registerTherapist = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation error', errors: errors.array() });
    }

    const { name, email, password, bio, specializations, languages, credentials, session_fee } =
      req.body;

    const existing = await Therapist.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    await ensureDefaultTierConfigs();
    const defaultTier = await SubscriptionTierConfig.findOne({ is_active: true }).sort({
      sort_order: 1,
    });

    const password_hash = await bcrypt.hash(password, 10);
    const slug = await generateUniqueSlug(name);

    const therapist = await Therapist.create({
      name,
      email: email.toLowerCase(),
      password_hash,
      slug,
      credentials: credentials || 'Counseling Psychologist',
      bio: bio || 'Helping clients build emotional resilience and clarity.',
      specializations: Array.isArray(specializations)
        ? specializations
        : ['Anxiety & Stress', 'CBT'],
      languages: Array.isArray(languages) ? languages : ['English', 'Hindi'],
      session_fee: Number(session_fee) || 1500,
      services: [
        {
          title: 'Individual Therapy Session',
          description: '1-on-1 confidential online or in-person counseling session.',
          duration_minutes: 60,
          price: Number(session_fee) || 1500,
          mode: 'video',
        },
        {
          title: 'Initial Discovery Consultation',
          description: 'Focused 30-minute intake & therapy goal alignment call.',
          duration_minutes: 30,
          price: Math.round((Number(session_fee) || 1500) * 0.5),
          mode: 'video',
        },
      ],
      subscription_tier_id: defaultTier ? defaultTier._id : null,
    });

    await Availability.create({ therapist_id: therapist._id });

    const token = signToken({ id: therapist._id, role: 'therapist', email: therapist.email });

    return res.status(201).json({
      token,
      user: {
        id: therapist._id,
        role: 'therapist',
        name: therapist.name,
        email: therapist.email,
        slug: therapist.slug,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/therapist/login
 */
exports.loginTherapist = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation error', errors: errors.array() });
    }

    const { email, password } = req.body;
    const therapist = await Therapist.findOne({ email: email.toLowerCase() }).select(
      '+password_hash'
    );

    if (!therapist) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, therapist.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken({ id: therapist._id, role: 'therapist', email: therapist.email });

    return res.json({
      token,
      user: {
        id: therapist._id,
        role: 'therapist',
        name: therapist.name,
        email: therapist.email,
        slug: therapist.slug,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/client/register
 * Registers or claims a client portal password under a specific therapist slug.
 */
exports.registerClient = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation error', errors: errors.array() });
    }

    const { therapistSlug, name, email, phone, password } = req.body;
    const therapist = await Therapist.findOne({ slug: therapistSlug });
    if (!therapist) {
      return res.status(404).json({ message: 'Therapist not found' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    let client = await Client.findOne({
      therapist_id: therapist._id,
      email: email.toLowerCase(),
    }).select('+password_hash');

    if (client && client.password_hash) {
      return res.status(409).json({ message: 'Client account already exists. Please sign in.' });
    }

    if (client) {
      client.name = name || client.name;
      client.phone = phone || client.phone;
      client.password_hash = password_hash;
      await client.save();
    } else {
      client = await Client.create({
        therapist_id: therapist._id,
        name,
        email: email.toLowerCase(),
        phone: phone || '',
        password_hash,
        status: 'onboarding',
      });
    }

    const token = signToken({
      id: client._id,
      role: 'client',
      email: client.email,
      therapist_id: therapist._id,
    });

    return res.status(201).json({
      token,
      user: {
        id: client._id,
        role: 'client',
        name: client.name,
        email: client.email,
        therapist_id: therapist._id,
        therapist_slug: therapist.slug,
        therapist_name: therapist.name,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/client/login
 */
exports.loginClient = async (req, res, next) => {
  try {
    const { therapistSlug, email, password } = req.body;
    let query = { email: String(email || '').toLowerCase() };

    if (therapistSlug) {
      const therapist = await Therapist.findOne({ slug: therapistSlug }).lean();
      if (!therapist) {
        return res.status(404).json({ message: 'Therapist not found' });
      }
      query.therapist_id = therapist._id;
    }

    const client = await Client.findOne(query)
      .select('+password_hash')
      .populate('therapist_id', 'name slug');

    if (!client || !client.password_hash) {
      return res.status(401).json({ message: 'Invalid client credentials' });
    }

    const valid = await bcrypt.compare(password, client.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid client credentials' });
    }

    const token = signToken({
      id: client._id,
      role: 'client',
      email: client.email,
      therapist_id: client.therapist_id._id,
    });

    return res.json({
      token,
      user: {
        id: client._id,
        role: 'client',
        name: client.name,
        email: client.email,
        therapist_id: client.therapist_id._id,
        therapist_slug: client.therapist_id.slug,
        therapist_name: client.therapist_id.name,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/auth/me
 */
exports.getMe = async (req, res, next) => {
  try {
    if (req.user.role === 'therapist') {
      const therapist = await Therapist.findById(req.user.id)
        .select('-password_hash')
        .populate('subscription_tier_id', 'tier_key name')
        .lean();
      return res.json({ role: 'therapist', profile: therapist });
    }

    const client = await Client.findById(req.user.id)
      .select('-password_hash')
      .populate('therapist_id', 'name slug credentials avatar_url')
      .lean();
    return res.json({ role: 'client', profile: client });
  } catch (err) {
    return next(err);
  }
};
