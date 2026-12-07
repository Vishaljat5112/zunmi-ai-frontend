import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Users,
  Wand2,
  Package,
  LifeBuoy,
  Clock,
  TrendingUp,
  FileCheck2
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import '../../styles/dashboard.css';

export const AdminDashboardPage: React.FC = () => {
  const [metrics, setMetrics] = useState<Record<string, unknown>>({});
  const [adminUsers, setAdminUsers] = useState<Array<{ status?: string; role?: string }>>([]);
  const [creatorSubmissions, setCreatorSubmissions] = useState<Array<{ id?: string; title?: string; category?: string; status?: string }>>([]);
  const [libraryItems, setLibraryItems] = useState<Array<Record<string, unknown>>>([]);
  const [warehouseAssets, setWarehouseAssets] = useState<Array<{ id?: string; title?: string; creatorName?: string; category?: string; moderationStatus?: string }>>([]);
  const [integrations, setIntegrations] = useState<Array<{ integration_status?: string; status?: string }>>([]);
  const [supportTickets, setSupportTickets] = useState<Array<{ id?: string; subject?: string; user_name?: string; category?: string; status?: string }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id?: string; action?: string; actor?: string; resource?: string; status?: string; timestamp?: string }>>([]);

  useEffect(() => {
    Promise.allSettled([
      apiClient.getAdminMetrics().then((r) => setMetrics(r.metrics || {})),
      apiClient.getAdminUsers().then((r) => setAdminUsers((r.users || []) as typeof adminUsers)),
      apiClient.getAdminCreatorSubmissions().then((r) => setCreatorSubmissions((r.submissions || []) as typeof creatorSubmissions)),
      apiClient.getLibraryItems().then((items) => setLibraryItems(items as unknown as typeof libraryItems)),
      apiClient.getWarehouseTemplates().then((r) => setWarehouseAssets((r.templates || []) as typeof warehouseAssets)),
      apiClient.getIntegrationsList().then((r) => setIntegrations((r.integrations || []) as typeof integrations)),
      apiClient.getAdminSupportTickets().then((r) => setSupportTickets((r.tickets || []) as typeof supportTickets)),
      apiClient.getAdminAuditLogs().then((r) => setAuditLogs((r.auditLogs || []) as typeof auditLogs))
    ]);
  }, []);

  const totalUsersCount = Number(metrics.totalUsers ?? adminUsers.length);
  const activeUsersCount = Number(metrics.activeUsers ?? adminUsers.filter((u) => u.status === 'ACTIVE').length);
  const staffAdminsCount = Number(metrics.staffAdmins ?? adminUsers.filter((u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN').length);
  const pendingReviewsCount = creatorSubmissions.filter((s) => s.status === 'IN_REVIEW').length;
  const connectedIntegrationsCount = Number(
    metrics.activeIntegrations ?? integrations.filter((i) => i.integration_status === 'ACTIVE' || i.status === 'CONNECTED').length
  );

  const openTicketsCount = supportTickets.filter((t) => String(t.status || '').toUpperCase() !== 'RESOLVED').length;
  const resolvedTicketsCount = supportTickets.filter((t) => String(t.status || '').toUpperCase() === 'RESOLVED').length;

  const monthlyGrowth = Array.isArray(metrics.monthlyGrowth)
    ? (metrics.monthlyGrowth as Array<{ ym: string; month: string; count: number }>)
    : [];
  const maxGrowthCount = Math.max(...monthlyGrowth.map((m) => Number(m.count || 0)), 1);
  const totalMessages = Number(metrics.totalMessages ?? 0);
  const totalSearches = Number(metrics.totalSearches ?? 0);
  const dbLatencyMs = Number(metrics.dbLatencyMs ?? 0);

  const pendingTasks: Array<{ id: string; title: string; subtitle: string; to: string; cta: string }> = [
    ...creatorSubmissions
      .filter((s) => s.status === 'IN_REVIEW')
      .map((s) => ({
        id: `sub_${s.id}`,
        title: `Review Creator Submission: ${s.title || 'Untitled'}`,
        subtitle: `Category: ${s.category || 'General'} • Status: IN_REVIEW`,
        to: '/admin/creators',
        cta: 'Review'
      })),
    ...warehouseAssets
      .filter((w) => w.moderationStatus === 'PENDING' || w.moderationStatus === 'FLAGGED')
      .map((w) => ({
        id: `wh_${w.id}`,
        title: `Moderate Warehouse Asset: ${w.title || 'Untitled'}`,
        subtitle: `By ${w.creatorName || 'Creator'} • ${w.moderationStatus}`,
        to: '/admin/warehouse',
        cta: 'Moderate'
      })),
    ...supportTickets
      .filter((t) => String(t.status || '').toUpperCase() === 'OPEN')
      .map((t) => ({
        id: `tkt_${t.id}`,
        title: `Open Support Ticket: ${t.subject || 'Ticket'}`,
        subtitle: `From ${t.user_name || 'User'} • ${t.category || 'General'}`,
        to: '/admin/support',
        cta: 'Resolve'
      }))
  ];

  return (
    <div className="dashboard-page-container">
      {/* Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Wand2 size={26} color="#A78BFA" />
            Operations Overview
          </h1>
          <p className="dashboard-subtitle">
            Central operational hub for managing platform workflows, content review queues, creator submissions, and support requests.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="badge badge-success">
            {connectedIntegrationsCount} / {integrations.length} Integrations Connected
          </div>
        </div>
      </div>

      {/* Overview Summaries (User, Content, Pending Review, Support) */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box">
              <Users size={20} />
            </div>
            <span className="metric-badge positive">{activeUsersCount} Active</span>
          </div>
          <div className="metric-value">{totalUsersCount}</div>
          <div className="metric-label">Registered Accounts</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            {staffAdminsCount} Staff Administrators
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#38BDF8', background: 'rgba(56, 189, 248, 0.12)' }}>
              <Package size={20} />
            </div>
            <span className="metric-badge neutral">Indexed</span>
          </div>
          <div className="metric-value">{warehouseAssets.length + libraryItems.length}</div>
          <div className="metric-label">Total Platform Content Assets</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            {warehouseAssets.length} public assets • {libraryItems.length} saved in library
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#FBBF24', background: 'rgba(245, 158, 11, 0.12)' }}>
              <Clock size={20} />
            </div>
            <span className="metric-badge warning">{pendingReviewsCount > 0 ? 'Needs Action' : 'Clear'}</span>
          </div>
          <div className="metric-value">{pendingReviewsCount}</div>
          <div className="metric-label">Pending Creator Submissions</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            Awaiting review & approval
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#34D399', background: 'rgba(16, 185, 129, 0.12)' }}>
              <LifeBuoy size={20} />
            </div>
            <span className={`metric-badge ${openTicketsCount > 0 ? 'warning' : 'positive'}`}>
              {openTicketsCount > 0 ? 'Active Queue' : 'All Clear'}
            </span>
          </div>
          <div className="metric-value">{openTicketsCount}</div>
          <div className="metric-label">Open Support Tickets</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            {resolvedTicketsCount} resolved • {supportTickets.length} total tickets
          </div>
        </div>
      </div>

      {/* Grid: Real DB Monthly Growth + Real Pending Tasks */}
      <div className="cards-grid-2">
        <div className="glass-panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <TrendingUp size={18} color="#A78BFA" />
                Registered Accounts &amp; Platform Activity
              </div>
              <div className="panel-subtitle">Monthly registered accounts (last 6 months from MySQL)</div>
            </div>
            <span className="badge badge-primary">
              {monthlyGrowth.length > 0 ? `${monthlyGrowth[0].month}–${monthlyGrowth[monthlyGrowth.length - 1].month}` : 'Live DB'}
            </span>
          </div>

          <div style={{ padding: '16px 0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '140px', gap: '10px', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              {monthlyGrowth.length === 0 ? (
                <div style={{ width: '100%', textAlign: 'center', fontSize: '12px', color: '#94A3B8', alignSelf: 'center' }}>
                  No registration history in database yet.
                </div>
              ) : (
                monthlyGrowth.map((bar, idx) => {
                  const countNum = Number(bar.count || 0);
                  const isLatest = idx === monthlyGrowth.length - 1;
                  const barHeight = countNum === 0 ? '4px' : `${Math.max(12, Math.round((countNum / maxGrowthCount) * 100))}%`;
                  return (
                    <div key={bar.ym || bar.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '6px' }}>
                      <span style={{ fontSize: '10px', fontWeight: '700', color: isLatest ? '#6E56CF' : '#94A3B8' }}>{countNum}</span>
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '36px',
                          height: barHeight,
                          borderRadius: '6px 6px 0 0',
                          background: isLatest
                            ? 'linear-gradient(180deg, #A78BFA 0%, #6E56CF 100%)'
                            : '#E8ECF5',
                          border: isLatest ? '1px solid rgba(110, 86, 207, 0.4)' : '1px solid #E2E8F0'
                        }}
                      />
                      <span style={{ fontSize: '11px', color: '#5F6B85' }}>{bar.month}</span>
                    </div>
                  );
                })
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#94A3B8', gap: '12px', flexWrap: 'wrap' }}>
              <span>Messages: <strong>{totalMessages.toLocaleString()}</strong> • Searches: <strong>{totalSearches.toLocaleString()}</strong></span>
              <span>DB Latency: <strong>{dbLatencyMs}ms</strong></span>
            </div>
          </div>
        </div>

        {/* Pending Operational Tasks from Live DB */}
        <div className="glass-panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <FileCheck2 size={18} color="#38BDF8" />
                Pending Operational Tasks
              </div>
              <div className="panel-subtitle">Live items requiring review or moderation</div>
            </div>
            <span className={`badge ${pendingTasks.length > 0 ? 'badge-warning' : 'badge-success'}`}>
              {pendingTasks.length} Pending
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pendingTasks.length === 0 ? (
              <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
                All operational queues are clear.
              </div>
            ) : (
              pendingTasks.slice(0, 4).map((task) => (
                <div key={task.id} style={{ padding: '12px', borderRadius: '10px', background: '#FAFBFD', border: '1px solid #E8ECF5', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: '#111625' }}>
                      {task.title}
                    </div>
                    <div style={{ fontSize: '11px', color: '#5F6B85', marginTop: '2px' }}>
                      {task.subtitle}
                    </div>
                  </div>
                  <NavLink to={task.to} className="btn btn-secondary btn-sm" style={{ padding: '4px 10px', fontSize: '11px', whiteSpace: 'nowrap' }}>
                    {task.cta}
                  </NavLink>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Operational Activity from Live DB Audit Logs */}
      <div className="glass-panel">
        <div className="panel-header">
          <div className="panel-title">
            <Clock size={18} color="#A78BFA" />
            Recent Operational Activity Log
          </div>
          <span className="badge badge-neutral">Live Database Logs</span>
        </div>

        <div className="admin-activity-list">
          {auditLogs.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center', fontSize: '13px', color: '#94A3B8' }}>
              No operational audit logs recorded in database yet.
            </div>
          ) : (
            auditLogs.slice(0, 5).map((act, i) => (
              <div key={act.id || i} className="admin-activity-item">
                <div className="admin-activity-main">
                  <span className={`status-chip ${act.status === 'FAILED' ? 'danger' : act.status === 'WARNING' ? 'warning' : 'success'}`}>
                    {String(act.action || 'EVENT').replace(/_/g, ' ')}
                  </span>
                  <span className="admin-activity-desc">
                    By {act.actor || 'System'} • {act.resource || 'Platform'}
                  </span>
                </div>
                <span className="admin-activity-time">
                  {act.timestamp ? new Date(act.timestamp).toLocaleString() : ''}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
