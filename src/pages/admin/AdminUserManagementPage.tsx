import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  UserCheck,
  UserX,
  Shield,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { AdminUser } from '../../types';
import '../../styles/dashboard.css';

export const AdminUserManagementPage: React.FC = () => {
  const { showToast } = useApp();
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  useEffect(() => {
    apiClient.getAdminUsers()
      .then((res) => setAdminUsers((res.users || []) as unknown as AdminUser[]))
      .catch((err: unknown) => showToast(err instanceof Error ? err.message : 'Failed to load users.', 'error'));
  }, [showToast]);

  const toggleUserStatus = async (userId: string) => {
    const target = adminUsers.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiClient.updateAdminUser(userId, { status: nextStatus });
      setAdminUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)));
      showToast(`User ${target.email} is now ${nextStatus}`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update user status.', 'error');
    }
  };

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const filtered = adminUsers.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * limit;
  const paginatedUsers = filtered.slice(startIndex, startIndex + limit);
  const rangeStart = total === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + limit, total);

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Users size={26} color="#A78BFA" />
            Operational User Management
          </h1>
          <p className="dashboard-subtitle">
            Routine user account directory, activity volume monitoring, and authorized account status maintenance.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <span className="badge badge-neutral">{filtered.length} Users Listed</span>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: 'var(--space-4)' }}>
        <div className="filter-toolbar" style={{ margin: 0 }}>
          <div className="search-box-wrap">
            <Search size={16} />
            <input
              type="text"
              className="input-field"
              placeholder="Filter by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-pills-row">
            {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((s) => (
              <button
                key={s}
                className={`filter-pill ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                {s === 'ALL' ? 'All Statuses' : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Activity Volume</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: '700', color: '#111625' }}>{u.fullName}</div>
                    <div style={{ fontSize: '12px', color: '#5F6B85' }}>{u.email}</div>
                  </td>
                  <td>
                    <span className="badge badge-neutral">
                      {u.role === 'ADMIN' ? <ShieldCheck size={12} color="#A78BFA" /> : <Shield size={12} />}
                      {u.role}
                    </span>
                  </td>
                  <td>
                    <span className={`status-chip ${u.status === 'ACTIVE' ? 'success' : 'danger'}`}>
                      {u.status === 'ACTIVE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                      {u.status}
                    </span>
                  </td>
                  <td>{u.joinedDate}</td>
                  <td>{u.conversationsCount} chats • {u.savedItemsCount} saved</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className={`btn btn-sm ${u.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'}`}
                      onClick={() => toggleUserStatus(u.id)}
                      style={{
                        background: u.status === 'ACTIVE' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        borderColor: u.status === 'ACTIVE' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)',
                        color: u.status === 'ACTIVE' ? '#F87171' : '#34D399'
                      }}
                    >
                      {u.status === 'ACTIVE' ? <UserX size={13} /> : <UserCheck size={13} />}
                      <span>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</span>
                    </button>
                  </td>
                </tr>
              ))}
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
    </div>
  );
};
