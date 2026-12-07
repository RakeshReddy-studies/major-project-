const jwt = require('jsonwebtoken');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');

/**
 * Verifies Bearer JWT token and attaches req.user = { id, role, email, therapist_id }.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role === 'therapist') {
      const therapist = await Therapist.findById(decoded.id).select('-password_hash').lean();
      if (!therapist) {
        return res.status(401).json({ message: 'Therapist account no longer exists' });
      }
      req.user = {
        id: String(therapist._id),
        role: 'therapist',
        email: therapist.email,
        name: therapist.name,
        slug: therapist.slug,
      };
      return next();
    }

    if (decoded.role === 'client') {
      const client = await Client.findById(decoded.id).select('-password_hash').lean();
      if (!client) {
        return res.status(401).json({ message: 'Client account no longer exists' });
      }
      req.user = {
        id: String(client._id),
        role: 'client',
        email: client.email,
        name: client.name,
        therapist_id: String(client.therapist_id),
      };
      return next();
    }

    return res.status(401).json({ message: 'Invalid token role' });
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden for your account role' });
  }
  return next();
};

module.exports = { protect, requireRole };
