require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const Availability = require('../models/Availability');
const Package = require('../models/Package');
const ClientPackage = require('../models/ClientPackage');
const Session = require('../models/Session');
const SessionNote = require('../models/SessionNote');
const Payment = require('../models/Payment');
const Lead = require('../models/Lead');
const Message = require('../models/Message');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const { ensureDefaultTierConfigs } = require('../services/entitlementService');

async function seed() {
  await connectDB();
  await ensureDefaultTierConfigs();

  const starterTier = await SubscriptionTierConfig.findOne({ tier_key: 'starter' });
  const growthTier = await SubscriptionTierConfig.findOne({ tier_key: 'growth' });
  const scaleTier = await SubscriptionTierConfig.findOne({ tier_key: 'scale' });

  // Clear existing demo data for clean re-seeding
  await Promise.all([
    Therapist.deleteMany({}),
    Client.deleteMany({}),
    Availability.deleteMany({}),
    Package.deleteMany({}),
    ClientPackage.deleteMany({}),
    Session.deleteMany({}),
    SessionNote.deleteMany({}),
    Payment.deleteMany({}),
    Lead.deleteMany({}),
    Message.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const drSharma = await Therapist.create({
    email: 'dr.sharma@unfazed.in',
    password_hash: passwordHash,
    name: 'Dr. Ananya Sharma',
    slug: 'dr-sharma',
    credentials: 'M.Phil Clinical Psychology (NIMHANS)',
    bio: 'I work with young adults and working professionals navigating anxiety, burnout, attachment patterns, and life transitions using CBT and trauma-informed relational therapy.',
    specializations: ['Anxiety & Burnout', 'CBT', 'Trauma-Informed Care', 'Relationships'],
    languages: ['English', 'Hindi', 'Kannada'],
    experience_years: 8,
    location: 'Bengaluru, India',
    timezone: 'Asia/Kolkata',
    session_fee: 1800,
    default_duration: 60,
    gstin: '29ABCDE1234F1Z5',
    subscription_tier_id: scaleTier._id,
    services: [
      {
        title: 'Individual Therapy Session',
        description: 'Deep 60-minute 1-on-1 counseling session tailored to your goals.',
        duration_minutes: 60,
        price: 1800,
        mode: 'video',
      },
      {
        title: 'Initial Discovery Call',
        description: '30-minute consultation to map your concerns and therapy plan.',
        duration_minutes: 30,
        price: 900,
        mode: 'video',
      },
      {
        title: 'Extended Intensive Session',
        description: '90-minute deep-dive trauma or couples processing session.',
        duration_minutes: 90,
        price: 2600,
        mode: 'video',
      },
    ],
  });

  const rohan = await Therapist.create({
    email: 'rohan@unfazed.in',
    password_hash: passwordHash,
    name: 'Rohan Kulkarni',
    slug: 'rohan-kulkarni',
    credentials: 'M.A. Counseling Psychology',
    bio: 'Supporting students and early-career professionals with mindfulness-based stress reduction and career clarity.',
    specializations: ['Stress Management', 'Career Transitions', 'Mindfulness'],
    languages: ['English', 'Hindi', 'Marathi'],
    experience_years: 4,
    location: 'Pune, India',
    timezone: 'Asia/Kolkata',
    session_fee: 1200,
    default_duration: 60,
    subscription_tier_id: starterTier._id,
    services: [
      {
        title: 'Individual Counseling',
        description: '60-minute supportive video session.',
        duration_minutes: 60,
        price: 1200,
        mode: 'video',
      },
    ],
  });

  await Availability.create([
    { therapist_id: drSharma._id, buffer_minutes: 15, allowed_durations: [30, 45, 60, 90] },
    { therapist_id: rohan._id, buffer_minutes: 10, allowed_durations: [30, 60] },
  ]);

  const [pkg3, pkg6, pkg12] = await Package.create([
    {
      therapist_id: drSharma._id,
      name: '3-Session Clarity Starter',
      session_count: 3,
      per_session_rate: 1650,
      total_price: 4950,
      discount_percent: 8,
      validity_days: 60,
    },
    {
      therapist_id: drSharma._id,
      name: '6-Session Momentum Bundle',
      session_count: 6,
      per_session_rate: 1550,
      total_price: 9300,
      discount_percent: 14,
      validity_days: 120,
    },
    {
      therapist_id: drSharma._id,
      name: '12-Session Deep Care Plan',
      session_count: 12,
      per_session_rate: 1450,
      total_price: 17400,
      discount_percent: 19,
      validity_days: 180,
    },
  ]);

  const [aarav, meera, kabir] = await Client.create([
    {
      therapist_id: drSharma._id,
      name: 'Aarav Mehta',
      email: 'aarav@client.in',
      phone: '+91 98765 11223',
      password_hash: passwordHash,
      status: 'active',
      tags: ['Anxiety', 'CBT', 'Evening-Slot'],
      last_session_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      intake: {
        completed: true,
        completed_at: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
        demographics: { age: 27, gender: 'Male', city: 'Bengaluru', timezone: 'Asia/Kolkata' },
        presenting_concern: 'Work-related burnout and Sunday evening anxiety.',
        therapy_history: 'First time in therapy.',
        goals: 'Build sustainable work boundaries and sleep hygiene.',
      },
      consent: {
        accepted: true,
        timestamp: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
        ip_address: '127.0.0.1',
        signature_name: 'Aarav Mehta',
        consent_version: 'v1.0',
      },
    },
    {
      therapist_id: drSharma._id,
      name: 'Meera Nair',
      email: 'meera@client.in',
      phone: '+91 98200 44556',
      password_hash: passwordHash,
      status: 'active',
      tags: ['Relationships', 'Mindfulness'],
      last_session_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      intake: {
        completed: true,
        completed_at: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
        demographics: { age: 31, gender: 'Female', city: 'Mumbai', timezone: 'Asia/Kolkata' },
        presenting_concern: 'Navigating interpersonal boundaries with family.',
        goals: 'Assertive communication without guilt.',
      },
      consent: {
        accepted: true,
        timestamp: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
        ip_address: '127.0.0.1',
        signature_name: 'Meera Nair',
        consent_version: 'v1.0',
      },
    },
    {
      therapist_id: drSharma._id,
      name: 'Kabir Verma',
      email: 'kabir@client.in',
      phone: '+91 98111 77889',
      status: 'onboarding',
      tags: ['Onboarding'],
    },
  ]);

  const aaravPkg = await ClientPackage.create({
    therapist_id: drSharma._id,
    client_id: aarav._id,
    package_id: pkg6._id,
    package_name: pkg6.name,
    total_sessions: 6,
    remaining_sessions: 4,
    per_session_rate: pkg6.per_session_rate,
    expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    status: 'active',
  });

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const [s1, s2, s3, s4] = await Session.create([
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      start_time: new Date(now - 30 * day),
      end_time: new Date(now - 30 * day + 60 * 60 * 1000),
      duration_minutes: 60,
      service_title: 'Individual Therapy Session',
      status: 'completed',
      payment_status: 'paid',
      amount: 1800,
    },
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      start_time: new Date(now - 5 * day),
      end_time: new Date(now - 5 * day + 60 * 60 * 1000),
      duration_minutes: 60,
      service_title: 'Individual Therapy Session',
      status: 'completed',
      payment_status: 'package_credit',
      client_package_id: aaravPkg._id,
      amount: 1550,
    },
    {
      therapist_id: drSharma._id,
      client_id: meera._id,
      start_time: new Date(now - 12 * day),
      end_time: new Date(now - 12 * day + 60 * 60 * 1000),
      duration_minutes: 60,
      service_title: 'Individual Therapy Session',
      status: 'no_show',
      payment_status: 'paid',
      amount: 1800,
    },
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      start_time: new Date(now + 2 * day),
      end_time: new Date(now + 2 * day + 60 * 60 * 1000),
      duration_minutes: 60,
      service_title: 'Individual Therapy Session',
      meeting_link: 'https://meet.unfazed.in/dr-sharma-aarav',
      status: 'scheduled',
      payment_status: 'package_credit',
      client_package_id: aaravPkg._id,
      amount: 1550,
    },
  ]);

  await Payment.create([
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      session_id: s1._id,
      purpose: 'session',
      amount: 1800,
      gst_rate: 0.18,
      gst_amount: 324,
      total_amount: 2124,
      platform_fee: 54,
      net_amount: 2070,
      gateway_order_id: 'order_seed_001',
      gateway_transaction_id: 'pay_seed_001',
      invoice_number: 'INV-2026-100101',
      status: 'paid',
      paid_at: new Date(now - 31 * day),
      webhook_verified: true,
      metadata: { description: 'Individual Therapy Session (60 min)' },
    },
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      package_id: pkg6._id,
      client_package_id: aaravPkg._id,
      purpose: 'package',
      amount: 9300,
      gst_rate: 0.18,
      gst_amount: 1674,
      total_amount: 10974,
      platform_fee: 139.5,
      net_amount: 10834.5,
      gateway_order_id: 'order_seed_002',
      gateway_transaction_id: 'pay_seed_002',
      invoice_number: 'INV-2026-100102',
      status: 'paid',
      paid_at: new Date(now - 10 * day),
      webhook_verified: true,
      metadata: { description: '6-Session Momentum Bundle' },
    },
    {
      therapist_id: drSharma._id,
      client_id: meera._id,
      session_id: s3._id,
      purpose: 'session',
      amount: 1800,
      gst_rate: 0.18,
      gst_amount: 324,
      total_amount: 2124,
      platform_fee: 27,
      net_amount: 2097,
      gateway_order_id: 'order_seed_003',
      gateway_transaction_id: 'pay_seed_003',
      invoice_number: 'INV-2026-100103',
      status: 'paid',
      paid_at: new Date(now - 13 * day),
      webhook_verified: true,
      metadata: { description: 'Individual Therapy Session (60 min)' },
    },
  ]);

  // Private & Shared clinical notes
  await SessionNote.create([
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      session_id: s2._id,
      type: 'private',
      format: 'soap',
      title: 'Session 2 — Clinical Formulation (Private)',
      structured_fields: {
        subjective: 'Client reported heightened Sunday evening rumination around sprint deadlines.',
        objective: 'Alert, engaged, mild restlessness when discussing manager feedback.',
        assessment: 'Cognitive distortion: catastrophizing & perfectionistic over-responsibility.',
        plan: 'Introduce thought-record worksheet and boundary script in next session.',
      },
    },
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      session_id: s2._id,
      type: 'shared',
      format: 'freeform',
      title: 'Session 2 — Weekly Reflection & Grounding Homework',
      content:
        '<p>Great work identifying your burnout triggers today. Practice the <strong>5-4-3-2-1 grounding exercise</strong> before logging off work each evening, and note 2 boundary wins before our next session.</p>',
    },
  ]);

  await Lead.create([
    {
      therapist_id: drSharma._id,
      name: 'Priya Menon',
      email: 'priya.m@example.com',
      phone: '+91 99001 22334',
      concern: 'Looking for weekend availability for stress and sleep support.',
      status: 'new',
    },
  ]);

  await Message.create([
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      sender_role: 'client',
      sender_id: aarav._id,
      content: 'Hi Dr. Sharma, I tried the evening wind-down routine and it really helped!',
      read_at: new Date(),
    },
    {
      therapist_id: drSharma._id,
      client_id: aarav._id,
      sender_role: 'therapist',
      sender_id: drSharma._id,
      content: 'Wonderful to hear, Aarav! We will build on that during Thursday’s session.',
    },
  ]);

  console.log('Seed completed successfully!');
  console.log('-----------------------------------------');
  console.log('Therapist (Scale tier): dr.sharma@unfazed.in / Password123!  (slug: dr-sharma)');
  console.log('Therapist (Starter tier): rohan@unfazed.in / Password123!  (slug: rohan-kulkarni)');
  console.log('Client (Dr. Sharma): aarav@client.in / Password123!');
  console.log('Client (Dr. Sharma): meera@client.in / Password123!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
