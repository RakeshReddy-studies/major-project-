import Modal from './Modal';
import Button from './Button';
import { formatINR } from '../../utils/formatCurrency';

/**
 * Displayed whenever a gated feature or tier cap is hit (either proactively via useEntitlement
 * or reactively on HTTP 403 FEATURE_GATED).
 */
export default function UpgradePromptModal({
  isOpen,
  onClose,
  gateInfo,
  availableTiers = [],
  currentTier,
  onSelectPlan,
  switching = false,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Upgrade Practice Plan" maxWidth="max-w-2xl">
      <div className="space-y-5">
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
            Entitlement Gate Triggered
          </p>
          <p className="mt-1 text-sm text-amber-900 font-medium">
            {gateInfo?.reason || 'This capability requires a higher practice tier.'}
          </p>
          {currentTier && (
            <p className="mt-1 text-xs text-amber-700">
              Current Plan: <span className="font-semibold">{currentTier.name}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {availableTiers.map((tier) => {
            const isCurrent = currentTier?.tier_key === tier.tier_key;
            return (
              <div
                key={tier._id}
                className={`rounded-xl border p-4 flex flex-col justify-between ${
                  isCurrent
                    ? 'border-[#0F5149] bg-[#F0FDF9]'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900">{tier.name}</h4>
                    {isCurrent && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0F5149] text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-lg font-bold text-[#0F5149]">
                    {tier.monthly_price === 0 ? 'Free' : `${formatINR(tier.monthly_price)}/mo`}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{tier.tagline}</p>

                  <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                    <li>
                      • Clients:{' '}
                      {tier.caps?.max_active_clients === -1
                        ? 'Unlimited'
                        : tier.caps?.max_active_clients}
                    </li>
                    <li>• Fee: {(tier.platform_fee_rate * 100).toFixed(1)}%</li>
                    <li>
                      • SOAP/DAP Notes:{' '}
                      {tier.feature_flags?.structured_notes ? 'Included' : 'Locked'}
                    </li>
                    <li>
                      • Deep Analytics:{' '}
                      {tier.feature_flags?.advanced_analytics ? 'Included' : 'Locked'}
                    </li>
                    <li>
                      • Custom Intake:{' '}
                      {tier.feature_flags?.custom_intake_builder ? 'Included' : 'Locked'}
                    </li>
                  </ul>
                </div>

                <Button
                  className="mt-4 w-full"
                  variant={isCurrent ? 'outline' : 'primary'}
                  size="sm"
                  disabled={isCurrent || switching}
                  onClick={() => onSelectPlan(tier._id)}
                >
                  {isCurrent ? 'Current Plan' : `Switch to ${tier.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
