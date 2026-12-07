export default function StatCard({ title, value, subtitle, accent = 'emerald' }) {
  const accentStyles = {
    emerald: 'bg-[#E6F4F1] text-[#0F5149]',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        {subtitle && (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              accentStyles[accent] || accentStyles.emerald
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
      <p className="mt-2.5 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
