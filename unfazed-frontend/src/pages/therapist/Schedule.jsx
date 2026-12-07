import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import axiosInstance from '../../api/axiosInstance';
import Calendar from '../../components/scheduling/Calendar';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import { COMMON_TIMEZONES } from '../../utils/timezone';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Schedule() {
  const [availability, setAvailability] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    try {
      const [avRes, sessRes] = await Promise.all([
        axiosInstance.get('/scheduling/availability'),
        axiosInstance.get('/scheduling/sessions'),
      ]);
      setAvailability(avRes.data.availability);
      setSessions(sessRes.data.sessions || []);

      try {
        const wlRes = await axiosInstance.get('/scheduling/waitlist');
        setWaitlist(wlRes.data.waitlist || []);
      } catch {
        setWaitlist([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleDay = (dayOfWeek) => {
    setAvailability((prev) => ({
      ...prev,
      weekly_template: prev.weekly_template.map((d) =>
        d.day_of_week === dayOfWeek
          ? {
              ...d,
              is_active: !d.is_active,
              slots: !d.is_active && d.slots.length === 0 ? [{ start: '10:00', end: '17:00' }] : d.slots,
            }
          : d
      ),
    }));
  };

  const handleUpdateSlotTime = (dayOfWeek, field, val) => {
    setAvailability((prev) => ({
      ...prev,
      weekly_template: prev.weekly_template.map((d) =>
        d.day_of_week === dayOfWeek
          ? {
              ...d,
              slots: [{ ...(d.slots[0] || { start: '10:00', end: '17:00' }), [field]: val }],
            }
          : d
      ),
    }));
  };

  const handleToggleDuration = (dur) => {
    setAvailability((prev) => {
      const current = prev.allowed_durations || [60];
      const exists = current.includes(dur);
      const next = exists ? current.filter((x) => x !== dur) : [...current, dur].sort((a, b) => a - b);
      return { ...prev, allowed_durations: next.length ? next : [60] };
    });
  };

  const handleSaveAvailability = async () => {
    setSaving(true);
    setMsg('');
    try {
      await axiosInstance.put('/scheduling/availability', availability);
      setMsg('Availability & buffer settings saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (sessionId, status) => {
    await axiosInstance.patch(`/scheduling/sessions/${sessionId}/status`, { status });
    loadData();
  };

  const handleTriggerReminders = async () => {
    const { data } = await axiosInstance.post('/scheduling/sessions/send-reminders');
    setMsg(`Triggered ${data.remindersSent} 24h session reminder(s).`);
  };

  if (loading || !availability) return <Loader label="Loading schedule..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Scheduling & Availability</h1>
          <p className="text-sm text-slate-500">
            Configure weekly working windows, buffer minutes, session durations, and manage bookings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleTriggerReminders}>
            Send 24h Reminders
          </Button>
          <Button onClick={handleSaveAvailability} disabled={saving}>
            {saving ? 'Saving...' : 'Save Availability'}
          </Button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Weekly Template & Buffer Controls */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-5">
          <h2 className="text-base font-bold text-slate-900">Weekly Template</h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Timezone</label>
              <select
                value={availability.timezone}
                onChange={(e) => setAvailability({ ...availability, timezone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Buffer (mins)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={availability.buffer_minutes}
                onChange={(e) =>
                  setAvailability({ ...availability, buffer_minutes: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Session Durations
            </label>
            <div className="flex flex-wrap gap-2">
              {[30, 45, 60, 90].map((dur) => {
                const active = (availability.allowed_durations || []).includes(dur);
                return (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => handleToggleDuration(dur)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#0F5149] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {dur} min
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            {(availability.weekly_template || []).map((day) => (
              <div key={day.day_of_week} className="flex items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2 w-16 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={day.is_active}
                    onChange={() => handleToggleDay(day.day_of_week)}
                  />
                  {DAY_NAMES[day.day_of_week]}
                </label>

                {day.is_active ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      value={day.slots?.[0]?.start || '10:00'}
                      onChange={(e) => handleUpdateSlotTime(day.day_of_week, 'start', e.target.value)}
                      className="rounded-lg border border-slate-200 px-2 py-1"
                    />
                    <span>–</span>
                    <input
                      type="time"
                      value={day.slots?.[0]?.end || '17:00'}
                      onChange={(e) => handleUpdateSlotTime(day.day_of_week, 'end', e.target.value)}
                      className="rounded-lg border border-slate-200 px-2 py-1"
                    />
                  </div>
                ) : (
                  <span className="text-slate-400">Unavailable</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Visual Calendar + Session Actions */}
        <div className="lg:col-span-2 space-y-6">
          <Calendar sessions={sessions} />

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Upcoming & Recent Sessions</h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-slate-500">No sessions scheduled yet.</p>
            ) : (
              <div className="space-y-2.5">
                {sessions.map((s) => (
                  <div
                    key={s._id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {s.client_id?.name || 'Client'} — {s.service_title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(s.start_time), 'dd MMM yyyy, hh:mm a')} ({s.duration_minutes}{' '}
                        min) • Payment: {s.payment_status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={s.status}
                        onChange={(e) => handleStatusChange(s._id, e.target.value)}
                        className="rounded-xl border border-slate-200 px-2.5 py-1 text-xs bg-white capitalize"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="completed">Completed</option>
                        <option value="no_show">No-Show</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {waitlist.length > 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
              <h3 className="text-base font-bold text-slate-900">Waitlist Queue</h3>
              <div className="space-y-2">
                {waitlist.map((w) => (
                  <div
                    key={w._id}
                    className="flex items-center justify-between text-xs p-3 rounded-xl bg-slate-50"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{w.client_name}</p>
                      <p className="text-slate-500">
                        Preferred: {w.preferred_date} • {w.client_email}
                      </p>
                    </div>
                    <span className="capitalize px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-medium">
                      {w.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
