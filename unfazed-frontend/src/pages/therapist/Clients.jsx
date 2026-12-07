import { useEffect, useState, useCallback } from 'react';
import axiosInstance from '../../api/axiosInstance';
import { useEntitlement } from '../../hooks/useEntitlement';
import ClientTable from '../../components/crm/ClientTable';
import ClientCard from '../../components/crm/ClientCard';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import UpgradePromptModal from '../../components/common/UpgradePromptModal';
import Loader from '../../components/common/Loader';

export default function Clients() {
  const {
    canAccess,
    getGateInfo,
    currentTier,
    availableTiers,
    switchPlan,
    refreshEntitlements,
  } = useEntitlement();

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newClient, setNewClient] = useState({ name: '', email: '', phone: '', tags: '' });

  // Dynamic Intake Builder (Stretch, gated via custom_intake_builder)
  const [builderOpen, setBuilderOpen] = useState(false);
  const [intakeFields, setIntakeFields] = useState([
    { field_key: 'sleep_quality', label: 'Current Sleep Quality (1-10)', type: 'number', required: false },
  ]);

  const [upgradeModal, setUpgradeModal] = useState({ open: false, gateInfo: null });
  const [switchingPlan, setSwitchingPlan] = useState(false);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get('/clients', {
        params: { search, status: statusFilter, sortBy, sortDir },
      });
      setClients(data.clients || []);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sortBy, sortDir]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleOpenAddClient = () => {
    if (!canAccess('active_client_cap')) {
      setUpgradeModal({ open: true, gateInfo: getGateInfo('active_client_cap') });
      return;
    }
    setAddOpen(true);
  };

  const handleCreateClient = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/clients', {
        ...newClient,
        tags: newClient.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setAddOpen(false);
      setNewClient({ name: '', email: '', phone: '', tags: '' });
      fetchClients();
      refreshEntitlements();
    } catch (err) {
      if (err.response?.data?.code === 'FEATURE_GATED') {
        setAddOpen(false);
        setUpgradeModal({ open: true, gateInfo: err.response.data });
      }
    }
  };

  const handleSelectClient = async (clientId) => {
    const { data } = await axiosInstance.get(`/clients/${clientId}`);
    setSelectedDetail(data);
  };

  const handleStatusChange = async (clientId, status) => {
    await axiosInstance.patch(`/clients/${clientId}`, { status });
    handleSelectClient(clientId);
    fetchClients();
    refreshEntitlements();
  };

  const handleDownloadInvoice = async (paymentId) => {
    const res = await axiosInstance.get(`/payments/${paymentId}/invoice`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `invoice-${paymentId}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleOpenIntakeBuilder = () => {
    if (!canAccess('custom_intake_builder')) {
      setUpgradeModal({ open: true, gateInfo: getGateInfo('custom_intake_builder') });
      return;
    }
    setBuilderOpen(true);
  };

  const handleSaveIntakeSchema = async () => {
    try {
      await axiosInstance.put('/therapists/intake-schema', { intake_schema: intakeFields });
      setBuilderOpen(false);
    } catch (err) {
      if (err.response?.data?.code === 'FEATURE_GATED') {
        setBuilderOpen(false);
        setUpgradeModal({ open: true, gateInfo: err.response.data });
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Client CRM & Intake</h1>
          <p className="text-sm text-slate-500">
            Track onboarding, consent audits, session history, and clinical context.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={handleOpenIntakeBuilder}>
            Customize Intake Form {!canAccess('custom_intake_builder') && '🔒'}
          </Button>
          <Button onClick={handleOpenAddClient}>+ Add Client</Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by client name, email, or tag..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="onboarding">Onboarding</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? (
        <Loader label="Loading clients..." />
      ) : (
        <ClientTable
          clients={clients}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={handleSort}
          onSelectClient={handleSelectClient}
        />
      )}

      {selectedDetail && (
        <ClientCard
          detail={selectedDetail}
          onClose={() => setSelectedDetail(null)}
          onStatusChange={handleStatusChange}
          onDownloadInvoice={handleDownloadInvoice}
        />
      )}

      {/* Add Client Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add New Client">
        <form onSubmit={handleCreateClient} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={newClient.name}
              onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={newClient.email}
              onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
            <input
              type="text"
              value={newClient.phone}
              onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tags (comma separated)
            </label>
            <input
              type="text"
              placeholder="CBT, Anxiety, Evening-Slot"
              value={newClient.tags}
              onChange={(e) => setNewClient({ ...newClient, tags: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <Button type="submit" className="w-full">
            Create Client Record
          </Button>
        </form>
      </Modal>

      {/* Dynamic Intake Builder Modal */}
      <Modal
        isOpen={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Dynamic Intake Form Builder (JSON Schema)"
      >
        <div className="space-y-4">
          {intakeFields.map((f, idx) => (
            <div key={idx} className="grid grid-cols-3 gap-2 items-center">
              <input
                type="text"
                value={f.label}
                onChange={(e) => {
                  const next = [...intakeFields];
                  next[idx].label = e.target.value;
                  next[idx].field_key = e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '_');
                  setIntakeFields(next);
                }}
                placeholder="Question Label"
                className="col-span-2 rounded-xl border border-slate-200 px-3 py-1.5 text-sm"
              />
              <select
                value={f.type}
                onChange={(e) => {
                  const next = [...intakeFields];
                  next[idx].type = e.target.value;
                  setIntakeFields(next);
                }}
                className="rounded-xl border border-slate-200 px-2 py-1.5 text-sm bg-white"
              >
                <option value="text">Text</option>
                <option value="textarea">Long Text</option>
                <option value="number">Number</option>
              </select>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setIntakeFields([
                ...intakeFields,
                { field_key: `custom_${intakeFields.length + 1}`, label: '', type: 'text', required: false },
              ])
            }
          >
            + Add Custom Question
          </Button>
          <Button onClick={handleSaveIntakeSchema} className="w-full">
            Save Intake Template
          </Button>
        </div>
      </Modal>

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
