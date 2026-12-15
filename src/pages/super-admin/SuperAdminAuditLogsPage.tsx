import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileText,
  Search,
  Download,
  Clock,
  Eye,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { AuditLogEntry } from '../../types';
import '../../styles/dashboard.css';

function formatAuditDetails(details: AuditLogEntry['details']): string {
  if (details === null || details === undefined || details === '') {
    return 'No additional details recorded.';
  }
  if (typeof details === 'string') {
    try {
      const parsed = JSON.parse(details);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return details;
    }
  }
  try {
    return JSON.stringify(details, null, 2);
  } catch {
    return String(details);
  }
}

export const SuperAdminAuditLogsPage: React.FC = () => {
  const { showToast } = useApp();
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'WARNING' | 'FAILED'>('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const fetchAuditLogs = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.getAdminAuditLogs({
        page,
        limit,
        search: searchQuery,
        status: statusFilter
      });
      if (seq !== requestSeqRef.current) return;
      const rows = (res.auditLogs || []) as unknown as AuditLogEntry[];
      setAuditLogs(rows);
      if (res.pagination) {
        setTotal(Number(res.pagination.total ?? rows.length));
        setTotalPages(Number(res.pagination.totalPages ?? 0));
      } else {
        setTotal(rows.length);
        setTotalPages(rows.length > 0 ? 1 : 0);
      }
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current) return;
      const msg = err instanceof Error ? err.message : 'Failed to load audit logs.';
      setErrorMessage(msg);
      showToastRef.current(msg, 'error');
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, limit, searchQuery, statusFilter]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const handleStatusChange = (status: 'ALL' | 'SUCCESS' | 'WARNING' | 'FAILED') => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  };

  const handleExportLogs = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(auditLogs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `zunme_audit_logs_page_${page}_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Exported current page audit logs to JSON report', 'success');
  };

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);

  return (
    <div className="dashboard-page-container">
      {/* Page Header */}
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <FileText size={26} color="#F87171" />
            Administrative Audit Logs
          </h1>
          <p className="dashboard-subtitle">
            Immutable, timestamped records of security events, administrative policy modifications, and actor authorization actions.
          </p>
        </div>

        <div className="dashboard-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={fetchAuditLogs}
            disabled={isLoading}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportLogs} disabled={auditLogs.length === 0}>
            <Download size={14} />
            <span>Export Compliance Report</span>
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
              placeholder="Search by actor, action name, resource or IP..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>

          <div className="filter-pills-row">
            <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' }}>
              Severity:
            </span>
            {(['ALL', 'SUCCESS', 'WARNING', 'FAILED'] as const).map((s) => (
              <button
                key={s}
                type="button"
                className={`filter-pill ${statusFilter === s ? 'active' : ''}`}
                onClick={() => handleStatusChange(s)}
              >
                {s === 'ALL' ? 'All Severities' : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="glass-panel"
          style={{
            padding: '12px 16px',
            borderColor: 'rgba(239, 68, 68, 0.35)',
            background: 'rgba(239, 68, 68, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ color: '#DC2626', fontSize: '13px', fontWeight: '600' }}>{errorMessage}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={fetchAuditLogs} disabled={isLoading}>
            Retry
          </button>
        </div>
      )}

      {/* Audit Log Table */}
      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Actor &amp; Role</th>
                <th>Action Performed</th>
                <th>Resource / Target</th>
                <th>Origin IP</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Inspect</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                    Loading administrative audit logs...
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                    No administrative audit logs match your search criteria.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} style={{ opacity: isLoading ? 0.6 : 1 }}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#94A3B8', fontSize: '12px' }}>
                        <Clock size={13} />
                        <span>{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontWeight: '700', color: '#111625' }}>{log.actor}</div>
                      <div style={{ fontSize: '11px', color: '#6E56CF' }}>{log.role || 'Unresolved'}</div>
                    </td>

                    <td style={{ whiteSpace: 'nowrap' }}>
                      <code
                        style={{
                          display: 'inline-block',
                          whiteSpace: 'nowrap',
                          background: '#FAFBFD',
                          color: '#6E56CF',
                          border: '1px solid #E8ECF5',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          lineHeight: '1.3'
                        }}
                      >
                        {log.action}
                      </code>
                    </td>

                    <td>
                      <div style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#5F6B85' }}>
                        {log.resource}
                      </div>
                    </td>

                    <td>
                      <span style={{ fontFamily: 'monospace', fontSize: '12px', color: '#94A3B8' }}>
                        {log.ipAddress}
                      </span>
                    </td>

                    <td>
                      {log.status ? (
                        <span
                          className={`status-chip ${
                            log.status === 'SUCCESS' ? 'success' : log.status === 'WARNING' ? 'warning' : 'danger'
                          }`}
                        >
                          {log.status === 'SUCCESS' ? (
                            <CheckCircle2 size={12} />
                          ) : log.status === 'WARNING' ? (
                            <AlertTriangle size={12} />
                          ) : (
                            <XCircle size={12} />
                          )}
                          {log.status}
                        </span>
                      ) : (
                        <span className="status-chip" style={{ color: '#64748B', background: '#F1F5F9' }}>
                          N/A
                        </span>
                      )}
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setSelectedLog(log)}
                        title="View raw entry details"
                      >
                        <Eye size={13} />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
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
            {total === 0 ? '0 records' : `Showing ${rangeStart}–${rangeEnd} of ${total} records`}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#5F6B85' }}>
              <span>Rows:</span>
              <select
                aria-label="Audit logs per page"
                className="input-field"
                value={limit}
                disabled={isLoading}
                onChange={(e) => handleLimitChange(Number(e.target.value))}
                style={{ padding: '4px 8px', fontSize: '12px', height: '30px', width: 'auto' }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>

            <span style={{ fontSize: '12px', color: '#111625', fontWeight: '600' }}>
              Page {page} of {Math.max(1, totalPages)}
            </span>

            <div style={{ display: 'inline-flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={isLoading || page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
                <span>Previous</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={isLoading || totalPages === 0 || page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Inspect Detail Modal */}
      {selectedLog && (
        <div className="modal-overlay" onClick={() => setSelectedLog(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Audit Record: {selectedLog.id}</div>
              <button type="button" className="btn-ghost" onClick={() => setSelectedLog(null)} aria-label="Close audit detail modal">
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
                <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                  <div style={{ fontSize: '11px', color: '#5F6B85' }}>Executing Actor</div>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: '#111625', marginTop: '2px', wordBreak: 'break-all' }}>{selectedLog.actor}</div>
                  <div style={{ fontSize: '11px', color: '#6E56CF' }}>Role: {selectedLog.role || 'Unresolved'}</div>
                </div>

                <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5' }}>
                  <div style={{ fontSize: '11px', color: '#5F6B85' }}>Timestamp &amp; IP</div>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#111625', marginTop: '2px' }}>{new Date(selectedLog.timestamp).toLocaleString()}</div>
                  <div style={{ fontSize: '11px', color: '#8C97B0' }}>
                    IP: {selectedLog.ipAddress} • Status: {selectedLog.status || 'N/A'}
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Action Type
                </label>
                <div style={{ padding: '10px 12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5', fontFamily: 'monospace', color: '#111625', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                  {selectedLog.action}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Resource Affected
                </label>
                <div style={{ padding: '12px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E8ECF5', color: '#111625', wordBreak: 'break-word' }}>
                  {selectedLog.resource}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#111625', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Mutation Details
                </label>
                <pre
                  style={{
                    margin: 0,
                    padding: '12px',
                    background: '#FAFBFD',
                    borderRadius: '8px',
                    border: '1px solid #E8ECF5',
                    color: '#111625',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    maxHeight: '220px',
                    overflowY: 'auto'
                  }}
                >
                  {formatAuditDetails(selectedLog.details)}
                </pre>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedLog(null)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
