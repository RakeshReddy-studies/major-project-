/**
 * Structured clinical templates for SOAP and DAP formats.
 */
export default function SoapTemplate({ format = 'soap', values = {}, onChange }) {
  const fields =
    format === 'dap'
      ? [
          { key: 'data', label: 'D — Data (Observations & Client Report)' },
          { key: 'assessment', label: 'A — Assessment (Clinical Impression)' },
          { key: 'plan', label: 'P — Plan (Homework & Next Steps)' },
        ]
      : [
          { key: 'subjective', label: 'S — Subjective (Client Narrative)' },
          { key: 'objective', label: 'O — Objective (Observed Affect & Behavior)' },
          { key: 'assessment', label: 'A — Assessment (Clinical Formulation)' },
          { key: 'plan', label: 'P — Plan (Intervention & Next Session)' },
        ];

  const handleFieldChange = (key, val) => {
    onChange({
      ...values,
      [key]: val,
    });
  };

  return (
    <div className="space-y-3">
      {fields.map((f) => (
        <div key={f.key}>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
            {f.label}
          </label>
          <textarea
            rows={2}
            value={values[f.key] || ''}
            onChange={(e) => handleFieldChange(f.key, e.target.value)}
            placeholder={`Enter ${f.label.toLowerCase()}...`}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#0F5149]"
          />
        </div>
      ))}
    </div>
  );
}
