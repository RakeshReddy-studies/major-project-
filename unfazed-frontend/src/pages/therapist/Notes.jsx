import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import axiosInstance from '../../api/axiosInstance';
import { useEntitlement } from '../../hooks/useEntitlement';
import NoteEditor from '../../components/notes/NoteEditor';
import SoapTemplate from '../../components/notes/SoapTemplate';
import Button from '../../components/common/Button';
import UpgradePromptModal from '../../components/common/UpgradePromptModal';
import Loader from '../../components/common/Loader';

export default function Notes() {
  const { canAccess, getGateInfo, currentTier, availableTiers, switchPlan } = useEntitlement();

  const [clients, setClients] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterClient, setFilterClient] = useState('');
  const [filterType, setFilterType] = useState('');

  const [form, setForm] = useState({
    client_id: '',
    type: 'private',
    format: 'freeform',
    title: '',
    content: '',
    structured_fields: {},
  });
  const [saving, setSaving] = useState(false);

  const [upgradeModal, setUpgradeModal] = useState({ open: false, gateInfo: null });
  const [switchingPlan, setSwitchingPlan] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, nRes] = await Promise.all([
        axiosInstance.get('/clients'),
        axiosInstance.get('/notes/therapist', {
          params: {
            client_id: filterClient || undefined,
            type: filterType || undefined,
          },
        }),
      ]);
      const clientList = cRes.data.clients || [];
      setClients(clientList);
      setNotes(nRes.data.notes || []);
      if (!form.client_id && clientList.length > 0) {
        setForm((f) => ({ ...f, client_id: clientList[0]._id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterClient, filterType]);

  const handleFormatChange = (nextFormat) => {
    if (nextFormat !== 'freeform' && !canAccess('structured_notes')) {
      setUpgradeModal({ open: true, gateInfo: getGateInfo('structured_notes') });
      return;
    }
    setForm((f) => ({ ...f, format: nextFormat }));
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!form.client_id || !form.title) return;
    setSaving(true);
    try {
      await axiosInstance.post('/notes', form);
      setForm((f) => ({
        ...f,
        title: '',
        content: '',
        structured_fields: {},
      }));
      loadData();
    } catch (err) {
      if (err.response?.data?.code === 'FEATURE_GATED') {
        setUpgradeModal({ open: true, gateInfo: err.response.data });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (id) => {
    await axiosInstance.delete(`/notes/${id}`);
    loadData();
  };

  if (loading) return <Loader label="Loading clinical notes..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Clinical Documentation</h1>
        <p className="text-sm text-slate-500">
          Private clinical notes stay strictly isolated at the API layer; only Shared notes appear in the Client Portal.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Note Composer */}
        <form
          onSubmit={handleSaveNote}
          className="lg:col-span-3 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">New Session Note</h2>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              {['private', 'shared'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm({ ...form, type: t })}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    form.type === t
                      ? t === 'private'
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#0F5149] text-white'
                      : 'text-slate-600'
                  }`}
                >
                  {t === 'private' ? '🔒 Private (Therapist Only)' : '✓ Shared with Client'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Client</label>
              <select
                required
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Note Format (Tier-Gated SOAP/DAP)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {['freeform', 'soap', 'dap'].map((fmt) => {
                  const locked = fmt !== 'freeform' && !canAccess('structured_notes');
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleFormatChange(fmt)}
                      className={`py-2 rounded-xl border text-xs font-semibold uppercase cursor-pointer ${
                        form.format === fmt
                          ? 'bg-[#0F5149] text-white border-[#0F5149]'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {fmt} {locked && '🔒'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Note Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Session 4 — Cognitive Restructuring & Homework"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          {form.format === 'freeform' ? (
            <NoteEditor
              value={form.content}
              onChange={(html) => setForm((f) => ({ ...f, content: html }))}
            />
          ) : (
            <SoapTemplate
              format={form.format}
              values={form.structured_fields}
              onChange={(sf) => setForm((f) => ({ ...f, structured_fields: sf }))}
            />
          )}

          <Button type="submit" disabled={saving || !form.client_id} className="w-full">
            {saving ? 'Saving Note...' : `Save ${form.type.toUpperCase()} Note`}
          </Button>
        </form>

        {/* Notes History */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex gap-2">
            <select
              value={filterClient}
              onChange={(e) => setFilterClient(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="">All Clients</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="">All Visibility</option>
              <option value="private">Private Only</option>
              <option value="shared">Shared Only</option>
            </select>
          </div>

          <div className="space-y-3 max-h-[640px] overflow-y-auto">
            {notes.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-sm text-slate-500">
                No notes found.
              </div>
            ) : (
              notes.map((n) => (
                <div
                  key={n._id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-slate-900">{n.title}</p>
                      <p className="text-xs text-slate-500">
                        {n.client_id?.name} • {format(new Date(n.createdAt), 'dd MMM yyyy')}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        n.type === 'private'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {n.type} • {n.format}
                    </span>
                  </div>

                  {n.format === 'freeform' ? (
                    <div
                      className="text-xs text-slate-600 prose prose-xs max-w-none"
                      dangerouslySetInnerHTML={{ __html: n.content || '' }}
                    />
                  ) : (
                    <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-2.5 rounded-xl">
                      {Object.entries(n.structured_fields || {})
                        .filter(([, val]) => Boolean(val))
                        .map(([k, val]) => (
                          <p key={k}>
                            <span className="font-semibold uppercase text-slate-700">{k}:</span>{' '}
                            {val}
                          </p>
                        ))}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n._id)}
                      className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <UpgradePromptModal
        isOpen={upgradeModal.open}
        onClose={() => setUpgradeModal({ open: false, gateInfo: null })}
        gateInfo={upgradeModal.gateInfo}
        availableTiers={availableTiers}
        currentTier={currentTier}
        onSelectPlan={async (tierId) => {
          setSwitchingPlan(true);
          await switchPlan(tierId);
          setSwitchingPlan(false);
          setUpgradeModal({ open: false, gateInfo: null });
        }}
        switching={switchingPlan}
      />
    </div>
  );
}
