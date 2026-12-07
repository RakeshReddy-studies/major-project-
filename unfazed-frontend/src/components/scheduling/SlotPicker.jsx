import { formatSlotInTimezone } from '../../utils/timezone';

export default function SlotPicker({
  slots = [],
  selectedSlot,
  onSelectSlot,
  clientTimezone,
  loading = false,
}) {
  if (loading) {
    return (
      <div className="py-8 text-center text-sm text-slate-500">
        Checking live availability...
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center">
        <p className="text-sm font-medium text-slate-700">
          No open slots available for this date.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Try another date or join the waitlist below to get notified if a slot opens up.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      {slots.map((slot) => {
        const isSelected = selectedSlot?.start_time === slot.start_time;
        return (
          <button
            key={slot.start_time}
            type="button"
            onClick={() => onSelectSlot(slot)}
            className={`px-3 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
              isSelected
                ? 'bg-[#0F5149] text-white border-[#0F5149] shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F5149] hover:bg-[#F0FDF9]'
            }`}
          >
            {formatSlotInTimezone(slot.start_time, clientTimezone, 'hh:mm a')}
          </button>
        );
      })}
    </div>
  );
}
