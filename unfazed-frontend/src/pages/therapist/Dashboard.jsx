import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { useEntitlement } from '../../hooks/useEntitlement';
import StatCard from '../../components/analytics/StatCard';
import Button from '../../components/common/Button';
import UpgradePromptModal from '../../components/common/UpgradePromptModal';
import Loader from '../../components/common/Loader';
import { formatINR } from '../../utils/formatCurrency';

export default function Dashboard() {
  const { profile, refreshProfile } = useAuth();
  const {
    currentTier,
    usage,
    availableTiers,
    switchPlan,
    getGateInfo,
    refreshEntitlements,
  } = useEntitlement();

  const [analytics, setAnalytics] = useState(null);
  const [packages, setPackages] = useState([]);
  const [leads, setLeads] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [profileForm, setProfileForm] = useState({
    name: '',
    slug: '',
    credentials: '',
    bio: '',
    session_fee: 1500,
    gstin: '',
    specializations: '',
    languages: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [pkgForm, setPkgForm] = useState({
    name: '',
    session_count: 6,
    total_price: 7800,
    validity_days: 90,
  });

  const [upgradeModal, setUpgradeModal] = useState({ open: false, gateInfo: null });
  const [switchingPlan, setSwitchingPlan] = useState(false);

  const loadDashboard = async () => {
    try {
      const [anRes, pkgRes, leadRes, notifRes] = await Promise.all([
        axiosInstance.get('/analytics/overview'),
        axiosInstance.get('/payments/packages'),
        axiosInstance.get('/therapists/leads'),
        axiosInstance.get('/therapists/notifications'),
      ]);
      setAnalytics(anRes.data);
      setPackages(pkgRes.data.packages || []);
      setLeads(leadRes.data.leads || []);
      setNotifications(notifRes.data.events || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (profile) {
      setProfileForm({
        name: profile.name || '',
        slug: profile.slug || '',
        credentials: profile.credentials || '',
        bio: profile.bio || '',
        session_fee: profile.session_fee || 1500,
        gstin: profile.gstin || '',
        specializations: (profile.specializations || []).join(', '),
        languages: (profile.languages || []).join(', '),
      });
    }
  }, [profile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    try {
      await axiosInstance.put('/therapists/profile', {
        ...profileForm,
        session_fee: Number(profileForm.session_fee),
        specializations: profileForm.specializations
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        languages: profileForm.languages
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await refreshProfile();
      setProfileMsg('Profile updated successfully!');
    } catch (err) {
      setProfileMsg(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/payments/packages', {
        ...pkgForm,
        session_count: Number(pkgForm.session_count),
        total_price: Number(pkgForm.total_price),
        validity_days: Number(pkgForm.validity_days),
      });
      setPkgForm({ name: '', session_count: 6, total_price: 7800, validity_days: 90 });
      loadDashboard();
    } catch (err) {
      if (err.response?.data?.code === 'FEATURE_GATED') {
        setUpgradeModal({ open: true, gateInfo: err.response.data });
      }
    }
  };

  const handleConvertLead = async (leadId) => {
    try {
      await axiosInstance.post(`/therapists/leads/${leadId}/convert`);
      loadDashboard();
      refreshEntitlements();
    } catch (err) {
      if (err.response?.data?.code === 'FEATURE_GATED') {
        setUpgradeModal({ open: true, gateInfo: err.response.data });
      }
    }
  };

  const handlePlanSwitch = async (tierId) => {
    setSwitchingPlan(true);
    try {
      await switchPlan(tierId);
      setUpgradeModal({ open: false, gateInfo: null });
    } finally {
      setSwitchingPlan(false);
    }
  };

  if (loading) return <Loader label="Loading Therapist Dashboard..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Practice Hub — {profile?.name}
          </h1>
          <p className="text-sm text-slate-500">
            Manage your branded link, clients, session packages, and centralized subscription tier.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {currentTier && (
            <button
              onClick={() =>
                setUpgradeModal({
                  open: true,
                  gateInfo: getGateInfo('structured_notes'),
                })
              }
              className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              Plan: {currentTier.name} •{' '}
              {currentTier.caps?.max_active_clients === -1
                ? `${usage?.active_clients || 0} clients (Unlimited)`
                : `${usage?.active_clients || 0}/${currentTier.caps?.max_active_clients} clients`}
            </button>
          )}
          {profile?.slug && (
            <Link to={`/${profile.slug}`}>
              <Button variant="secondary" size="sm">
                Open Branded Link (/{profile.slug}) ↗
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Net Practice Revenue"
          value={formatINR(analytics?.revenue?.netRevenue || 0)}
          subtitle={`${analytics?.revenue?.paymentCount || 0} paid`}
        />
        <StatCard
          title="Active Clients"
          value={analytics?.clients?.active || 0}
          subtitle="CRM"
        />
        <StatCard
          title="Scheduled Sessions"
          value={analytics?.sessions?.scheduledSessions || 0}
          subtitle={`${analytics?.sessions?.completedSessions || 0} completed`}
        />
        <StatCard
          title="No-Show Rate"
          value={`${analytics?.sessions?.noShowRate || 0}%`}
          subtitle="Aggregated"
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile & Branded Link Settings */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Branded Profile & Link Settings</h2>
            {profileMsg && <span className="text-xs font-medium text-emerald-700">{profileMsg}</span>}
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Display Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Branded Slug (unfazed.in/...)
                </label>
                <input
                  type="text"
                  value={profileForm.slug}
                  onChange={(e) => setProfileForm({ ...profileForm, slug: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Credentials</label>
                <input
                  type="text"
                  value={profileForm.credentials}
                  onChange={(e) => setProfileForm({ ...profileForm, credentials: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Session Fee (INR)</label>
                <input
                  type="number"
                  value={profileForm.session_fee}
                  onChange={(e) => setProfileForm({ ...profileForm, session_fee: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">GSTIN (optional)</label>
                <input
                  type="text"
                  placeholder="29ABCDE1234F1Z5"
                  value={profileForm.gstin}
                  onChange={(e) => setProfileForm({ ...profileForm, gstin: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Specializations (comma separated)
                </label>
                <input
                  type="text"
                  value={profileForm.specializations}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, specializations: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Languages (comma separated)
                </label>
                <input
                  type="text"
                  value={profileForm.languages}
                  onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Practice Bio</label>
              <textarea
                rows={3}
                value={profileForm.bio}
                onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </form>
        </div>

        {/* Packages & Leads */}
        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">Session Packages (3 / 6 / 12)</h2>
            <div className="space-y-2">
              {packages.map((p) => (
                <div
                  key={p._id}
                  className="rounded-xl bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-slate-500">
                      {p.session_count} sessions • {formatINR(p.per_session_rate)}/ea
                    </p>
                  </div>
                  <span className="font-bold text-[#0F5149]">{formatINR(p.total_price)}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreatePackage} className="space-y-2.5 pt-2 border-t border-slate-100">
              <input
                type="text"
                placeholder="Package Title (e.g. 6-Session Pack)"
                value={pkgForm.name}
                onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={pkgForm.session_count}
                  onChange={(e) => setPkgForm({ ...pkgForm, session_count: Number(e.target.value) })}
                  className="rounded-xl border border-slate-200 px-2 py-1.5 text-xs bg-white"
                >
                  <option value={3}>3 sessions</option>
                  <option value={6}>6 sessions</option>
                  <option value={12}>12 sessions</option>
                </select>
                <input
                  type="number"
                  placeholder="Price INR"
                  value={pkgForm.total_price}
                  onChange={(e) => setPkgForm({ ...pkgForm, total_price: e.target.value })}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="Days"
                  value={pkgForm.validity_days}
                  onChange={(e) => setPkgForm({ ...pkgForm, validity_days: e.target.value })}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="w-full">
                + Add Care Package
              </Button>
            </form>
          </div>

          {/* Leads */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <h2 className="text-base font-bold text-slate-900">Branded Link Leads ({leads.length})</h2>
            {leads.length === 0 ? (
              <p className="text-xs text-slate-500">No leads submitted yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {leads.map((lead) => (
                  <div
                    key={lead._id}
                    className="rounded-xl border border-slate-200 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{lead.name}</span>
                      <span className="capitalize px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {lead.status}
                      </span>
                    </div>
                    <p className="text-slate-500">{lead.concern || lead.email}</p>
                    {lead.status !== 'converted' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleConvertLead(lead._id)}
                      >
                        Convert to Client
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notification Event Stream */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <h2 className="text-base font-bold text-slate-900">Notification Events (WhatsApp Stub + Email)</h2>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">
                Domain events (booking confirmed, 24h reminder, follow-ups) appear here.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {notifications.slice(0, 6).map((evt, idx) => (
                  <div key={idx} className="rounded-lg bg-slate-50 p-2.5 text-[11px]">
                    <p className="font-semibold text-[#0F5149]">
                      {evt.eventType || evt.template}
                    </p>
                    <p className="text-slate-500">
                      {evt.summary?.clientName || evt.phone} •{' '}
                      {new Date(evt.timestamp || evt.queuedAt).toLocaleTimeString()}
                    </p>
                  </div>
                ))}
              </div>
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
        onSelectPlan={handlePlanSwitch}
        switching={switchingPlan}
      />
    </div>
  );
}
