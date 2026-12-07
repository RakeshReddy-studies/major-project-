import { useState } from 'react';
import { format } from 'date-fns';
import Button from '../common/Button';
import ChatWindow from '../chat/ChatWindow';
import { formatINR } from '../../utils/formatCurrency';

export default function ClientCard({
  detail,
  onClose,
  onStatusChange,
  onDownloadInvoice,
}) {
  const [activeTab, setActiveTab] = useState('overview');

  if (!detail) return null;
  const { client, sessions = [], payments = [], notes = [], packages = [] } = detail;

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-xl font-bold text-slate-900">{client.name}</h3>
          <p className="text-sm text-slate-500">
            {client.email} {client.phone ? `• ${client.phone}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={client.status}
            onChange={(e) => onStatusChange(client._id, e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm bg-white"
          >
            <option value="onboarding">Onboarding</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
        {['overview', 'sessions', 'payments', 'notes', 'chat'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium capitalize cursor-pointer ${
              activeTab === tab
                ? 'bg-[#0F5149] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
          <div className="rounded-xl bg-slate-50 p-4 space-y-2">
            <h4 className="font-semibold text-slate-900">Intake Summary</h4>
            {client.intake?.completed ? (
              <>
                <p>
                  <span className="text-slate-500">Presenting Concern:</span>{' '}
                  {client.intake.presenting_concern || 'N/A'}
                </p>
                <p>
                  <span className="text-slate-500">Therapy History:</span>{' '}
                  {client.intake.therapy_history || 'N/A'}
                </p>
                <p>
                  <span className="text-slate-500">Goals:</span> {client.intake.goals || 'N/A'}
                </p>
                <p>
                  <span className="text-slate-500">City / Age:</span>{' '}
                  {client.intake.demographics?.city || '—'} /{' '}
                  {client.intake.demographics?.age || '—'}
                </p>
              </>
            ) : (
              <p className="text-amber-700">Intake form has not been completed yet.</p>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-4 space-y-2">
            <h4 className="font-semibold text-slate-900">Digital Consent Audit</h4>
            {client.consent?.accepted ? (
              <>
                <p className="text-emerald-700 font-medium">✓ Informed Consent Signed</p>
                <p>
                  <span className="text-slate-500">Signature:</span>{' '}
                  {client.consent.signature_name}
                </p>
                <p>
                  <span className="text-slate-500">Timestamp:</span>{' '}
                  {format(new Date(client.consent.timestamp), 'dd MMM yyyy, hh:mm a')}
                </p>
                <p>
                  <span className="text-slate-500">Version / IP:</span>{' '}
                  {client.consent.consent_version} ({client.consent.ip_address})
                </p>
              </>
            ) : (
              <p className="text-amber-700">Consent record pending client signature.</p>
            )}

            {packages.length > 0 && (
              <div className="pt-2 border-t border-slate-200 mt-3">
                <p className="font-semibold text-slate-900">Packages</p>
                {packages.map((p) => (
                  <p key={p._id} className="text-xs text-slate-600 mt-1">
                    {p.package_name}: {p.remaining_sessions}/{p.total_sessions} sessions left (
                    {p.status})
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="space-y-2.5">
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500">No sessions recorded.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s._id}
                className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{s.service_title}</p>
                  <p className="text-xs text-slate-500">
                    {format(new Date(s.start_time), 'dd MMM yyyy, hh:mm a')} ({s.duration_minutes}m)
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-medium capitalize bg-slate-100 text-slate-700">
                  {s.status} • {s.payment_status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="space-y-2.5">
          {payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payment history yet.</p>
          ) : (
            payments.map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {p.invoice_number || 'Pending Invoice'} — {formatINR(p.total_amount)}
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    {p.purpose} • Status: {p.status}
                  </p>
                </div>
                {p.status === 'paid' && (
                  <Button size="sm" variant="outline" onClick={() => onDownloadInvoice(p._id)}>
                    GST Invoice PDF
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="space-y-3">
          {notes.length === 0 ? (
            <p className="text-sm text-slate-500">No clinical notes for this client yet.</p>
          ) : (
            notes.map((n) => (
              <div key={n._id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{n.title}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium uppercase ${
                      n.type === 'private'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {n.type} ({n.format})
                  </span>
                </div>
                <div
                  className="text-sm text-slate-600 prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: n.content || '' }}
                />
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'chat' && (
        <ChatWindow peerId={client._id} peerName={client.name} />
      )}
    </div>
  );
}
