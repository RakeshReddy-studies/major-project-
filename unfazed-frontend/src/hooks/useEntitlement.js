import { useState, useEffect, useCallback } from 'react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';

/**
 * Frontend entitlement hook.
 * Consumes centralized backend EntitlementService output — never hardcodes tier checks.
 */
export function useEntitlement() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchEntitlements = useCallback(async () => {
    if (!user || user.role !== 'therapist') return;
    setLoading(true);
    try {
      const res = await axiosInstance.get('/therapists/entitlements');
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch entitlements:', err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchEntitlements();
  }, [fetchEntitlements]);

  const canAccess = useCallback(
    (featureKey) => {
      if (!data?.entitlements) return false;
      return Boolean(data.entitlements[featureKey]?.allowed);
    },
    [data]
  );

  const getGateInfo = useCallback(
    (featureKey) => {
      return (
        data?.entitlements?.[featureKey] || {
          allowed: false,
          featureKey,
          reason: 'Feature is gated on your current subscription tier.',
          upgradeRequired: true,
        }
      );
    },
    [data]
  );

  const switchPlan = useCallback(
    async (tierId) => {
      const res = await axiosInstance.post('/therapists/subscription/switch', { tierId });
      setData({
        current_tier: res.data.current_tier,
        usage: res.data.usage,
        entitlements: res.data.entitlements,
        available_tiers: res.data.available_tiers,
      });
      return res.data;
    },
    []
  );

  return {
    entitlementData: data,
    currentTier: data?.current_tier || null,
    usage: data?.usage || null,
    availableTiers: data?.available_tiers || [],
    loading,
    canAccess,
    getGateInfo,
    switchPlan,
    refreshEntitlements: fetchEntitlements,
  };
}
