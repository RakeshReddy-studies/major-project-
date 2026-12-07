export default function About({ therapist }) {
  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 shadow-2xs space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">About the Practice</h2>
        <p className="mt-3 text-slate-600 leading-relaxed whitespace-pre-line">
          {therapist?.bio ||
            'Evidence-based, compassionate psychological support tailored to your pace and life context.'}
        </p>
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Areas of Specialization
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {(therapist?.specializations || []).map((spec) => (
            <span
              key={spec}
              className="px-3.5 py-1.5 rounded-full bg-[#E6F4F1] text-[#0F5149] text-sm font-medium"
            >
              {spec}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
