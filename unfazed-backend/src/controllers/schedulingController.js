const Availability = require('../models/Availability');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const Session = require('../models/Session');
const ClientPackage = require('../models/ClientPackage');
const Waitlist = require('../models/Waitlist');
const { canAccess } = require('../services/entitlementService');
const { emitDomainEvent } = require('../services/notificationService');

/**
 * Converts a local wall-clock date ("YYYY-MM-DD") + time ("HH:mm") in a given IANA timezone
 * into an exact UTC Date object using Intl.DateTimeFormat offset computation.
 */
function zonedTimeToUtcDate(dateStr, timeStr, timeZone) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  // Start with a UTC guess and adjust by the timezone's offset at that instant
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(utcGuess);

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const zonedHour = map.hour === 24 ? 0 : map.hour;
  const interpretedAsUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    zonedHour,
    map.minute,
    map.second
  );
  const offsetMs = interpretedAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

/**
 * Gets day-of-week (0..6) for YYYY-MM-DD.
 */
function getDayOfWeek(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * GET /api/scheduling/availability
 */
exports.getAvailability = async (req, res, next) => {
  try {
    let availability = await Availability.findOne({ therapist_id: req.user.id }).lean();
    if (!availability) {
      availability = await Availability.create({ therapist_id: req.user.id });
    }
    return res.json({ availability });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/scheduling/availability
 */
exports.updateAvailability = async (req, res, next) => {
  try {
    const {
      timezone,
      buffer_minutes,
      allowed_durations,
      default_duration,
      weekly_template,
      one_time_overrides,
      blocked_slots,
    } = req.body;

    const updates = {};
    if (timezone !== undefined) updates.timezone = timezone;
    if (buffer_minutes !== undefined) updates.buffer_minutes = Number(buffer_minutes);
    if (allowed_durations !== undefined) updates.allowed_durations = allowed_durations;
    if (default_duration !== undefined) updates.default_duration = Number(default_duration);
    if (weekly_template !== undefined) updates.weekly_template = weekly_template;
    if (one_time_overrides !== undefined) updates.one_time_overrides = one_time_overrides;
    if (blocked_slots !== undefined) updates.blocked_slots = blocked_slots;

    const availability = await Availability.findOneAndUpdate(
      { therapist_id: req.user.id },
      { $set: updates },
      { new: true, upsert: true }
    ).lean();

    return res.json({ availability });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/scheduling/public/:slug/slots?date=YYYY-MM-DD&duration=60
 * Generates available UTC slots for a given date, excluding booked & blocked times.
 */
exports.getAvailableSlots = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { date, duration } = req.query;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: 'Valid date query (YYYY-MM-DD) is required' });
    }

    const therapist = await Therapist.findOne({ slug: slug.toLowerCase() }).lean();
    if (!therapist) {
      return res.status(404).json({ message: 'Therapist not found' });
    }

    let availability = await Availability.findOne({ therapist_id: therapist._id }).lean();
    if (!availability) {
      availability = await Availability.create({ therapist_id: therapist._id });
    }

    const durationMins = Number(duration || availability.default_duration || 60);
    const bufferMins = Number(availability.buffer_minutes || 0);
    const tz = availability.timezone || therapist.timezone || 'Asia/Kolkata';

    // Check one-time override first, otherwise fall back to weekly template
    const override = (availability.one_time_overrides || []).find((o) => o.date === date);
    let windows = [];
    if (override) {
      windows = override.is_unavailable ? [] : override.slots || [];
    } else {
      const dow = getDayOfWeek(date);
      const dayConfig = (availability.weekly_template || []).find(
        (d) => d.day_of_week === dow
      );
      windows = dayConfig && dayConfig.is_active ? dayConfig.slots || [] : [];
    }

    if (windows.length === 0) {
      return res.json({
        date,
        therapist_timezone: tz,
        duration_minutes: durationMins,
        slots: [],
      });
    }

    const dayStart = zonedTimeToUtcDate(date, '00:00', tz);
    const dayEnd = new Date(dayStart.getTime() + 36 * 60 * 60 * 1000);

    const existingSessions = await Session.find({
      therapist_id: therapist._id,
      status: { $ne: 'cancelled' },
      start_time: { $gte: new Date(dayStart.getTime() - 24 * 60 * 60 * 1000), $lte: dayEnd },
    })
      .select('start_time end_time')
      .lean();

    const blockedSlots = availability.blocked_slots || [];
    const now = new Date();
    const slots = [];

    for (const win of windows) {
      const winStart = zonedTimeToUtcDate(date, win.start, tz);
      const winEnd = zonedTimeToUtcDate(date, win.end, tz);

      let cursor = winStart.getTime();
      const durationMs = durationMins * 60 * 1000;
      const stepMs = (durationMins + bufferMins) * 60 * 1000;

      while (cursor + durationMs <= winEnd.getTime()) {
        const slotStart = new Date(cursor);
        const slotEnd = new Date(cursor + durationMs);

        // Skip past slots
        if (slotStart > now) {
          const overlapsSession = existingSessions.some((s) => {
            const sStart = new Date(s.start_time).getTime() - bufferMins * 60 * 1000;
            const sEnd = new Date(s.end_time).getTime() + bufferMins * 60 * 1000;
            return slotStart.getTime() < sEnd && slotEnd.getTime() > sStart;
          });

          const overlapsBlocked = blockedSlots.some((b) => {
            const bStart = new Date(b.start_time).getTime();
            const bEnd = new Date(b.end_time).getTime();
            return slotStart.getTime() < bEnd && slotEnd.getTime() > bStart;
          });

          if (!overlapsSession && !overlapsBlocked) {
            slots.push({
              start_time: slotStart.toISOString(),
              end_time: slotEnd.toISOString(),
              duration_minutes: durationMins,
            });
          }
        }
        cursor += stepMs;
      }
    }

    return res.json({
      date,
      therapist_timezone: tz,
      duration_minutes: durationMins,
      buffer_minutes: bufferMins,
      allowed_durations: availability.allowed_durations,
      slots,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/scheduling/public/:slug/book
 * Books a slot with double-booking prevention, optional package credit redemption,
 * and automated Booking Confirmed domain notification.
 */
exports.bookSession = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const {
      start_time,
      duration_minutes = 60,
      client_name,
      client_email,
      client_phone = '',
      client_timezone = 'Asia/Kolkata',
      service_title = 'Individual Therapy Session',
      mode = 'video',
      client_package_id = null,
      defer_payment = false,
    } = req.body;

    if (!start_time || !client_email || !client_name) {
      return res.status(400).json({
        message: 'start_time, client_name, and client_email are required',
      });
    }

    const therapist = await Therapist.findOne({ slug: slug.toLowerCase() });
    if (!therapist) {
      return res.status(404).json({ message: 'Therapist not found' });
    }

    // Check centralized monthly session cap
    const sessionAccess = await canAccess(therapist._id, 'monthly_session_cap');
    if (!sessionAccess.allowed) {
      return res.status(403).json({
        code: 'FEATURE_GATED',
        featureKey: 'monthly_session_cap',
        message: 'This therapist has reached their monthly booking capacity.',
      });
    }

    const startDate = new Date(start_time);
    const durationMins = Number(duration_minutes);
    const endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);

    if (Number.isNaN(startDate.getTime()) || startDate <= new Date()) {
      return res.status(400).json({ message: 'Selected slot must be in the future' });
    }

    // Double-booking prevention: verify no active session overlaps [startDate, endDate)
    const conflict = await Session.findOne({
      therapist_id: therapist._id,
      status: { $ne: 'cancelled' },
      start_time: { $lt: endDate },
      end_time: { $gt: startDate },
    }).lean();

    if (conflict) {
      return res.status(409).json({
        message: 'This slot was just booked by another client. Please choose another slot.',
      });
    }

    // Find or create Client record
    let client = await Client.findOne({
      therapist_id: therapist._id,
      email: client_email.toLowerCase(),
    });

    if (!client) {
      const capAccess = await canAccess(therapist._id, 'active_client_cap');
      if (!capAccess.allowed) {
        return res.status(403).json({
          code: 'FEATURE_GATED',
          featureKey: 'active_client_cap',
          message: 'Therapist active client capacity reached on current tier.',
        });
      }
      client = await Client.create({
        therapist_id: therapist._id,
        name: client_name,
        email: client_email.toLowerCase(),
        phone: client_phone,
        status: 'onboarding',
      });
    }

    // Compute session fee from therapist services or default fee
    const matchedService = (therapist.services || []).find(
      (s) => s.title === service_title || s.duration_minutes === durationMins
    );
    const sessionAmount = matchedService ? matchedService.price : therapist.session_fee;

    let paymentStatus = 'unpaid';
    let sessionStatus = defer_payment ? 'pending_payment' : 'scheduled';
    let usedPackageId = null;

    if (client_package_id) {
      const pkg = await ClientPackage.findOne({
        _id: client_package_id,
        client_id: client._id,
        therapist_id: therapist._id,
        status: 'active',
        remaining_sessions: { $gt: 0 },
        expires_at: { $gt: new Date() },
      });

      if (!pkg) {
        return res.status(400).json({ message: 'Selected package has no active credits' });
      }

      pkg.remaining_sessions -= 1;
      if (pkg.remaining_sessions <= 0) {
        pkg.status = 'exhausted';
      }
      await pkg.save();

      paymentStatus = 'package_credit';
      sessionStatus = 'scheduled';
      usedPackageId = pkg._id;
    }

    const session = await Session.create({
      therapist_id: therapist._id,
      client_id: client._id,
      start_time: startDate,
      end_time: endDate,
      duration_minutes: durationMins,
      client_timezone,
      service_title,
      mode,
      meeting_link:
        mode === 'video' ? `https://meet.unfazed.in/${therapist.slug}-${Date.now().toString(36)}` : '',
      status: sessionStatus,
      payment_status: paymentStatus,
      client_package_id: usedPackageId,
      amount: sessionAmount,
    });

    client.last_session_at = startDate;
    await client.save();

    if (sessionStatus === 'scheduled') {
      await emitDomainEvent('booking_confirmed', {
        clientName: client.name,
        clientEmail: client.email,
        clientPhone: client.phone,
        therapistName: therapist.name,
        durationMinutes: durationMins,
        startTimeFormatted: startDate.toLocaleString('en-IN', { timeZone: client_timezone }),
      });
    }

    return res.status(201).json({ session, client_id: client._id });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/scheduling/sessions
 */
exports.listSessions = async (req, res, next) => {
  try {
    const query =
      req.user.role === 'therapist'
        ? { therapist_id: req.user.id }
        : { client_id: req.user.id };

    const sessions = await Session.find(query)
      .populate('client_id', 'name email phone status')
      .populate('therapist_id', 'name slug credentials')
      .sort({ start_time: 1 })
      .lean();

    return res.json({ sessions });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/scheduling/sessions/:id/status
 */
exports.updateSessionStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowed = ['scheduled', 'completed', 'cancelled', 'no_show'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid session status' });
    }

    const session = await Session.findOne({
      _id: req.params.id,
      therapist_id: req.user.id,
    })
      .populate('client_id', 'name email phone')
      .populate('therapist_id', 'name slug');

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    session.status = status;
    await session.save();

    if (status === 'completed' && !session.followup_sent) {
      session.followup_sent = true;
      await session.save();
      await emitDomainEvent('post_session_followup', {
        clientName: session.client_id?.name,
        clientEmail: session.client_id?.email,
        clientPhone: session.client_id?.phone,
        therapistName: session.therapist_id?.name,
      });
    }

    // Stretch: If cancelled, notify waitlist entries for that date
    if (status === 'cancelled') {
      const dateStr = session.start_time.toISOString().slice(0, 10);
      const waiters = await Waitlist.find({
        therapist_id: req.user.id,
        preferred_date: dateStr,
        status: 'waiting',
      });

      for (const w of waiters) {
        w.status = 'notified';
        w.notified_at = new Date();
        await w.save();
        await emitDomainEvent('waitlist_slot_opened', {
          clientName: w.client_name,
          clientEmail: w.client_email,
          clientPhone: w.client_phone,
          therapistName: session.therapist_id?.name,
          date: dateStr,
          bookingUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/${
            session.therapist_id?.slug
          }/book`,
        });
      }
    }

    return res.json({ session });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/scheduling/sessions/send-reminders
 * Emits 24h reminder notifications for sessions starting within the next 24 hours.
 */
exports.trigger24hReminders = async (req, res, next) => {
  try {
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const upcoming = await Session.find({
      therapist_id: req.user.id,
      status: 'scheduled',
      reminder_24h_sent: false,
      start_time: { $gte: now, $lte: in24h },
    })
      .populate('client_id', 'name email phone')
      .populate('therapist_id', 'name');

    for (const s of upcoming) {
      await emitDomainEvent('reminder_24h', {
        clientName: s.client_id?.name,
        clientEmail: s.client_id?.email,
        clientPhone: s.client_id?.phone,
        therapistName: s.therapist_id?.name,
        startTimeFormatted: s.start_time.toLocaleString('en-IN', {
          timeZone: s.client_timezone || 'Asia/Kolkata',
        }),
      });
      s.reminder_24h_sent = true;
      await s.save();
    }

    return res.json({ remindersSent: upcoming.length });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/scheduling/public/:slug/waitlist
 */
exports.joinWaitlist = async (req, res, next) => {
  try {
    const therapist = await Therapist.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!therapist) {
      return res.status(404).json({ message: 'Therapist not found' });
    }

    const { client_name, client_email, client_phone, preferred_date, preferred_duration, notes } =
      req.body;

    if (!client_name || !client_email || !preferred_date) {
      return res
        .status(400)
        .json({ message: 'Name, email, and preferred_date are required for waitlist' });
    }

    const entry = await Waitlist.create({
      therapist_id: therapist._id,
      client_name,
      client_email,
      client_phone: client_phone || '',
      preferred_date,
      preferred_duration: Number(preferred_duration || 60),
      notes: notes || '',
    });

    return res.status(201).json({ waitlistEntry: entry });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/scheduling/waitlist
 */
exports.listWaitlist = async (req, res, next) => {
  try {
    const entries = await Waitlist.find({ therapist_id: req.user.id })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ waitlist: entries });
  } catch (err) {
    return next(err);
  }
};
