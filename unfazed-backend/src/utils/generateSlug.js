const Therapist = require('../models/Therapist');

/**
 * Generates a URL-safe unique slug for a therapist's branded link (e.g. unfazed.in/dr-sharma).
 * Appends an incrementing numeric suffix if the base slug is already taken.
 */
const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'therapist';

const generateUniqueSlug = async (rawInput, excludeTherapistId = null) => {
  const baseSlug = slugify(rawInput);
  let candidate = baseSlug;
  let counter = 1;

  while (true) {
    const query = { slug: candidate };
    if (excludeTherapistId) {
      query._id = { $ne: excludeTherapistId };
    }
    const existing = await Therapist.findOne(query).select('_id').lean();
    if (!existing) {
      return candidate;
    }
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
};

module.exports = { slugify, generateUniqueSlug };
