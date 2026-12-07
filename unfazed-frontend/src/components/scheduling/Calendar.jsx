import { useMemo } from 'react';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enIN } from 'date-fns/locale';

const locales = { 'en-IN': enIN };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales,
});

export default function Calendar({ sessions = [], onSelectEvent }) {
  const events = useMemo(
    () =>
      sessions
        .filter((s) => s.status !== 'cancelled')
        .map((s) => ({
          id: s._id,
          title: `${s.client_id?.name || 'Client'} — ${s.service_title}`,
          start: new Date(s.start_time),
          end: new Date(s.end_time),
          resource: s,
        })),
    [sessions]
  );

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs">
      <div className="h-[520px]">
        <BigCalendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          defaultView="week"
          views={['month', 'week', 'day']}
          onSelectEvent={(evt) => onSelectEvent && onSelectEvent(evt.resource)}
        />
      </div>
    </div>
  );
}
