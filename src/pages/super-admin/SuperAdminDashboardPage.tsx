import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Users,
  ShieldAlert,
  Activity,
  ArrowUpRight,
  RefreshCw,
  FileText,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Cpu
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import '../../styles/dashboard.css';

export const SuperAdminDashboardPage: React.FC = () => {
  const { showToast } = useApp();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<Record<string, unknown>>({});
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [pricingPlans, setPricingPlans] = useState<Array<{ activeSubscribers?: number; price?: string }>>([]);

  const loadDashboard = React.useCallback(async () => {
    try {
      const [mRes, aRes, pRes] = await Promise.all([
        apiClient.getAdminMetrics(),
        apiClient.getAdminAuditLogs(),
        apiClient.getAdminPlans()
      ]);
      setMetrics(mRes.metrics || {});
      setAuditLogs((aRes.auditLogs || []) as Array<Record<string, unknown>>);
      setPricingPlans((pRes.plans || []) as Array<{ activeSubscribers?: number; price?: string }>);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load governance metrics.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const totalUsers = Number(metrics.totalUsers ?? 0);
  const activeUsers = Number(metrics.activeUsers ?? 0);
  const suspendedUsers = Number(metrics.suspendedUsers ?? Math.max(0, totalUsers - activeUsers));
  const guestSessions = Number(metrics.guestSessions ?? 0);
  const usersLast30Days = Number(metrics.usersLast30Days ?? 0);
  const userGrowthMomPercent =
    metrics.userGrowthMomPercent !== null && metrics.userGrowthMomPercent !== undefined
      ? Number(metrics.userGrowthMomPercent)
      : null;
  const avgDailySignups = Number(metrics.avgDailySignups ?? 0);
  const paidConversionRate = Number(metrics.paidConversionRate ?? 0);
  const monthlyGrowth = Array.isArray(metrics.monthlyGrowth)
    ? (metrics.monthlyGrowth as Array<{ ym: string; month: string; count: number }>)
    : [];
  const maxGrowthCount = Math.max(...monthlyGrowth.map((m) => Number(m.count || 0)), 1);

  const estimatedMRR = Number(metrics.estimatedMRR ?? 0);
  const activePaidSubscriptions = Number(metrics.activePaidSubscriptions ?? 0);
  const totalActiveSubscriptions = Number(metrics.totalActiveSubscriptions ?? 0);

  const dbConnected = Boolean(metrics.dbConnected ?? false);
  const dbLatencyMs = Number(metrics.dbLatencyMs ?? 0);
  const uptimeSeconds = Number(metrics.uptimeSeconds ?? 0);
  const totalConversations = Number(metrics.totalConversations ?? 0);

  const auditLogCount = Number(metrics.auditLogCount ?? 0);
  const auditLogsLast24h = Number(metrics.auditLogsLast24h ?? 0);
  const failedAuditLogsCount = Number(metrics.failedAuditLogsCount ?? 0);

  const formatUptime = (secs: number): string => {
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs < 24) return `${hrs}h ${remMins}m`;
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h`;
  };

  const handleRunDiagnostics = async () => {
    setIsRefreshing(true);
    try {
      await loadDashboard();
      const modRes = await apiClient.getModels();
      showToast(
        `Diagnostics complete: MySQL connected (${totalUsers} users). AI Provider (${modRes.provider}): ${modRes.available ? 'Online' : 'Offline'}.`,
        modRes.available ? 'success' : 'warning'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Diagnostics failed.', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="dashboard-page-container">
      {/* Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <ShieldAlert size={26} color="#EF4444" />
            Executive Governance
          </h1>
          <p className="dashboard-subtitle">
            High-level platform telemetry, verified user metrics, global subscription revenue, and real-time security audit trails.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <button
            className="btn btn-outline btn-sm"
            onClick={handleRunDiagnostics}
            disabled={isRefreshing}
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{isRefreshing ? 'Checking Health...' : 'Run Diagnostics'}</span>
          </button>
          <NavLink to="/super-admin/audit-logs" className="btn btn-secondary btn-sm">
            <FileText size={14} />
            <span>View Full Audit Log</span>
          </NavLink>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box">
              <Users size={20} />
            </div>
            <span className={`metric-badge ${userGrowthMomPercent === null || userGrowthMomPercent >= 0 ? 'positive' : 'negative'}`}>
              {userGrowthMomPercent !== null
                ? `${userGrowthMomPercent >= 0 ? '+' : ''}${userGrowthMomPercent}% MoM`
                : `+${usersLast30Days} (30d)`}
            </span>
          </div>
          <div className="metric-value">{totalUsers.toLocaleString()}</div>
          <div className="metric-label">Total Registered Accounts</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            {activeUsers.toLocaleString()} active / {suspendedUsers.toLocaleString()} suspended • {guestSessions.toLocaleString()} guest sessions
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#34D399', background: 'rgba(16, 185, 129, 0.12)' }}>
              <TrendingUp size={20} />
            </div>
            <span className="metric-badge positive">{pricingPlans.length} Plans</span>
          </div>
          <div className="metric-value">${estimatedMRR.toLocaleString()}</div>
          <div className="metric-label">Estimated MRR Run-Rate</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            {activePaidSubscriptions.toLocaleString()} paid subscriptions active ({totalActiveSubscriptions.toLocaleString()} total)
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#38BDF8', background: 'rgba(56, 189, 248, 0.12)' }}>
              <Cpu size={20} />
            </div>
            <span className="metric-badge neutral">{dbLatencyMs}ms DB</span>
          </div>
          <div className="metric-value">{formatUptime(uptimeSeconds)}</div>
          <div className="metric-label">API Uptime & DB Health</div>
          <div style={{ fontSize: '11px', color: dbConnected ? '#34D399' : '#F87171', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <CheckCircle2 size={12} /> {dbConnected ? `MySQL Connected • ${totalConversations.toLocaleString()} chats` : 'MySQL Disconnected'}
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#F87171', background: 'rgba(239, 68, 68, 0.12)' }}>
              <AlertTriangle size={20} />
            </div>
            <span className="metric-badge neutral">{auditLogsLast24h.toLocaleString()} in 24h</span>
          </div>
          <div className="metric-value">{auditLogCount.toLocaleString()}</div>
          <div className="metric-label">Logged Administrative Actions</div>
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            {failedAuditLogsCount.toLocaleString()} failed alerts flagged
          </div>
        </div>
      </div>

      {/* Grid: User Growth Visualization & Recent Audit Trail */}
      <div className="cards-grid-2">
        {/* User Growth & Capacity Overview */}
        <div className="glass-panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Activity size={18} color="#A78BFA" />
                Verified User Growth Trajectory
              </div>
              <div className="panel-subtitle">Monthly registered accounts (last 6 months)</div>
            </div>
            <span className="badge badge-primary">
              {monthlyGrowth.length > 0
                ? `${monthlyGrowth[0].month}–${monthlyGrowth[monthlyGrowth.length - 1].month}`
                : 'Live DB'}
            </span>
          </div>

          {/* Real DB Monthly Registration Growth Chart */}
          <div style={{ padding: '16px 0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '140px', gap: 'clamp(4px, 2vw, 12px)', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              {monthlyGrowth.length === 0 ? (
                <div style={{ width: '100%', textAlign: 'center', fontSize: '12px', color: '#8C97B0', alignSelf: 'center' }}>
                  No registration history available yet.
                </div>
              ) : (
                monthlyGrowth.map((bar, idx) => {
                  const countNum = Number(bar.count || 0);
                  const isLatest = idx === monthlyGrowth.length - 1;
                  const barHeight = countNum === 0 ? '4px' : `${Math.max(12, Math.round((countNum / maxGrowthCount) * 100))}%`;
                  return (
                    <div key={bar.ym || bar.month} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: isLatest ? '#6E56CF' : '#8C97B0' }}>
                        {countNum.toLocaleString()}
                      </span>
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '48px',
                          height: barHeight,
                          borderRadius: '6px 6px 0 0',
                          background: isLatest
                            ? 'linear-gradient(180deg, #A78BFA 0%, #6E56CF 100%)'
                            : '#E8ECF5',
                          border: isLatest ? '1px solid rgba(110, 86, 207, 0.4)' : '1px solid #E2E8F0',
                          boxShadow: isLatest ? '0 0 16px rgba(110, 86, 207, 0.25)' : 'none',
                          transition: 'height 0.4s ease'
                        }}
                      />
                      <span style={{ fontSize: '11px', color: '#5F6B85' }}>{bar.month}</span>
                    </div>
                  );
                })
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px 12px', fontSize: '12px', color: '#94A3B8' }}>
              <span>Average Daily Signups (30d): <strong>+{avgDailySignups} accounts</strong></span>
              <span>Conversion to Paid Tier: <strong>{paidConversionRate}%</strong></span>
            </div>
          </div>
        </div>

        {/* Real-time Audit Activity Panel */}
        <div className="glass-panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <FileText size={18} color="#F87171" />
                Recent Executive Audit Trail
              </div>
              <div className="panel-subtitle">Immediate oversight of security & configuration changes</div>
            </div>
            <NavLink to="/super-admin/audit-logs" className="btn btn-ghost btn-sm" style={{ padding: '4px 8px', fontSize: '11px' }}>
              All Logs <ArrowUpRight size={12} />
            </NavLink>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {auditLogs.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: '12px', color: '#8C97B0' }}>
                No audit trail records found in database.
              </div>
            ) : (
              auditLogs.slice(0, 4).map((log, idx) => {
              const logStatus = String(log.status || 'SUCCESS');
              const logAction = String(log.action || 'SYSTEM_EVENT');
              const logActor = String(log.actor || 'System');
              const logResource = String(log.resource || 'Platform');
              const logTs = String(log.timestamp || new Date().toISOString());
              return (
              <div
                key={String(log.id || idx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#FAFBFD',
                  border: '1px solid #E8ECF5',
                  fontSize: '12px',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1, overflow: 'hidden' }}>
                  <span
                    className={`status-chip ${
                      logStatus === 'SUCCESS' ? 'success' : logStatus === 'WARNING' ? 'warning' : 'danger'
                    }`}
                    style={{ fontSize: '10px', padding: '2px 6px' }}
                  >
                    {logStatus}
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <span style={{ color: '#111625', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {logAction.replace(/_/g, ' ')}
                    </span>
                    <span style={{ color: '#5F6B85', fontSize: '11px' }}>
                      By {logActor} • {logResource}
                    </span>
                  </div>
                </div>

                <div style={{ fontSize: '11px', color: '#8C97B0', whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {new Date(logTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
