import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Check,
  Edit3,
  Users,
  ShieldCheck,
  Save,
  X,
  Plus,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { PricingPlan } from '../../types';
import '../../styles/dashboard.css';

function formatUsdPrice(raw: string | number): { valid: boolean; formatted: string; error?: string } {
  const str = String(raw ?? '').trim();
  if (!str) {
    return { valid: false, formatted: '', error: 'Price is required.' };
  }
  if (str.startsWith('-')) {
    return { valid: false, formatted: '', error: 'Price cannot be negative.' };
  }
  const cleaned = str.replace(/^\$\s*/, '').replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return {
      valid: false,
      formatted: '',
      error: 'Enter a valid non-negative USD amount (e.g. 29, $29, $29.99).'
    };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, formatted: '', error: 'Price must be a valid non-negative number.' };
  }
  return {
    valid: true,
    formatted: Number.isInteger(num) ? `$${num}` : `$${num.toFixed(2)}`
  };
}

function mapApiPlan(p: Record<string, unknown>): PricingPlan {
  const rawPrice = String(p.price ?? '$0');
  const normalized = formatUsdPrice(rawPrice);
  return {
    id: String(p.id),
    name: String(p.name || ''),
    price: normalized.valid ? normalized.formatted : rawPrice,
    billingPeriod: String(p.billingPeriod || 'per month'),
    description: String(p.description || ''),
    features: Array.isArray(p.features) ? (p.features as string[]) : [],
    badge: p.badge ? String(p.badge) : undefined,
    isCurrent: Boolean(p.isCurrent),
    activeSubscribers: Number(p.activeSubscribers || 0)
  };
}

const EMPTY_PLAN_FORM: PricingPlan = {
  id: '',
  name: '',
  price: '$29',
  billingPeriod: 'per month',
  description: '',
  features: [],
  badge: '',
  isCurrent: false,
  activeSubscribers: 0
};

export const SuperAdminPlansPage: React.FC = () => {
  const { showToast } = useApp();
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>([]);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [formPlan, setFormPlan] = useState<PricingPlan>(EMPTY_PLAN_FORM);
  const [featureInput, setFeatureInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [planToDelete, setPlanToDelete] = useState<PricingPlan | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    try {
      const res = await apiClient.getAdminPlans();
      const mapped = (res.plans || []).map((p) => mapApiPlan(p));
      setPricingPlans(mapped);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load plans.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const openCreateModal = () => {
    setFormPlan({ ...EMPTY_PLAN_FORM, features: [] });
    setFeatureInput('');
    setFormError(null);
    setModalMode('create');
  };

  const openEditModal = (plan: PricingPlan) => {
    setFormPlan({
      ...plan,
      badge: plan.badge ?? '',
      features: [...plan.features]
    });
    setFeatureInput('');
    setFormError(null);
    setModalMode('edit');
  };

  const closeFormModal = () => {
    if (isSaving) return;
    setModalMode(null);
    setFormError(null);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMode || isSaving) return;

    const cleanName = formPlan.name.trim();
    if (!cleanName) {
      setFormError('Plan name is required.');
      return;
    }
    const priceCheck = formatUsdPrice(formPlan.price);
    if (!priceCheck.valid) {
      setFormError(priceCheck.error || 'Invalid USD price.');
      return;
    }
    const cleanBilling = formPlan.billingPeriod.trim();
    if (!cleanBilling) {
      setFormError('Billing cadence is required.');
      return;
    }
    const cleanFeatures = formPlan.features.map((f) => f.trim()).filter(Boolean);
    const cleanBadge = formPlan.badge?.trim() ? formPlan.badge.trim() : null;

    setFormError(null);
    setIsSaving(true);

    try {
      if (modalMode === 'create') {
        await apiClient.createAdminPlan({
          name: cleanName,
          price: priceCheck.formatted,
          billingPeriod: cleanBilling,
          description: formPlan.description.trim(),
          features: cleanFeatures,
          badge: cleanBadge
        });
        await loadPlans();
        setModalMode(null);
        showToast(`Created "${cleanName}" (${priceCheck.formatted}) plan in MySQL`, 'success');
      } else {
        await apiClient.updateAdminPlan(formPlan.id, {
          name: cleanName,
          price: priceCheck.formatted,
          billingPeriod: cleanBilling,
          description: formPlan.description.trim(),
          features: cleanFeatures,
          badge: cleanBadge
        });
        await loadPlans();
        setModalMode(null);
        showToast(`Updated "${cleanName}" (${priceCheck.formatted}) plan in MySQL`, 'success');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save plan.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddFeature = () => {
    if (!featureInput.trim()) return;
    setFormPlan((prev) => ({
      ...prev,
      features: [...prev.features, featureInput.trim()]
    }));
    setFeatureInput('');
  };

  const handleRemoveFeature = (index: number) => {
    setFormPlan((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index)
    }));
  };

  const handleConfirmDelete = async () => {
    if (!planToDelete || deletingPlanId) return;
    setDeleteError(null);
    setDeletingPlanId(planToDelete.id);
    try {
      await apiClient.deleteAdminPlan(planToDelete.id);
      const deletedName = planToDelete.name;
      setPlanToDelete(null);
      await loadPlans();
      showToast(`Deleted "${deletedName}" plan from MySQL`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete plan.';
      setDeleteError(msg);
      showToast(msg, 'error');
    } finally {
      setDeletingPlanId(null);
    }
  };

  return (
    <div className="dashboard-page-container">
      {/* Page Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <CreditCard size={26} color="#A78BFA" />
            Plans & Subscription Pricing
          </h1>
          <p className="dashboard-subtitle">
            Manage verified subscription tiers, feature entitlements, pricing terms, and subscriber distribution across the platform.
          </p>
        </div>

        <div className="dashboard-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div className="badge badge-success" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={14} />
            <span>Verified Pricing Active</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={14} />
            <span>Create Plan</span>
          </button>
        </div>
      </div>

      {/* Pricing Cards Grid */}
      <div className="plans-pricing-grid">
        {pricingPlans.map((plan) => {
          const hasSubscribers = plan.activeSubscribers > 0;
          const isDeletingThis = deletingPlanId === plan.id;

          return (
            <div
              key={plan.id}
              className="glass-panel"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative',
                padding: '28px',
                borderColor: plan.id === 'plan_pro' ? 'rgba(124, 58, 237, 0.4)' : undefined,
                boxShadow: plan.id === 'plan_pro' ? '0 0 24px rgba(124, 58, 237, 0.15)' : undefined
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="badge badge-neutral" style={{ textTransform: 'uppercase', fontSize: '10px' }}>
                    Tier: {plan.id.replace('plan_', '')}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => openEditModal(plan)}
                      style={{ padding: '4px 8px' }}
                    >
                      <Edit3 size={13} />
                      <span>Edit Plan</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={hasSubscribers || isDeletingThis}
                      onClick={() => {
                        setDeleteError(null);
                        setPlanToDelete(plan);
                      }}
                      title={
                        hasSubscribers
                          ? `Cannot delete plan with ${plan.activeSubscribers} active subscriber(s)`
                          : `Delete ${plan.name}`
                      }
                      style={{
                        padding: '4px 8px',
                        color: hasSubscribers ? '#94A3B8' : '#EF4444'
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                <h3 style={{ fontSize: '20px', fontWeight: '800', color: '#111625', marginBottom: '6px' }}>
                  {plan.name}
                </h3>
                <p style={{ fontSize: '13px', color: '#5F6B85', marginBottom: '16px', minHeight: '38px', lineHeight: '1.4' }}>
                  {plan.description}
                </p>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '20px' }}>
                  <span style={{ fontSize: '32px', fontWeight: '900', color: '#111625' }}>{plan.price}</span>
                  <span style={{ fontSize: '13px', color: '#5F6B85' }}>/ {plan.billingPeriod}</span>
                </div>

                <div style={{ borderTop: '1px solid #E8ECF5', paddingTop: '16px', marginBottom: '20px' }}>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: '#6E56CF', textTransform: 'uppercase', marginBottom: '12px' }}>
                    Included Entitlements
                  </div>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {plan.features.map((feat, i) => (
                      <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: '#374151' }}>
                        <Check size={14} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div style={{ paddingTop: '14px', borderTop: '1px solid #E8ECF5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '12px', color: '#5F6B85' }}>
                  <Users size={13} style={{ display: 'inline', marginRight: '4px' }} />
                  {plan.activeSubscribers} Users
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditModal(plan)}>
                  Manage Details
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Plan Modal */}
      {modalMode && (
        <div className="modal-overlay" onClick={closeFormModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                {modalMode === 'create' ? 'Create Pricing Plan' : `Configure Plan: ${formPlan.name}`}
              </div>
              <button type="button" className="btn-ghost" onClick={closeFormModal} aria-label="Close plan modal">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePlan} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {formError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#DC2626',
                    fontSize: '12px',
                    fontWeight: '600'
                  }}
                >
                  {formError}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Plan Name
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Growth Studio Plan"
                  value={formPlan.name}
                  onChange={(e) => setFormPlan({ ...formPlan, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                    Verified Price (USD)
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="$29 or 29.99"
                    value={formPlan.price}
                    onChange={(e) => setFormPlan({ ...formPlan, price: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                    Billing Cadence
                  </label>
                  <input
                    type="text"
                    list="plan-billing-cadence-options"
                    className="input-field"
                    placeholder="per month"
                    value={formPlan.billingPeriod}
                    onChange={(e) => setFormPlan({ ...formPlan, billingPeriod: e.target.value })}
                    required
                  />
                  <datalist id="plan-billing-cadence-options">
                    <option value="per month" />
                    <option value="per year" />
                    <option value="Lifetime" />
                    <option value="Forever Free" />
                  </datalist>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Badge (Optional — leave blank to clear)
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Verified & Popular"
                  value={formPlan.badge ?? ''}
                  onChange={(e) => setFormPlan({ ...formPlan, badge: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Description
                </label>
                <textarea
                  className="input-field"
                  rows={2}
                  placeholder="Describe target users and workspace benefits..."
                  value={formPlan.description}
                  onChange={(e) => setFormPlan({ ...formPlan, description: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Features & Limits
                </label>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Add new feature entitlement..."
                    value={featureInput}
                    onChange={(e) => setFeatureInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddFeature();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddFeature}>
                    <Plus size={14} /> Add
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto' }}>
                  {formPlan.features.map((feat, i) => (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        background: '#FAFBFD',
                        border: '1px solid #E8ECF5',
                        color: '#111625',
                        fontSize: '12px'
                      }}
                    >
                      <span>{feat}</span>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => handleRemoveFeature(i)}
                        aria-label={`Remove feature ${feat}`}
                        style={{ padding: '2px', color: '#F87171' }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={closeFormModal} disabled={isSaving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
                  <Save size={14} />
                  <span>
                    {isSaving
                      ? modalMode === 'create'
                        ? 'Creating...'
                        : 'Saving...'
                      : modalMode === 'create'
                      ? 'Create Plan'
                      : 'Save Plan Changes'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Plan Confirmation Modal */}
      {planToDelete && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!deletingPlanId) {
              setPlanToDelete(null);
              setDeleteError(null);
            }
          }}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="#EF4444" />
                <span>Delete Pricing Plan</span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                disabled={Boolean(deletingPlanId)}
                onClick={() => {
                  setPlanToDelete(null);
                  setDeleteError(null);
                }}
                aria-label="Close delete confirmation"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p style={{ fontSize: '13px', color: '#374151', lineHeight: '1.5', margin: 0 }}>
                Are you sure you want to delete <strong>{planToDelete.name}</strong> ({planToDelete.price} / {planToDelete.billingPeriod})?
                This action cannot be undone. Plans with active or historical subscriptions are protected and cannot be deleted.
              </p>

              {deleteError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#DC2626',
                    fontSize: '12px',
                    fontWeight: '600'
                  }}
                >
                  {deleteError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={Boolean(deletingPlanId)}
                  onClick={() => {
                    setPlanToDelete(null);
                    setDeleteError(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={Boolean(deletingPlanId)}
                  onClick={handleConfirmDelete}
                  style={{
                    background: '#EF4444',
                    borderColor: '#EF4444',
                    color: '#FFFFFF'
                  }}
                >
                  <Trash2 size={13} />
                  <span>{deletingPlanId ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
