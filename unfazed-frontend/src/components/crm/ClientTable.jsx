import { format } from 'date-fns';

export default function ClientTable({
  clients = [],
  sortBy,
  sortDir,
  onSort,
  onSelectClient,
}) {
  const renderSortIcon = (col) => {
    if (sortBy !== col) return '↕';
    return sortDir === 'asc' ? '↑' : '↓';
  };

  const statusBadge = (status) => {
    const map = {
      active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      onboarding: 'bg-amber-50 text-amber-700 border-amber-200',
      inactive: 'bg-slate-100 text-slate-600 border-slate-200',
      archived: 'bg-rose-50 text-rose-700 border-rose-200',
    };
    return map[status] || map.onboarding;
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th
                className="px-5 py-3.5 cursor-pointer hover:text-slate-900"
                onClick={() => onSort('name')}
              >
                Client {renderSortIcon('name')}
              </th>
              <th
                className="px-5 py-3.5 cursor-pointer hover:text-slate-900"
                onClick={() => onSort('last_session_at')}
              >
                Last Session {renderSortIcon('last_session_at')}
              </th>
              <th
                className="px-5 py-3.5 cursor-pointer hover:text-slate-900"
                onClick={() => onSort('status')}
              >
                Status {renderSortIcon('status')}
              </th>
              <th className="px-5 py-3.5">Tags</th>
              <th className="px-5 py-3.5">Intake & Consent</th>
              <th className="px-5 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {clients.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                  No clients match your current filters.
                </td>
              </tr>
            ) : (
              clients.map((c) => (
                <tr
                  key={c._id}
                  onClick={() => onSelectClient(c._id)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {c.last_session_at
                      ? format(new Date(c.last_session_at), 'dd MMM yyyy')
                      : 'No sessions yet'}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${statusBadge(
                        c.status
                      )}`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      {(c.tags || []).slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    {c.consent?.accepted ? (
                      <span className="text-xs font-medium text-emerald-700">
                        ✓ Consent Signed
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-amber-600">
                        Pending Intake
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-xs font-semibold text-[#0F5149] hover:underline">
                      View Profile →
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
