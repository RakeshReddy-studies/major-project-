import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance';
import Button from '../components/common/Button';
import { formatINR } from '../utils/formatCurrency';

export default function Home() {
  const [therapists, setTherapists] = useState([]);

  useEffect(() => {
    axiosInstance
      .get('/therapists/public')
      .then((res) => setTherapists(res.data.therapists || []))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-16">
      <section className="rounded-3xl bg-gradient-to-br from-[#0F5149] via-[#135E55] to-[#1D786B] text-white p-8 md:p-14 shadow-lg">
        <div className="max-w-3xl space-y-5">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/15 text-xs font-semibold tracking-wide">
            Built for Indian Private Practices
          </span>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight leading-tight">
            One branded link to run your entire therapy practice.
          </h1>
          <p className="text-emerald-100 text-base md:text-lg leading-relaxed">
            Client acquisition, timezone-aware scheduling, Razorpay payments & GST invoices,
            private/shared clinical notes, real-time chat, and tier-gated analytics — all under{' '}
            <code className="bg-white/15 px-2 py-0.5 rounded-md">unfazed.in/your-name</code>.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/register">
              <Button
                size="lg"
                variant="secondary"
                className="bg-white text-[#0F5149] hover:bg-emerald-50"
              >
                Launch Your Practice
              </Button>
            </Link>
            <Link to="/login">
              <Button
                size="lg"
                variant="outline"
                className="border-white/40 bg-transparent text-white hover:bg-white/10"
              >
                Sign in to Dashboard / Portal
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          {
            title: 'Branded Link & CRM',
            desc: 'Shareable profile, lead capture, intake forms, and digital consent audit logs.',
          },
          {
            title: 'Smart Scheduling',
            desc: 'Weekly templates, buffer times, timezone conversion, and waitlist automation.',
          },
          {
            title: 'Razorpay & GST PDFs',
            desc: 'Webhook-verified payments, 3/6/12 session packages, and auto-generated invoices.',
          },
          {
            title: 'Private vs Shared Notes',
            desc: 'API-level clinical note isolation, TipTap rich text, SOAP/DAP templates & chat.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs"
          >
            <h3 className="font-bold text-slate-900">{item.title}</h3>
            <p className="mt-1.5 text-sm text-slate-600">{item.desc}</p>
          </div>
        ))}
      </section>

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Featured Practitioners</h2>
            <p className="text-sm text-slate-500">
              Explore live branded therapist links on Unfazed
            </p>
          </div>
        </div>

        {therapists.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No practitioners registered yet. Register a therapist account or run{' '}
            <code>npm run seed</code> in <code>unfazed-backend</code> to populate demo practices.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {therapists.map((t) => (
              <div
                key={t._id}
                className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between shadow-2xs"
              >
                <div>
                  <p className="text-xs font-semibold text-[#0F5149]">unfazed.in/{t.slug}</p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{t.name}</h3>
                  <p className="text-xs text-slate-500">{t.credentials}</p>
                  <p className="mt-3 text-sm text-slate-600 line-clamp-3">{t.bio}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(t.specializations || []).slice(0, 3).map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded-full bg-[#E6F4F1] text-[#0F5149] text-xs font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    {formatINR(t.session_fee)}/session
                  </span>
                  <Link to={`/${t.slug}`}>
                    <Button size="sm">View Link →</Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
