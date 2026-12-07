const Lead = require('../models/Lead');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');

/**
 * Handles client acquisition lead capture from branded therapist links
 * and optional lead-to-client conversion.
 */
async function captureLeadForTherapist({ slug, name, email, phone, concern }) {
  const therapist = await Therapist.findOne({ slug }).lean();
  if (!therapist) {
    const err = new Error('Therapist not found for branded link');
    err.statusCode = 404;
    throw err;
  }

  const lead = await Lead.create({
    therapist_id: therapist._id,
    name,
    email,
    phone: phone || '',
    concern: concern || '',
    source: 'branded_link',
    assigned_by_rule: 'direct_slug',
  });

  return lead;
}

async function convertLeadToClient({ leadId, therapistId }) {
  const lead = await Lead.findOne({ _id: leadId, therapist_id: therapistId });
  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }

  let client = await Client.findOne({
    therapist_id: therapistId,
    email: lead.email,
  });

  if (!client) {
    client = await Client.create({
      therapist_id: therapistId,
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      status: 'onboarding',
      tags: ['lead-converted'],
      intake: {
        presenting_concern: lead.concern || '',
      },
    });
  }

  lead.status = 'converted';
  await lead.save();

  return { lead, client };
}

module.exports = {
  captureLeadForTherapist,
  convertLeadToClient,
};
