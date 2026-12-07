import { Link } from 'react-router-dom';
import Button from '../common/Button';
import { formatINR } from '../../utils/formatCurrency';

export default function Hero({ therapist }) {
  const initials = (therapist?.name || 'T')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="rounded-3xl bg-gradient-to-br from-[#0F5149] via-[#136157] to-[#1A7A6D] text-white p-8 md:p-12 shadow-lg">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="flex items-start gap-5">
          {therapist?.avatar_url ? (
            <img
              src={therapist.avatar_url}
              alt={therapist.name}
              className="h-20 w-20 rounded-2xl object-cover border-2 border-white/30"
            />
          ) : (
            <div className="h-20 w-20 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-2xl font-bold shrink-0">
              {initials}
            </div>
          )}
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-medium mb-3">
              <span>Verified Practice</span>
              <span>•</span>
              <span>unfazed.in/{therapist?.slug}</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              {therapist?.name}
            </h1>
            <p className="mt-1 text-emerald-100 text-sm md:text-base">
              {therapist?.credentials} • {therapist?.experience_years || 1}+ yrs experience •{' '}
              {therapist?.location || 'India (Online & In-Person)'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(therapist?.languages || []).map((lang) => (
                <span
                  key={lang}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-medium text-emerald-50"
                >
                  {lang}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="w-full md:w-auto flex flex-col items-stretch md:items-end gap-3 bg-white/10 rounded-2xl p-5 backdrop-blur-xs border border-white/15">
          <div className="text-left md:text-right">
            <p className="text-xs text-emerald-100 uppercase tracking-wider">Starting at</p>
            <p className="text-2xl font-bold">
              {formatINR(therapist?.session_fee || 1500)}
              <span className="text-sm font-normal text-emerald-100"> / session</span>
            </p>
          </div>
          <Link to={`/${therapist?.slug}/book`}>
            <Button
              variant="secondary"
              size="lg"
              className="w-full bg-white text-[#0F5149] hover:bg-emerald-50"
            >
              Book a Session →
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
