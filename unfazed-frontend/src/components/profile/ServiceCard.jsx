import { Link } from 'react-router-dom';
import Button from '../common/Button';
import { formatINR } from '../../utils/formatCurrency';

export default function ServiceCard({ service, slug }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between shadow-2xs hover:border-[#0F5149]/40 transition-colors">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {service.duration_minutes} mins
          </span>
          <span className="text-xs font-medium capitalize text-[#0F5149]">
            {service.mode === 'in_person' ? 'In-Person' : 'Video Session'}
          </span>
        </div>
        <h3 className="mt-4 text-lg font-bold text-slate-900">{service.title}</h3>
        <p className="mt-2 text-sm text-slate-600">{service.description}</p>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
        <span className="text-xl font-bold text-slate-900">{formatINR(service.price)}</span>
        <Link to={`/${slug}/book?duration=${service.duration_minutes}&service=${encodeURIComponent(service.title)}`}>
          <Button size="sm">Select & Book</Button>
        </Link>
      </div>
    </div>
  );
}
