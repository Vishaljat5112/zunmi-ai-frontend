import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  CheckCircle2,
  Database,
  Search,
  MessageSquare,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { PricingPlan } from '../../types';
import '../../styles/dashboard.css';

interface UsagePayload {
  conversations?: { used?: number; max?: string | number; percentage?: number };
  messages?: { count?: number; tokensUsed?: number };
  webSearches?: { used?: number; max?: number; percentage?: number };
  storage?: {
    usedBytes?: number;
    usedFormatted?: string;
    maxFormatted?: string;
    percentage?: number;
    itemCount?: number;
  };
  planTier?: string;
}

export const UserUsagePlanPage: React.FC = () => {
  const { conversations, libraryItems, showToast } = useApp();
  const [usage, setUsage] = useState<UsagePayload | null>(null);
  const [activeSub, setActiveSub] = useState<Record<string, unknown> | null>(null);
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>([]);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      apiClient.getMyUsage(),
      apiClient.getMySubscription(),
      apiClient.getPublicPlans()
    ]).then(([usageRes, subRes, plansRes]) => {
      if (!mounted) return;
      if (usageRes.status === 'fulfilled' && usageRes.value.usage) {
        setUsage(usageRes.value.usage as UsagePayload);
      }
      if (subRes.status === 'fulfilled' && subRes.value.subscription) {
        setActiveSub(subRes.value.subscription);
      }
      if (plansRes.status === 'fulfilled' && Array.isArray(plansRes.value.plans)) {
        const mapped: PricingPlan[] = plansRes.value.plans.map((p) => ({
          id: String(p.id),
          name: String(p.name || ''),
          price: String(p.price ?? '$0'),
          billingPeriod: String(p.billingPeriod || 'per month'),
          description: String(p.description || ''),
          features: Array.isArray(p.features) ? (p.features as string[]) : [],
          badge: p.badge ? String(p.badge) : undefined,
          isCurrent: Boolean(p.isCurrent),
          activeSubscribers: Number(p.activeSubscribers || 0)
        }));
        setPricingPlans(mapped);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const currentPlanId = String(activeSub?.planId || activeSub?.plan_id || '');
  const activePlanName = String(
    activeSub?.plan_name ||
    pricingPlans.find((p) => p.id === currentPlanId || p.isCurrent)?.name ||
    usage?.planTier ||
    'Active Plan'
  );

  const conversationCount = Number(usage?.conversations?.used ?? conversations.length);
  const conversationMax = usage?.conversations?.max ?? 'Unlimited';
  const conversationPct = Math.min(100, Math.max(2, Number(usage?.conversations?.percentage ?? 0)));

  const webSearchCount = Number(usage?.webSearches?.used ?? 0);
  const webSearchMax = Number(usage?.webSearches?.max ?? 500);
  const webSearchPct = Math.min(100, Math.max(2, Number(usage?.webSearches?.percentage ?? 0)));

  const storageUsedFormatted = usage?.storage?.usedFormatted || `${libraryItems.length * 24} KB`;
  const storageMaxFormatted = usage?.storage?.maxFormatted || '10 GB';
  const storagePct = Math.min(100, Math.max(2, Number(usage?.storage?.percentage ?? 0)));
  const libraryItemCount = Number(usage?.storage?.itemCount ?? libraryItems.length);
  const tokensUsed = Number(usage?.messages?.tokensUsed ?? 0);

  const handleUpgrade = (planName: string) => {
    showToast(
      `Stripe billing checkout for ${planName} is not configured in this environment. Contact an administrator to update your plan.`,
      'info'
    );
  };

  return (
    <div className="dashboard-page-container">
      {/* Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <CreditCard size={26} color="#A78BFA" />
            Account Usage & Subscription Plan
          </h1>
          <p className="dashboard-subtitle">
            Monitor real-time compute tokens, citation searches executed, library cloud storage, and active plan entitlements.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="badge badge-success" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={14} />
            <span>Active Tier: {activePlanName}</span>
          </div>
        </div>
      </div>

      {/* Quota Progress Cards */}
      <div className="cards-grid-3">
        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#6E56CF', textTransform: 'uppercase' }}>
              Conversations
            </span>
            <MessageSquare size={16} color="#6E56CF" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', color: '#111625', marginBottom: '4px' }}>
            {conversationCount} / {conversationMax}
          </div>
          <div style={{ fontSize: '12px', color: '#5F6B85', marginBottom: '16px' }}>
            {tokensUsed.toLocaleString()} total compute tokens recorded in database.
          </div>
          <div style={{ width: '100%', height: '6px', borderRadius: '3px', background: '#E8ECF5' }}>
            <div style={{ width: `${conversationPct}%`, height: '100%', background: '#6E56CF', borderRadius: '3px' }} />
          </div>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#0284C7', textTransform: 'uppercase' }}>
              Workspace Searches
            </span>
            <Search size={16} color="#0284C7" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', color: '#111625', marginBottom: '4px' }}>
            {webSearchCount} / {webSearchMax}
          </div>
          <div style={{ fontSize: '12px', color: '#5F6B85', marginBottom: '16px' }}>
            Real-time research queries grounded with verified citations.
          </div>
          <div style={{ width: '100%', height: '6px', borderRadius: '3px', background: '#E8ECF5' }}>
            <div style={{ width: `${webSearchPct}%`, height: '100%', background: '#0284C7', borderRadius: '3px' }} />
          </div>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#059669', textTransform: 'uppercase' }}>
              Library Storage
            </span>
            <Database size={16} color="#059669" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', color: '#111625', marginBottom: '4px' }}>
            {storageUsedFormatted} / {storageMaxFormatted}
          </div>
          <div style={{ fontSize: '12px', color: '#5F6B85', marginBottom: '16px' }}>
            {libraryItemCount} saved items stored in MySQL Library Vault.
          </div>
          <div style={{ width: '100%', height: '6px', borderRadius: '3px', background: '#E8ECF5' }}>
            <div style={{ width: `${storagePct}%`, height: '100%', background: '#059669', borderRadius: '3px' }} />
          </div>
        </div>
      </div>

      {/* Current Plan Overview & Tiers */}
      <div className="glass-panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">
              <Sparkles size={18} color="#6E56CF" />
              Verified Subscription Plans
            </div>
            <div className="panel-subtitle">Live plan catalog from database without hidden add-ons</div>
          </div>
          <span className="badge badge-primary">Monthly Billing</span>
        </div>

        <div className="plans-pricing-grid">
          {pricingPlans.map((plan) => {
            const isPlanCurrent = currentPlanId ? plan.id === currentPlanId : plan.isCurrent;
            return (
            <div
              key={plan.id}
              style={{
                padding: '22px',
                borderRadius: 'var(--radius-xl)',
                background: isPlanCurrent ? '#F5EFFF' : '#FAFBFD',
                border: isPlanCurrent ? '2px solid #6E56CF' : '1px solid #E8ECF5',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: isPlanCurrent ? '0 8px 24px rgba(110, 86, 207, 0.12)' : 'none'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                  <span style={{ fontSize: '16px', fontWeight: '800', color: '#111625' }}>{plan.name}</span>
                  {isPlanCurrent && <span className="badge badge-success">Current Plan</span>}
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px', marginBottom: '12px' }}>
                  <span style={{ fontSize: '28px', fontWeight: '900', color: '#111625' }}>{plan.price}</span>
                  <span style={{ fontSize: '12px', color: '#5F6B85' }}>/ {plan.billingPeriod}</span>
                </div>

                <p style={{ fontSize: '12px', color: '#5F6B85', lineHeight: '1.4', marginBottom: '16px' }}>
                  {plan.description}
                </p>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                  {plan.features.slice(0, 4).map((f, i) => (
                    <li key={i} style={{ fontSize: '12px', color: '#374151', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                      <CheckCircle2 size={13} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                className={`btn btn-sm ${isPlanCurrent ? 'btn-outline' : 'btn-primary'}`}
                onClick={() => handleUpgrade(plan.name)}
                disabled={isPlanCurrent}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {isPlanCurrent ? 'Active Plan' : `Upgrade to ${plan.name}`}
              </button>
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
