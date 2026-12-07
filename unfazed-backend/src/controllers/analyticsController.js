const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const Client = require('../models/Client');

/**
 * GET /api/analytics/overview
 * Uses MongoDB Aggregation Pipelines ($match, $group, $project, $sort) — no client-side math.
 */
exports.getOverviewAnalytics = async (req, res, next) => {
  try {
    const therapistObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [revenueSummary, revenueTrend, clientBreakdown, sessionMetrics] = await Promise.all([
      // 1. Aggregate total gross, platform fees, net revenue
      Payment.aggregate([
        { $match: { therapist_id: therapistObjectId, status: 'paid' } },
        {
          $group: {
            _id: null,
            grossRevenue: { $sum: '$total_amount' },
            platformFees: { $sum: '$platform_fee' },
            netRevenue: { $sum: '$net_amount' },
            paymentCount: { $sum: 1 },
          },
        },
      ]),

      // 2. Monthly revenue trend
      Payment.aggregate([
        { $match: { therapist_id: therapistObjectId, status: 'paid' } },
        {
          $group: {
            _id: {
              year: { $year: { $ifNull: ['$paid_at', '$createdAt'] } },
              month: { $month: { $ifNull: ['$paid_at', '$createdAt'] } },
            },
            gross: { $sum: '$total_amount' },
            net: { $sum: '$net_amount' },
            transactions: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        {
          $project: {
            _id: 0,
            period: {
              $concat: [
                { $toString: '$_id.year' },
                '-',
                {
                  $cond: [
                    { $lt: ['$_id.month', 10] },
                    { $concat: ['0', { $toString: '$_id.month' }] },
                    { $toString: '$_id.month' },
                  ],
                },
              ],
            },
            gross: 1,
            net: 1,
            transactions: 1,
          },
        },
      ]),

      // 3. Client status breakdown
      Client.aggregate([
        { $match: { therapist_id: therapistObjectId } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),

      // 4. Session counts & no-show rate via aggregation
      Session.aggregate([
        { $match: { therapist_id: therapistObjectId } },
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            completedSessions: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
            scheduledSessions: {
              $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] },
            },
            noShowSessions: {
              $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] },
            },
            cancelledSessions: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
            },
          },
        },
        {
          $project: {
            _id: 0,
            totalSessions: 1,
            completedSessions: 1,
            scheduledSessions: 1,
            noShowSessions: 1,
            cancelledSessions: 1,
            noShowRate: {
              $cond: [
                { $gt: ['$totalSessions', 0] },
                {
                  $round: [
                    { $multiply: [{ $divide: ['$noShowSessions', '$totalSessions'] }, 100] },
                    1,
                  ],
                },
                0,
              ],
            },
          },
        },
      ]),
    ]);

    const clientMap = {};
    for (const row of clientBreakdown) {
      clientMap[row._id] = row.count;
    }

    const activeClients = (clientMap.active || 0) + (clientMap.onboarding || 0);

    return res.json({
      revenue: revenueSummary[0] || {
        grossRevenue: 0,
        platformFees: 0,
        netRevenue: 0,
        paymentCount: 0,
      },
      revenueTrend,
      clients: {
        active: activeClients,
        breakdown: clientMap,
      },
      sessions: sessionMetrics[0] || {
        totalSessions: 0,
        completedSessions: 0,
        scheduledSessions: 0,
        noShowSessions: 0,
        cancelledSessions: 0,
        noShowRate: 0,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/analytics/advanced
 * Protected by requireEntitlement('advanced_analytics').
 * Deep MongoDB aggregation pipelines: package vs single-session split & service breakdown.
 */
exports.getAdvancedAnalytics = async (req, res, next) => {
  try {
    const therapistObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [revenueByPurpose, topServices, monthlySessionOutcomes] = await Promise.all([
      Payment.aggregate([
        { $match: { therapist_id: therapistObjectId, status: 'paid' } },
        {
          $group: {
            _id: '$purpose',
            revenue: { $sum: '$net_amount' },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            purpose: '$_id',
            revenue: 1,
            count: 1,
          },
        },
      ]),

      Session.aggregate([
        { $match: { therapist_id: therapistObjectId, status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: '$service_title',
            bookings: { $sum: 1 },
            estimatedValue: { $sum: '$amount' },
          },
        },
        { $sort: { bookings: -1 } },
        {
          $project: {
            _id: 0,
            service: '$_id',
            bookings: 1,
            estimatedValue: 1,
          },
        },
      ]),

      Session.aggregate([
        { $match: { therapist_id: therapistObjectId } },
        {
          $group: {
            _id: {
              year: { $year: '$start_time' },
              month: { $month: '$start_time' },
            },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            no_show: { $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        {
          $project: {
            _id: 0,
            period: {
              $concat: [
                { $toString: '$_id.year' },
                '-',
                {
                  $cond: [
                    { $lt: ['$_id.month', 10] },
                    { $concat: ['0', { $toString: '$_id.month' }] },
                    { $toString: '$_id.month' },
                  ],
                },
              ],
            },
            completed: 1,
            no_show: 1,
            cancelled: 1,
          },
        },
      ]),
    ]);

    return res.json({
      revenueByPurpose,
      topServices,
      monthlySessionOutcomes,
    });
  } catch (err) {
    return next(err);
  }
};
