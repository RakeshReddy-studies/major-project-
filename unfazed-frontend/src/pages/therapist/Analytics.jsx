import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import axiosInstance from '../../api/axiosInstance';
import { useEntitlement } from '../../hooks/useEntitlement';
import StatCard from '../../components/analytics/StatCard';
import RevenueChart from '../../components/analytics/RevenueChart';
import Button from '../../components/common/Button';
import UpgradePromptModal from '../../components/common/UpgradePromptModal';
import Loader from '../../components/common/Loader';
import { formatINR } from '../../utils/formatCurrency';

export default function Analytics() {
  const { canAccess, getGateInfo, currentTier, availableTiers, switchPlan } = useEntitlement();

  const [overview, setOverview] = useState(null);
  const [advanced, setAdvanced] = useState(null);
  const [loading, setLoading] = useState(true);
  const [upgradeModal, setUpgradeModal] = useState({ open: false, gateInfo: null });
  const [switchingPlan, setSwitchingPlan] = useState(false);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const ovRes = await axiosInstance.get('/analytics/overview');
      setOverview(ovRes.data);

      try {
        const advRes = await axiosInstance.get('/analytics/advanced');
        setAdvanced(advRes.data);
      } catch {
        setAdvanced(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [currentTier?.tier_key]);

  if (loading) return <Loader label="Running MongoDB aggregation pipelines..." />;

  const deepUnlocked = canAccess('advanced_analytics');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Practice Analytics</h1>
          <p className="text-sm text-slate-500">
            Real-time metrics computed directly via MongoDB Aggregation Pipelines.
          </p>
        </div>
        {!deepUnlocked && (
          <Button
            variant="amber"
            size="sm"
            onClick={() =>
              setUpgradeModal({ open: true, gateInfo: getGateInfo('advanced_analytics') })
            }
          >
            Unlock Deep Analytics 🔒
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Gross Revenue"
          value={formatINR(overview?.revenue?.grossRevenue || 0)}
          subtitle="Paid"
        />
        <StatCard
          title="Platform Fees"
          value={formatINR(overview?.revenue?.platformFees || 0)}
          subtitle="Config-Driven"
          accent="slate"
        />
        <StatCard
          title="Active Clients"
          value={overview?.clients?.active || 0}
          subtitle={`${overview?.clients?.breakdown?.onboarding || 0} onboarding`}
        />
        <StatCard
          title="No-Show Rate"
          value={`${overview?.sessions?.noShowRate || 0}%`}
          subtitle={`${overview?.sessions?.noShowSessions || 0} / ${
            overview?.sessions?.totalSessions || 0
          }`}
          accent="amber"
        />
      </div>

      <RevenueChart data={overview?.revenueTrend || []} />

      {/* Gated Advanced Analytics Section */}
      {deepUnlocked && advanced ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Revenue by Purpose (Packages vs Sessions)
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={advanced.revenueByPurpose || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="purpose" />
                  <YAxis tickFormatter={(v) => `₹${v}`} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="revenue" fill="#0F5149" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">Top Booked Services</h3>
            <div className="space-y-2.5">
              {(advanced.topServices || []).map((s) => (
                <div
                  key={s.service}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{s.service}</p>
                    <p className="text-xs text-slate-500">{s.bookings} bookings</p>
                  </div>
                  <span className="font-bold text-[#0F5149]">
                    {formatINR(s.estimatedValue)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-amber-900">
            Advanced Analytics (Package Split, Service Breakdown & Outcome Trends) is Locked
          </p>
          <p className="text-xs text-amber-800 max-w-xl mx-auto">
            Centralized EntitlementService gated this route on your current plan ({currentTier?.name}).
          </p>
          <Button
            variant="amber"
            size="sm"
            onClick={() =>
              setUpgradeModal({ open: true, gateInfo: getGateInfo('advanced_analytics') })
            }
          >
            Upgrade to Unlock
          </Button>
        </div>
      )}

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
