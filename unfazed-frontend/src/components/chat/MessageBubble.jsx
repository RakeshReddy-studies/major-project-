import { format } from 'date-fns';

export default function MessageBubble({ message, isMine }) {
  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
          isMine
            ? 'bg-[#0F5149] text-white rounded-br-sm'
            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
        }`}
      >
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        <div
          className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
            isMine ? 'text-emerald-100' : 'text-slate-400'
          }`}
        >
          <span>{format(new Date(message.createdAt || Date.now()), 'hh:mm a')}</span>
          {isMine && <span>{message.read_at ? '✓✓ Read' : '✓ Sent'}</span>}
        </div>
      </div>
    </div>
  );
}
