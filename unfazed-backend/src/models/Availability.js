const mongoose = require('mongoose');

const timeWindowSchema = new mongoose.Schema(
  {
    start: { type: String, required: true }, // "09:00" in therapist timezone
    end: { type: String, required: true },   // "17:00" in therapist timezone
  },
  { _id: false }
);

const weeklyDaySchema = new mongoose.Schema(
  {
    day_of_week: { type: Number, min: 0, max: 6, required: true }, // 0=Sun..6=Sat
    is_active: { type: Boolean, default: true },
    slots: [timeWindowSchema],
  },
  { _id: false }
);

const dateOverrideSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // "YYYY-MM-DD"
    is_unavailable: { type: Boolean, default: false },
    slots: [timeWindowSchema],
    reason: { type: String, default: '' },
  },
  { _id: true }
);

const blockedSlotSchema = new mongoose.Schema(
  {
    start_time: { type: Date, required: true },
    end_time: { type: Date, required: true },
    reason: { type: String, default: 'Blocked' },
  },
  { _id: true }
);

const availabilitySchema = new mongoose.Schema(
  {
    therapist_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      unique: true,
    },
    timezone: { type: String, default: 'Asia/Kolkata' },
    buffer_minutes: { type: Number, default: 15, min: 0, max: 60 },
    allowed_durations: {
      type: [Number],
      default: [30, 45, 60, 90],
    },
    default_duration: {
      type: Number,
      enum: [30, 45, 60, 90],
      default: 60,
    },
    weekly_template: {
      type: [weeklyDaySchema],
      default: () => [
        { day_of_week: 0, is_active: false, slots: [] },
        { day_of_week: 1, is_active: true, slots: [{ start: '10:00', end: '18:00' }] },
        { day_of_week: 2, is_active: true, slots: [{ start: '10:00', end: '18:00' }] },
        { day_of_week: 3, is_active: true, slots: [{ start: '10:00', end: '18:00' }] },
        { day_of_week: 4, is_active: true, slots: [{ start: '10:00', end: '18:00' }] },
        { day_of_week: 5, is_active: true, slots: [{ start: '10:00', end: '17:00' }] },
        { day_of_week: 6, is_active: true, slots: [{ start: '10:00', end: '14:00' }] },
      ],
    },
    one_time_overrides: [dateOverrideSchema],
    blocked_slots: [blockedSlotSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Availability', availabilitySchema);
