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
  CreditCard,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  EyeOff,
  KeyRound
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
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null);
  const [updatingPlanUserId, setUpdatingPlanUserId] = useState<string | null>(null);
  const [updatingStatusUserId, setUpdatingStatusUserId] = useState<string | null>(null);

  // Super Admin Direct Create User modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createRole, setCreateRole] = useState<UserRole>('USER');
  const [createPlanId, setCreatePlanId] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);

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

  useEffect(() => {
    setPage(1);
  }, [searchQuery, roleFilter, statusFilter]);

  const filteredUsers = adminUsers.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const total = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * limit;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + limit);
  const rangeStart = total === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + limit, total);

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const openCreateUserModal = () => {
    setCreateName('');
    setCreateEmail('');
    setCreatePassword('');
    setShowCreatePassword(false);
    setCreateRole('USER');
    setCreatePlanId('');
    setCreateError(null);
    setIsCreateModalOpen(true);
  };

  const handleGenerateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let generated = '';
    for (let i = 0; i < 12; i += 1) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCreatePassword(generated);
    setShowCreatePassword(true);
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const trimmedName = createName.trim();
    const trimmedEmail = createEmail.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setCreateError('Full name must be at least 2 characters.');
      return;
    }
    if (!trimmedEmail) {
      setCreateError('Email address is required.');
      return;
    }
    if (createPassword.length < 8) {
      setCreateError('Password must be at least 8 characters.');
      return;
    }

    setIsCreatingUser(true);
    try {
      const res = await apiClient.createAdminUser({
        name: trimmedName,
        email: trimmedEmail,
        password: createPassword,
        role: createRole,
        ...(createPlanId ? { planId: createPlanId } : {})
      });
      const created = res.user as unknown as AdminUser;
      setAdminUsers((prev) => [created, ...prev]);
      if (created.planId) {
        setSelectedPlanByUser((prev) => ({ ...prev, [created.id]: String(created.planId) }));
      }
      setPage(1);
      setIsCreateModalOpen(false);
      showToast(res.message || `Created ${created.email} (${created.role})`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create user.';
      setCreateError(msg);
      showToast(msg, 'error');
    } finally {
      setIsCreatingUser(false);
    }
  };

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

        <div className="dashboard-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div className="badge badge-primary">
            {filteredUsers.length} Users Displayed
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openCreateUserModal}
          >
            <UserPlus size={14} />
            <span>Create User</span>
          </button>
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
                paginatedUsers.map((item) => {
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
                              background: item.role === 'SUPER_ADMIN' ? '#FEE2E2' : '#EDE9FE',
                              border: item.role === 'SUPER_ADMIN' ? '1px solid #FECACA' : '1px solid #DDD6FE',
                              color: item.role === 'SUPER_ADMIN' ? '#DC2626' : '#5B21B6',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: '700',
                              fontSize: '13px',
                              overflow: 'hidden',
                              flexShrink: 0
                            }}
                          >
                            {item.avatarUrl && !failedAvatars[item.id] ? (
                              <img
                                src={item.avatarUrl}
                                alt={item.fullName}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                onError={() => setFailedAvatars((prev) => ({ ...prev, [item.id]: true }))}
                              />
                            ) : (
                              (item.fullName || item.email || 'U').trim().charAt(0).toUpperCase()
                            )}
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

        {/* Pagination Footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderTop: '1px solid #E8ECF5',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ fontSize: '12px', color: '#5F6B85' }}>
            {total === 0 ? '0 users' : `Showing ${rangeStart}–${rangeEnd} of ${total} users`}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#5F6B85' }}>
              <span>Rows:</span>
              <select
                aria-label="Users per page"
                className="input-field"
                value={limit}
                onChange={(e) => handleLimitChange(Number(e.target.value))}
                style={{ padding: '4px 8px', fontSize: '12px', height: '30px', width: 'auto', boxSizing: 'border-box', lineHeight: 'normal' }}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>

            <span style={{ fontSize: '12px', color: '#111625', fontWeight: '600' }}>
              Page {currentPage} of {totalPages}
            </span>

            <div style={{ display: 'inline-flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
                <span>Previous</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={total === 0 || currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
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
                    background: selectedUser.role === 'SUPER_ADMIN' ? '#FEE2E2' : '#EDE9FE',
                    border: selectedUser.role === 'SUPER_ADMIN' ? '1px solid #FECACA' : '1px solid #DDD6FE',
                    color: selectedUser.role === 'SUPER_ADMIN' ? '#DC2626' : '#5B21B6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    fontWeight: '800',
                    overflow: 'hidden',
                    flexShrink: 0
                  }}
                >
                  {selectedUser.avatarUrl && !failedAvatars[selectedUser.id] ? (
                    <img
                      src={selectedUser.avatarUrl}
                      alt={selectedUser.fullName}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={() => setFailedAvatars((prev) => ({ ...prev, [selectedUser.id]: true }))}
                    />
                  ) : (
                    (selectedUser.fullName || selectedUser.email || 'U').trim().charAt(0).toUpperCase()
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#111625' }}>{selectedUser.fullName}</h3>
                  <div style={{ color: '#5F6B85', fontSize: '13px', wordBreak: 'break-all' }}>{selectedUser.email}</div>
                  <div style={{ fontSize: '11px', color: '#8C97B0', marginTop: '2px', wordBreak: 'break-all' }}>User ID: {selectedUser.id}</div>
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
      {/* Create User Modal (Super Admin Only) */}
      {isCreateModalOpen && (
        <div className="modal-overlay" onClick={() => !isCreatingUser && setIsCreateModalOpen(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Create Platform User"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserPlus size={18} color="#6E56CF" />
                <span>Create New Platform User</span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                disabled={isCreatingUser}
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Close create user modal"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#DC2626',
                  fontSize: '12.5px',
                  marginBottom: '12px'
                }}
              >
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateUserSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label htmlFor="create-user-name" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '5px' }}>
                  Full Name *
                </label>
                <input
                  id="create-user-name"
                  type="text"
                  className="input-field"
                  placeholder="e.g. Priya Sharma"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  required
                  disabled={isCreatingUser}
                />
              </div>

              <div>
                <label htmlFor="create-user-email" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '5px' }}>
                  Email Address *
                </label>
                <input
                  id="create-user-email"
                  type="email"
                  className="input-field"
                  placeholder="user@company.com"
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  required
                  disabled={isCreatingUser}
                />
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '5px' }}>
                  <label htmlFor="create-user-password" style={{ fontSize: '12px', fontWeight: 700, color: '#111625' }}>
                    Initial Password *
                  </label>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={handleGenerateStrongPassword}
                    disabled={isCreatingUser}
                    style={{ fontSize: '11px', color: '#6E56CF', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 4px' }}
                  >
                    <KeyRound size={12} />
                    <span>Generate</span>
                  </button>
                </div>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="create-user-password"
                    type={showCreatePassword ? 'text' : 'password'}
                    className="input-field"
                    placeholder="Minimum 8 characters"
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    minLength={8}
                    required
                    disabled={isCreatingUser}
                    style={{ paddingRight: '38px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword((v) => !v)}
                    aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      background: 'transparent',
                      border: 'none',
                      color: '#64748B',
                      cursor: 'pointer',
                      display: 'inline-flex'
                    }}
                  >
                    {showCreatePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
                <div>
                  <label htmlFor="create-user-role" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '5px' }}>
                    Role *
                  </label>
                  <select
                    id="create-user-role"
                    className="input-field"
                    value={createRole}
                    onChange={(e) => setCreateRole(e.target.value as UserRole)}
                    disabled={isCreatingUser}
                  >
                    {VALID_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="create-user-plan" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#111625', marginBottom: '5px' }}>
                    Initial Subscription Plan (Optional)
                  </label>
                  <select
                    id="create-user-plan"
                    className="input-field"
                    value={createPlanId}
                    onChange={(e) => setCreatePlanId(e.target.value)}
                    disabled={isCreatingUser}
                  >
                    <option value="">Default role badge (No plan)</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.price})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isCreatingUser}
                  onClick={() => setIsCreateModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isCreatingUser}>
                  <UserPlus size={14} />
                  <span>{isCreatingUser ? 'Creating...' : 'Create User Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
