import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { format } from 'date-fns';
import axiosInstance from '../../api/axiosInstance';
import ChatWindow from '../../components/chat/ChatWindow';
import InvoiceView from '../../components/payments/InvoiceView';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';

export default function ClientPortal() {
  const [overview, setOverview] = useState(null);
  const [sharedNotes, setSharedNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('sessions');
  const [intakeSaved, setIntakeSaved] = useState(false);

  const { register, handleSubmit, reset } = useForm();

  const loadPortal = async () => {
    setLoading(true);
    try {
      const [ovRes, notesRes] = await Promise.all([
        axiosInstance.get('/clients/portal/overview'),
        axiosInstance.get('/notes/client'),
      ]);
      setOverview(ovRes.data);
      setSharedNotes(notesRes.data.notes || []);

      const c = ovRes.data.client;
      if (c?.intake) {
        reset({
          age: c.intake.demographics?.age || '',
          gender: c.intake.demographics?.gender || '',
          city: c.intake.demographics?.city || '',
          emergency_contact_name: c.intake.demographics?.emergency_contact_name || '',
          emergency_contact_phone: c.intake.demographics?.emergency_contact_phone || '',
          presenting_concern: c.intake.presenting_concern || '',
          therapy_history: c.intake.therapy_history || '',
          goals: c.intake.goals || '',
          signature_name: c.consent?.signature_name || c.name || '',
          consent_accepted: Boolean(c.consent?.accepted),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const onSubmitIntake = async (values) => {
    await axiosInstance.post('/clients/portal/intake', {
      demographics: {
        age: Number(values.age) || undefined,
        gender: values.gender,
        city: values.city,
        emergency_contact_name: values.emergency_contact_name,
        emergency_contact_phone: values.emergency_contact_phone,
      },
      presenting_concern: values.presenting_concern,
      therapy_history: values.therapy_history,
      goals: values.goals,
      consent_accepted: values.consent_accepted,
      signature_name: values.signature_name,
    });
    setIntakeSaved(true);
    loadPortal();
  };

  if (loading || !overview) return <Loader label="Loading your Client Portal..." />;

  const { client, therapist, sessions = [], packages = [], payments = [] } = overview;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-3xl bg-white border border-slate-200 p-6 md:p-8 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F5149]">
            Client Care Portal
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {client.name}</h1>
          <p className="text-sm text-slate-500">
            Therapist: <span className="font-semibold text-slate-700">{therapist?.name}</span> (
            {therapist?.credentials})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {therapist?.slug && (
            <Link to={`/${therapist.slug}/book`}>
              <Button size="sm">Book Next Session</Button>
            </Link>
          )}
          <Link to="/portal/pay">
            <Button size="sm" variant="secondary">
              Packages & Invoices
            </Button>
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'sessions', label: `Sessions (${sessions.length})` },
          { id: 'intake', label: client.consent?.accepted ? 'Intake & Consent ✓' : 'Complete Intake & Consent !' },
          { id: 'notes', label: `Shared Notes (${sharedNotes.length})` },
          { id: 'chat', label: 'Live Chat' },
          { id: 'invoices', label: `Invoices (${payments.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#0F5149] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'sessions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Your Sessions</h2>
            {sessions.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
                No sessions booked yet.
              </div>
            ) : (
              sessions.map((s) => (
                <div
                  key={s._id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between"
                >
                  <div>
                    <p className="font-bold text-slate-900">{s.service_title}</p>
                    <p className="text-xs text-slate-500">
                      {format(new Date(s.start_time), 'dd MMM yyyy, hh:mm a')} ({s.duration_minutes}m)
                    </p>
                    {s.meeting_link && s.status === 'scheduled' && (
                      <p className="text-xs text-[#0F5149] mt-1 font-medium">
                        Video Room: {s.meeting_link}
                      </p>
                    )}
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold capitalize bg-[#E6F4F1] text-[#0F5149]">
                    {s.status}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Active Packages</h2>
            {packages.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-5 text-xs text-slate-500">
                No active care packages. Visit Billing & Packages to save on multi-session bundles.
              </div>
            ) : (
              packages.map((p) => (
                <div key={p._id} className="rounded-2xl bg-white border border-slate-200 p-4 text-sm">
                  <p className="font-bold text-slate-900">{p.package_name}</p>
                  <p className="text-xs text-[#0F5149] font-semibold mt-1">
                    {p.remaining_sessions} of {p.total_sessions} sessions remaining
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Expires {format(new Date(p.expires_at), 'dd MMM yyyy')}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'intake' && (
        <form
          onSubmit={handleSubmit(onSubmitIntake)}
          className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 shadow-2xs space-y-5 max-w-3xl"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Clinical Intake & Informed Consent
            </h2>
            <p className="text-xs text-slate-500">
              Please complete this intake form and sign digital consent before your first session.
            </p>
          </div>

          {intakeSaved && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
              Intake & auditable digital consent saved!
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="number"
              placeholder="Age"
              {...register('age')}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Gender"
              {...register('gender')}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="City"
              {...register('city')}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Emergency Contact Name"
              {...register('emergency_contact_name')}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Emergency Contact Phone"
              {...register('emergency_contact_phone')}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Presenting Concern
            </label>
            <textarea
              rows={3}
              required
              {...register('presenting_concern')}
              placeholder="What brings you to therapy right now?"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Prior Therapy / Medical History
            </label>
            <textarea
              rows={2}
              {...register('therapy_history')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Goals for Therapy
            </label>
            <textarea
              rows={2}
              {...register('goals')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                required
                {...register('consent_accepted')}
                className="mt-0.5"
              />
              <span>
                I consent to confidential psychological services, acknowledge the 24-hour
                cancellation policy, and understand my clinical privacy rights. (Timestamp & IP
                audited)
              </span>
            </label>

            <input
              type="text"
              required
              placeholder="Type your full name as digital signature"
              {...register('signature_name')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
            />
          </div>

          <Button type="submit">Save Intake & Sign Consent</Button>
        </form>
      )}

      {activeTab === 'notes' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#E6F4F1] px-4 py-3 text-xs text-[#0F5149] font-medium">
            Showing only notes explicitly marked <strong>Shared</strong> by your therapist. Private
            clinical notes are never exposed to client routes.
          </div>

          {sharedNotes.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
              No shared homework or summary notes yet.
            </div>
          ) : (
            sharedNotes.map((n) => (
              <div key={n._id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">{n.title}</h3>
                  <span className="text-xs text-slate-400">
                    {format(new Date(n.createdAt), 'dd MMM yyyy')}
                  </span>
                </div>
                {n.format === 'freeform' ? (
                  <div
                    className="text-sm text-slate-600 prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: n.content || '' }}
                  />
                ) : (
                  <div className="text-sm text-slate-600 space-y-1">
                    {Object.entries(n.structured_fields || {})
                      .filter(([, v]) => Boolean(v))
                      .map(([k, v]) => (
                        <p key={k}>
                          <strong className="uppercase text-xs">{k}:</strong> {v}
                        </p>
                      ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'chat' && (
        <ChatWindow
          peerId={therapist?._id}
          peerName={therapist?.name || 'Therapist'}
          therapistId={therapist?._id}
        />
      )}

      {activeTab === 'invoices' && (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
              No invoices yet.
            </div>
          ) : (
            payments.map((p) => <InvoiceView key={p._id} payment={p} />)
          )}
        </div>
      )}
    </div>
  );
}
