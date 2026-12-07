export default function Loader({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-500">
      <div className="h-8 w-8 rounded-full border-3 border-[#E6F4F1] border-t-[#0F5149] animate-spin" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
