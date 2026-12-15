import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Database,
  Cpu,
  Clock,
  Download,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { exportToCsv } from '../../components/modals/CsvImportModal';
import '../../styles/dashboard.css';

function formatTokenCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function formatStorageSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export const AdminReportsPage: React.FC = () => {
  const { showToast } = useApp();
  const [selectedRange, setSelectedRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [telemetry, setTelemetry] = useState<Record<string, unknown>>({});
  const [TELEMETRY_FEATURES, setTelemetryFeatures] = useState<Array<{
    label: string;
    percent: number;
    count: string;
    color: string;
    category: string;
  }>>([]);

  useEffect(() => {
    apiClient.getAdminReportsOverview(selectedRange)
      .then((res) => {
        if (Array.isArray(res.features)) {
          setTelemetryFeatures(res.features as typeof TELEMETRY_FEATURES);
        }
        setTelemetry(res.telemetry || {});
      })
      .catch((err: unknown) => {
        showToast(err instanceof Error ? err.message : 'Failed to load telemetry reports.', 'error');
      });
  }, [selectedRange, showToast]);

  const totalTokens = Number(telemetry.totalTokens ?? 0);
  const totalMessages = Number(telemetry.totalMessages ?? 0);
  const dbLatencyMs = Number(telemetry.dbLatencyMs ?? 0);
  const totalStorageBytes = Number(telemetry.totalStorageBytes ?? 0);

  const [isExporting, setIsExporting] = useState(false);

  const handleExportTelemetry = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { blob, filename } = await apiClient.exportAdminReportsCsv(selectedRange);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${filename} successfully!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export analytics CSV.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <BarChart3 size={26} color="#A78BFA" />
            Platform Reports & Analytics
          </h1>
          <p className="dashboard-subtitle">
            Empirical usage reports, database query latency, compute token volume, and storage utilization.
          </p>
        </div>

        <div className="dashboard-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', background: '#FFFFFF', padding: '3px', borderRadius: '10px', border: '1px solid #E8ECF5', maxWidth: '100%' }}>
            {[
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'all', label: 'All Time' }
            ].map((rng) => (
              <button
                key={rng.id}
                onClick={() => setSelectedRange(rng.id as '7d' | '30d' | '90d' | 'all')}
                style={{
                  padding: '5px 12px',
                  borderRadius: '7px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: selectedRange === rng.id ? '700' : '500',
                  background: selectedRange === rng.id ? '#6E56CF' : 'transparent',
                  color: selectedRange === rng.id ? '#FFFFFF' : '#5F6B85',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {rng.label}
              </button>
            ))}
          </div>

          <button className="btn btn-outline btn-sm" onClick={handleExportTelemetry} disabled={isExporting}>
            <Download size={14} />
            <span>{isExporting ? 'Exporting...' : 'Export Analytics CSV'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box">
              <Cpu size={20} />
            </div>
            <span className="metric-badge positive">{totalMessages.toLocaleString()} msgs</span>
          </div>
          <div className="metric-value">{formatTokenCount(totalTokens)}</div>
          <div className="metric-label">LLM Tokens Recorded ({selectedRange === 'all' ? 'All Time' : selectedRange})</div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#38BDF8', background: 'rgba(56, 189, 248, 0.12)' }}>
              <Clock size={20} />
            </div>
            <span className="metric-badge positive">Live MySQL</span>
          </div>
          <div className="metric-value">{dbLatencyMs}ms</div>
          <div className="metric-label">Database Query Latency</div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#34D399', background: 'rgba(16, 185, 129, 0.12)' }}>
              <Database size={20} />
            </div>
            <span className="metric-badge neutral">Library + Uploads</span>
          </div>
          <div className="metric-value">{formatStorageSize(totalStorageBytes)}</div>
          <div className="metric-label">Stored Data Volume ({selectedRange === 'all' ? 'All Time' : selectedRange})</div>
        </div>
      </div>

      {/* Feature Usage Distribution or Empty State */}
      <div className="glass-panel">
        <div className="panel-header">
          <div className="panel-title">
            <TrendingUp size={18} color="#A78BFA" />
            Workspace Feature Allocation (Live Database Data)
          </div>
          <span className="badge badge-primary">
            {selectedRange === 'all' ? 'All-Time Breakdown' : `Last ${selectedRange} Breakdown`}
          </span>
        </div>

        {TELEMETRY_FEATURES.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '48px 20px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                background: '#F5EFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '14px'
              }}
            >
              <BarChart3 size={26} color="#6E56CF" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: '800', color: '#111625', marginBottom: '6px' }}>
              No Reports or Telemetry Records Found
            </h3>
            <p style={{ fontSize: '13px', color: '#5F6B85', maxWidth: '400px', margin: '0 auto 16px', lineHeight: '1.5' }}>
              No telemetry data points exist for the selected "{selectedRange}" reporting timeframe.
            </p>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setSelectedRange('all')}
            >
              <RefreshCw size={13} />
              <span>Show All-Time Data</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {TELEMETRY_FEATURES.map((item, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ fontWeight: '600', color: '#111625' }}>{item.label}</span>
                  <span style={{ color: '#5F6B85' }}>{item.count} ({item.percent}%)</span>
                </div>
                <div style={{ width: '100%', height: '8px', borderRadius: '4px', background: '#E8ECF5', overflow: 'hidden' }}>
                  <div style={{ width: `${item.percent}%`, height: '100%', background: item.color, borderRadius: '4px' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
