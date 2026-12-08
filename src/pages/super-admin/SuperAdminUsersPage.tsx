import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Search,
  Shield,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  UserX,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  CreditCard
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { AdminUser, PricingPlan, UserRole } from '../../types';
import '../../styles/dashboard.css';

const VALID_ROLES: readonly UserRole[] = ['USER', 'ADMIN', 'SUPER_ADMIN'];

export const SuperAdminUsersPage: React.FC = () => {
  const { user: currentUser, showToast } = useApp();
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [selectedPlanByUser, setSelectedPlanByUser] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null);
  const [updatingPlanUserId, setUpdatingPlanUserId] = useState<string | null>(null);
  const [updatingStatusUserId, setUpdatingStatusUserId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      const res = await apiClient.getAdminUsers();
      const loaded = (res.users || []) as unknown as AdminUser[];
      setAdminUsers(loaded);
      setSelectedPlanByUser((prev) => {
        const next = { ...prev };
        for (const u of loaded) {
          if (u.planId) {
            next[u.id] = u.planId;
          }
        }
        return next;
      });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load users.', 'error');
    }
  }, [showToast]);

  const loadPlans = useCallback(async () => {
    try {
      const res = await apiClient.getAdminPlans();
      const loadedPlans = (res.plans || []) as unknown as PricingPlan[];
      setPlans(loadedPlans);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load pricing plans.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadUsers();
    loadPlans();
  }, [loadUsers, loadPlans]);

  const toggleUserStatus = async (userId: string) => {
    if (updatingStatusUserId === userId) return;
    const target = adminUsers.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setUpdatingStatusUserId(userId);
    try {
      const res = await apiClient.updateAdminUser(userId, { status: nextStatus });
      const resolvedBadge = res.planBadge ?? target.planBadge;
      setAdminUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, status: nextStatus, planBadge: resolvedBadge } : u
        )
      );
      setSelectedUser((prev) =>
        prev && prev.id === userId
          ? { ...prev, status: nextStatus, planBadge: resolvedBadge }
          : prev
      );
      showToast(`User status updated to ${nextStatus}`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    } finally {
      setUpdatingStatusUserId(null);
    }
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    if (updatingRoleUserId === userId) return;
    const target = adminUsers.find((u) => u.id === userId);
    if (!target) return;
    if (!VALID_ROLES.includes(newRole)) {
      showToast('Invalid role selected.', 'error');
      return;
    }
    if (target.role === newRole) return;
    if (currentUser && String(currentUser.id) === String(userId)) {
      showToast('You cannot change your own role while signed in.', 'error');
      return;
    }

    setUpdatingRoleUserId(userId);
    try {
      const res = await apiClient.updateAdminUser(userId, { role: newRole });
      const resolvedRole = (res.role as UserRole) || newRole;
      setAdminUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: resolvedRole } : u))
      );
      setSelectedUser((prev) =>
        prev && prev.id === userId ? { ...prev, role: resolvedRole } : prev
      );
      showToast(res.message || `Role updated to ${resolvedRole} in MySQL`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update role.', 'error');
      await loadUsers();
    } finally {
      setUpdatingRoleUserId(null);
    }
  };

  const handleAssignPlan = async (userId: string, overridePlanId?: string) => {
    if (updatingPlanUserId === userId) return;
    const target = adminUsers.find((u) => u.id === userId);
    if (!target) return;

    if (target.status === 'SUSPENDED') {
      showToast('Cannot assign a plan to a suspended account. Reactivate the account first.', 'error');
      return;
    }

    const chosenPlanId = (overridePlanId ?? selectedPlanByUser[userId] ?? target.planId ?? '').trim();
    const planObj = chosenPlanId ? plans.find((p) => p.id === chosenPlanId) : undefined;
    if (!planObj) {
      showToast('Please select a valid pricing plan.', 'error');
      return;
    }

    setUpdatingPlanUserId(userId);
    try {
      const res = await apiClient.assignAdminUserPlan(userId, {
        planId: planObj.id,
        planName: planObj.name
      });
      const assignedPlanId = res.planId || planObj.id;
      const assignedPlanName = res.planName || planObj.name;
      const assignedBadge = res.planBadge || assignedPlanName;

      setAdminUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, planId: assignedPlanId, planName: assignedPlanName, planBadge: assignedBadge }
            : u
        )
      );
      setSelectedUser((prev) =>
        prev && prev.id === userId
          ? { ...prev, planId: assignedPlanId, planName: assignedPlanName, planBadge: assignedBadge }
          : prev
      );
      setSelectedPlanByUser((prev) => ({ ...prev, [userId]: assignedPlanId }));
      showToast(`Assigned "${assignedPlanName}" to ${target.email}`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to assign plan.', 'error');
    } finally {
      setUpdatingPlanUserId(null);
    }
  };

  const filteredUsers = adminUsers.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const renderPlanControls = (item: AdminUser, compact = true) => {
    const activePlanValue = selectedPlanByUser[item.id] ?? item.planId ?? '';
    const isValidPlanSelected = Boolean(
      activePlanValue && plans.some((p) => p.id === activePlanValue)
    );
    const isBusy = updatingPlanUserId === item.id;
    const isDisabled = isBusy || item.status === 'SUSPENDED' || plans.length === 0;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          flexWrap: compact ? 'nowrap' : 'wrap'
        }}
      >
        <select
          aria-label={`Select plan for ${item.email}`}
          className="input-field"
          value={activePlanValue}
          disabled={isDisabled}
          onChange={(e) =>
            setSelectedPlanByUser((prev) => ({ ...prev, [item.id]: e.target.value }))
          }
          style={{
            minWidth: compact ? '155px' : '190px',
            flex: compact ? undefined : '1 1 190px',
            padding: '5px 8px',
            fontSize: '12px',
            height: '32px'
          }}
        >
          {plans.length === 0 ? (
            <option value="">No plans available</option>
          ) : (
            <>
              <option value="">Select a plan</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.price})
                </option>
              ))}
            </>
          )}
        </select>

        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={isDisabled || !isValidPlanSelected}
          onClick={() => handleAssignPlan(item.id, activePlanValue)}
          title={
            item.status === 'SUSPENDED'
              ? 'Reactivate user before assigning a plan'
              : !isValidPlanSelected
              ? 'Select a plan first'
              : 'Assign selected pricing plan'
          }
          style={{ whiteSpace: 'nowrap', height: '32px', padding: '0 10px' }}
        >
          <CreditCard size={12} />
          <span>{isBusy ? 'Assigning...' : 'Assign Plan'}</span>
        </button>
      </div>
    );
  };

  return (
    <div className="dashboard-page-container">
      {/* Page Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Users size={26} color="#A78BFA" />
            Platform Users &amp; Governance
          </h1>
          <p className="dashboard-subtitle">
            Manage authenticated user directories, platform access statuses, administrative permissions, subscription plans, and activity histories.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="badge badge-primary">
            {filteredUsers.length} Users Displayed
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel" style={{ padding: 'var(--space-4)' }}>
        <div className="filter-toolbar" style={{ margin: 0 }}>
          <div className="search-box-wrap">
            <Search size={16} />
            <input
              type="text"
              className="input-field"
              placeholder="Search by name, email or user ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-pills-row">
            <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' }}>
              Role:
            </span>
            {(['ALL', 'USER', 'ADMIN', 'SUPER_ADMIN'] as const).map((r) => (
              <button
                key={r}
                className={`filter-pill ${roleFilter === r ? 'active' : ''}`}
                onClick={() => setRoleFilter(r)}
              >
                {r === 'ALL' ? 'All Roles' : r.replace('_', ' ')}
              </button>
            ))}

            <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase', marginLeft: '8px' }}>
              Status:
            </span>
            {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((s) => (
              <button
                key={s}
                className={`filter-pill ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                {s === 'ALL' ? 'All Status' : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>User / Identity</th>
                <th>Role Tier</th>
                <th>Current Plan &amp; Assign</th>
                <th>Account Status</th>
                <th>Joined Date</th>
                <th>Usage Volume</th>
                <th style={{ textAlign: 'right' }}>Administrative Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                    No platform accounts found matching your query.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((item) => {
                  const isSelf = Boolean(currentUser && String(currentUser.id) === String(item.id));
                  const isRoleBusy = updatingRoleUserId === item.id;
                  const isStatusBusy = updatingStatusUserId === item.id;
                  const currentPlanLabel = item.planId
                    ? item.planName || item.planBadge
                    : item.planBadge || 'No Active Plan';

                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              background: item.role === 'SUPER_ADMIN' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(124, 58, 237, 0.2)',
                              color: item.role === 'SUPER_ADMIN' ? '#F87171' : '#DDD6FE',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: '700',
                              fontSize: '13px',
                              flexShrink: 0
                            }}
                          >
                            {item.fullName.charAt(0)}
                          </div>
                          <div>
                            <div style={{ fontWeight: '700', color: '#111625' }}>{item.fullName}</div>
                            <div style={{ fontSize: '12px', color: '#5F6B85' }}>{item.email}</div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '140px' }}>
                          <span
                            className={`badge ${
                              item.role === 'SUPER_ADMIN'
                                ? 'badge-primary'
                                : item.role === 'ADMIN'
                                ? 'badge-secondary'
                                : 'badge-neutral'
                            }`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}
                          >
                            {item.role === 'SUPER_ADMIN' ? (
                              <ShieldAlert size={12} color="#F87171" />
                            ) : item.role === 'ADMIN' ? (
                              <ShieldCheck size={12} color="#A78BFA" />
                            ) : (
                              <Shield size={12} />
                            )}
                            {item.role.replace('_', ' ')}
                          </span>

                          <select
                            aria-label={`Change role for ${item.email}`}
                            className="input-field"
                            value={item.role}
                            disabled={isRoleBusy || isSelf}
                            title={
                              isSelf
                                ? 'Cannot change your own role while signed in'
                                : 'Update user role'
                            }
                            onChange={(e) => handleRoleChange(item.id, e.target.value as UserRole)}
                            style={{
                              padding: '4px 8px',
                              fontSize: '12px',
                              height: '30px',
                              opacity: isRoleBusy || isSelf ? 0.65 : 1
                            }}
                          >
                            {VALID_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r.replace('_', ' ')}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <span style={{ fontSize: '12px', fontWeight: '700', color: '#111625' }}>
                            Current: {currentPlanLabel}
                          </span>
                          {renderPlanControls(item, true)}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`status-chip ${item.status === 'ACTIVE' ? 'success' : 'danger'}`}
                        >
                          {item.status === 'ACTIVE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                          {item.status}
                        </span>
                      </td>

                      <td>{item.joinedDate}</td>

                      <td>
                        <div style={{ fontSize: '12px' }}>
                          <strong>{item.conversationsCount}</strong> chats • <strong>{item.savedItemsCount}</strong> saved
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => setSelectedUser(item)}
                            title="View user details"
                          >
                            <Eye size={13} />
                            <span>Details</span>
                          </button>

                          <button
                            className={`btn btn-sm ${item.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'}`}
                            disabled={isStatusBusy}
                            onClick={() => toggleUserStatus(item.id)}
                            title={item.status === 'ACTIVE' ? 'Suspend account' : 'Reactivate account'}
                            style={{
                              background: item.status === 'ACTIVE' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                              borderColor: item.status === 'ACTIVE' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)',
                              color: item.status === 'ACTIVE' ? '#F87171' : '#34D399'
                            }}
                          >
                            {item.status === 'ACTIVE' ? <UserX size={13} /> : <UserCheck size={13} />}
                            <span>
                              {isStatusBusy
                                ? 'Updating...'
                                : item.status === 'ACTIVE'
                                ? 'Suspend'
                                : 'Activate'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Details Modal */}
      {selectedUser && (
        <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Account Governance Record</div>
              <button className="btn-ghost" onClick={() => setSelectedUser(null)} aria-label="Close modal">
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    background: 'rgba(124, 58, 237, 0.3)',
                    color: '#DDD6FE',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    fontWeight: '800',
                    flexShrink: 0
                  }}
                >
                  {selectedUser.fullName.charAt(0)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#111625' }}>{selectedUser.fullName}</h3>
                  <div style={{ color: '#5F6B85', fontSize: '13px', wordBreak: 'break-all' }}>{selectedUser.email}</div>
                  <div style={{ fontSize: '11px', color: '#8C97B0', marginTop: '2px' }}>User ID: {selectedUser.id}</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
                <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                  <div style={{ fontSize: '11px', color: '#5F6B85', marginBottom: '6px' }}>Role Governance</div>
                  <select
                    aria-label={`Modal role selector for ${selectedUser.email}`}
                    className="input-field"
                    value={selectedUser.role}
                    disabled={
                      updatingRoleUserId === selectedUser.id ||
                      Boolean(currentUser && String(currentUser.id) === String(selectedUser.id))
                    }
                    onChange={(e) => handleRoleChange(selectedUser.id, e.target.value as UserRole)}
                    style={{ padding: '6px 10px', fontSize: '13px', width: '100%' }}
                  >
                    {VALID_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                  <div style={{ fontSize: '11px', color: '#5F6B85' }}>Account Status</div>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: selectedUser.status === 'ACTIVE' ? '#059669' : '#E11D48', marginTop: '6px' }}>
                    {selectedUser.status}
                  </div>
                </div>
              </div>

              <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                <div style={{ fontSize: '11px', color: '#5F6B85', marginBottom: '6px' }}>
                  Subscription Plan ({selectedUser.planName || selectedUser.planBadge || 'No Active Plan'})
                </div>
                {renderPlanControls(selectedUser, false)}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px', flexWrap: 'wrap' }}>
                <button className="btn btn-outline btn-sm" onClick={() => setSelectedUser(null)}>
                  Close
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={updatingStatusUserId === selectedUser.id}
                  onClick={() => toggleUserStatus(selectedUser.id)}
                >
                  {updatingStatusUserId === selectedUser.id
                    ? 'Updating...'
                    : `Toggle Status (${selectedUser.status === 'ACTIVE' ? 'Suspend' : 'Activate'})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
