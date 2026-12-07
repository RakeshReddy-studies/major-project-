import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import SlotPicker from '../../components/scheduling/SlotPicker';
import CheckoutForm from '../../components/payments/CheckoutForm';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import {
  COMMON_TIMEZONES,
  detectLocalTimezone,
  formatSlotInTimezone,
} from '../../utils/timezone';
import { formatINR } from '../../utils/formatCurrency';

export default function BookingPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [therapist, setTherapist] = useState(null);
  const [date, setDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [duration, setDuration] = useState(Number(searchParams.get('duration')) || 60);
  const [serviceTitle, setServiceTitle] = useState(
    searchParams.get('service') || 'Individual Therapy Session'
  );
  const [clientTimezone, setClientTimezone] = useState(() => detectLocalTimezone());

  const [slots, setSlots] = useState([]);
  const [allowedDurations, setAllowedDurations] = useState([30, 45, 60, 90]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [clientName, setClientName] = useState(user?.name || '');
  const [clientEmail, setClientEmail] = useState(user?.email || '');
  const [clientPhone, setClientPhone] = useState('');
  const [activePackages, setActivePackages] = useState([]);
  const [selectedPackageId, setSelectedPackageId] = useState('');

  const [bookingResult, setBookingResult] = useState(null);
  const [paymentDone, setPaymentDone] = useState(false);
  const [error, setError] = useState('');
  const [waitlistMsg, setWaitlistMsg] = useState('');

  useEffect(() => {
    axiosInstance
      .get(`/therapists/public/${slug}`)
      .then((res) => setTherapist(res.data.therapist))
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (user?.role === 'client') {
      setClientName(user.name || '');
      setClientEmail(user.email || '');
      axiosInstance
        .get('/clients/portal/overview')
        .then((res) => {
          const valid = (res.data.packages || []).filter(
            (p) => p.status === 'active' && p.remaining_sessions > 0
          );
          setActivePackages(valid);
        })
        .catch(() => {});
    }
  }, [user]);

  const fetchSlots = async () => {
    setLoadingSlots(true);
    setSelectedSlot(null);
    try {
      const { data } = await axiosInstance.get(`/scheduling/public/${slug}/slots`, {
        params: { date, duration },
      });
      setSlots(data.slots || []);
      if (data.allowed_durations) setAllowedDurations(data.allowed_durations);
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    fetchSlots();
  }, [slug, date, duration]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setError('');
    try {
      const usePackage = Boolean(selectedPackageId);
      const { data } = await axiosInstance.post(`/scheduling/public/${slug}/book`, {
        start_time: selectedSlot.start_time,
        duration_minutes: duration,
        client_name: clientName,
        client_email: clientEmail,
        client_phone: clientPhone,
        client_timezone: clientTimezone,
        service_title: serviceTitle,
        client_package_id: usePackage ? selectedPackageId : null,
        defer_payment: !usePackage,
      });
      setBookingResult({ session: data.session, paidByPackage: usePackage });
      fetchSlots();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not complete booking');
    }
  };

  const handleJoinWaitlist = async () => {
    if (!clientName || !clientEmail) {
      setWaitlistMsg('Enter your name and email first to join the waitlist.');
      return;
    }
    try {
      await axiosInstance.post(`/scheduling/public/${slug}/waitlist`, {
        client_name: clientName,
        client_email: clientEmail,
        client_phone: clientPhone,
        preferred_date: date,
        preferred_duration: duration,
      });
      setWaitlistMsg(`Added to waitlist for ${date}. We'll notify you if a slot opens!`);
    } catch {
      setWaitlistMsg('Could not join waitlist right now.');
    }
  };

  if (!therapist) return <Loader label="Loading booking calendar..." />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to={`/${slug}`} className="text-xs font-semibold text-[#0F5149] hover:underline">
            ← Back to {therapist.name}
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Book a Session with {therapist.name}
          </h1>
          <p className="text-sm text-slate-500">
            All open slots are automatically converted to your local timezone.
          </p>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Your Timezone
          </label>
          <select
            value={clientTimezone}
            onChange={(e) => setClientTimezone(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
          >
            {!COMMON_TIMEZONES.includes(clientTimezone) && (
              <option value={clientTimezone}>{clientTimezone}</option>
            )}
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>
      </div>

      {bookingResult ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-6">
          <div className="rounded-2xl bg-[#E6F4F1] p-5 text-[#0F5149]">
            <h2 className="text-xl font-bold">
              {bookingResult.paidByPackage || paymentDone
                ? 'Session Confirmed!'
                : 'Slot Reserved — Complete Advance Payment'}
            </h2>
            <p className="mt-1 text-sm">
              {formatSlotInTimezone(
                bookingResult.session.start_time,
                clientTimezone,
                'dd MMM yyyy, hh:mm a'
              )}{' '}
              ({clientTimezone}) • {bookingResult.session.duration_minutes} mins
            </p>
          </div>

          {!bookingResult.paidByPackage && !paymentDone && (
            <CheckoutForm
              purpose="session"
              sessionId={bookingResult.session._id}
              label={`${bookingResult.session.service_title} — ${formatINR(
                bookingResult.session.amount
              )}`}
              onSuccess={() => setPaymentDone(true)}
            />
          )}

          {(bookingResult.paidByPackage || paymentDone) && (
            <div className="flex flex-wrap gap-3">
              <Link to="/portal">
                <Button>Go to Client Portal (Intake & Shared Notes)</Button>
              </Link>
              <Button variant="outline" onClick={() => setBookingResult(null)}>
                Book Another Slot
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Left: Date, Duration, Slots */}
          <div className="lg:col-span-3 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Select Date
                </label>
                <input
                  type="date"
                  value={date}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Session Duration
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {allowedDurations.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDuration(d)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                        duration === d
                          ? 'bg-[#0F5149] text-white border-[#0F5149]'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {d}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Open Slots ({clientTimezone})
              </h3>
              <SlotPicker
                slots={slots}
                selectedSlot={selectedSlot}
                onSelectSlot={setSelectedSlot}
                clientTimezone={clientTimezone}
                loading={loadingSlots}
              />
            </div>

            {slots.length === 0 && !loadingSlots && (
              <div className="pt-2 space-y-2">
                <Button variant="outline" size="sm" onClick={handleJoinWaitlist}>
                  Join Waitlist for {date}
                </Button>
                {waitlistMsg && <p className="text-xs text-[#0F5149]">{waitlistMsg}</p>}
              </div>
            )}
          </div>

          {/* Right: Client Details & Confirm */}
          <form
            onSubmit={handleBook}
            className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900">Your Details</h2>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Service</label>
              <select
                value={serviceTitle}
                onChange={(e) => setServiceTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                {(therapist.services || []).map((svc) => (
                  <option key={svc.title} value={svc.title}>
                    {svc.title} — {formatINR(svc.price)}
                  </option>
                ))}
                {(!therapist.services || therapist.services.length === 0) && (
                  <option value="Individual Therapy Session">
                    Individual Therapy Session — {formatINR(therapist.session_fee)}
                  </option>
                )}
              </select>
            </div>

            <input
              type="text"
              required
              placeholder="Full Name"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Phone / WhatsApp"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />

            {activePackages.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Redeem Active Package Credit (optional)
                </label>
                <select
                  value={selectedPackageId}
                  onChange={(e) => setSelectedPackageId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Pay for single session</option>
                  {activePackages.map((pkg) => (
                    <option key={pkg._id} value={pkg._id}>
                      {pkg.package_name} ({pkg.remaining_sessions} left)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Button type="submit" disabled={!selectedSlot} className="w-full" size="lg">
              {selectedSlot
                ? `Confirm ${formatSlotInTimezone(
                    selectedSlot.start_time,
                    clientTimezone,
                    'hh:mm a'
                  )}`
                : 'Select a Slot First'}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
