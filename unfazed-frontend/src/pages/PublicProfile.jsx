import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance';
import Hero from '../components/profile/Hero';
import About from '../components/profile/About';
import ServiceCard from '../components/profile/ServiceCard';
import Loader from '../components/common/Loader';
import Button from '../components/common/Button';
import { setOpenGraphTags } from '../utils/metaTags';
import { formatINR } from '../utils/formatCurrency';

export default function PublicProfile() {
  const { slug } = useParams();
  const [therapist, setTherapist] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Lead inquiry form state
  const [leadForm, setLeadForm] = useState({ name: '', email: '', phone: '', concern: '' });
  const [leadStatus, setLeadStatus] = useState('');

  useEffect(() => {
    setLoading(true);
    axiosInstance
      .get(`/therapists/public/${slug}`)
      .then((res) => {
        const t = res.data.therapist;
        setTherapist(t);
        setPackages(res.data.packages || []);
        setOpenGraphTags({
          title: `${t.name} — Therapy Practice | Unfazed`,
          description: `${t.credentials}. Book sessions online with ${t.name} via Unfazed.`,
        });
      })
      .catch(() => setError('Practitioner link not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    setLeadStatus('sending');
    try {
      await axiosInstance.post(`/therapists/public/${slug}/leads`, leadForm);
      setLeadStatus('sent');
      setLeadForm({ name: '', email: '', phone: '', concern: '' });
    } catch {
      setLeadStatus('error');
    }
  };

  if (loading) return <Loader label="Loading practice page..." />;

  if (error || !therapist) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Branded link not found</h1>
        <p className="text-sm text-slate-500">
          No therapist profile matches <code>/{slug}</code>.
        </p>
        <Link to="/">
          <Button>Back to Directory</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <Hero therapist={therapist} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <About therapist={therapist} />

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Sessions & Services</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(therapist.services || []).map((svc) => (
                <ServiceCard key={svc._id || svc.title} service={svc} slug={therapist.slug} />
              ))}
            </div>
          </section>

          {packages.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-slate-900">Care Packages</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {packages.map((pkg) => (
                  <div
                    key={pkg._id}
                    className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        {pkg.session_count} Sessions
                      </span>
                      <h3 className="mt-3 font-bold text-slate-900">{pkg.name}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatINR(pkg.per_session_rate)}/session • Valid {pkg.validity_days} days
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="font-bold text-[#0F5149]">{formatINR(pkg.total_price)}</span>
                      <Link to="/portal/pay">
                        <Button size="sm" variant="secondary">
                          Buy
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Have a question before booking?</h3>
            <p className="text-xs text-slate-500">
              Send a quick inquiry directly to {therapist.name}.
            </p>

            {leadStatus === 'sent' && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                Inquiry received! {therapist.name} will reach out shortly.
              </div>
            )}

            <form onSubmit={handleLeadSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Your Name"
                value={leadForm.name}
                onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Your Email"
                value={leadForm.email}
                onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Phone / WhatsApp (optional)"
                value={leadForm.phone}
                onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Briefly share what you're looking for..."
                value={leadForm.concern}
                onChange={(e) => setLeadForm({ ...leadForm, concern: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
              <Button type="submit" disabled={leadStatus === 'sending'} className="w-full">
                {leadStatus === 'sending' ? 'Sending...' : 'Send Inquiry'}
              </Button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
