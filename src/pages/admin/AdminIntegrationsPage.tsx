import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Power,
  Sliders
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PlatformConnectionModal } from '../../components/modals/PlatformConnectionModal';
import { apiClient, CrmAdminStats } from '../../services/apiClient';
import '../../styles/dashboard.css';

interface IntegrationCardItem {
  id: string;
  name: string;
  category: string;
  description: string;
  status: 'CONNECTED' | 'DISCONNECTED' | 'MAINTENANCE';
  latency?: string;
  connectedAt?: string;
}

function mapApiIntegration(raw: Record<string, unknown>): IntegrationCardItem {
  const rawStatus = String(raw.integration_status || raw.status || 'DISABLED').toUpperCase();
  const status: IntegrationCardItem['status'] =
    rawStatus === 'ACTIVE' || rawStatus === 'CONNECTED'
      ? 'CONNECTED'
      : rawStatus === 'MAINTENANCE'
      ? 'MAINTENANCE'
      : 'DISCONNECTED';

  return {
    id: String(raw.software_id || raw.id || ''),
    name: String(raw.name || raw.software_name || raw.software_id || 'Integration'),
    category: String(raw.category || raw.integration_type || 'PLATFORM'),
    description: String(raw.description || 'Verified platform integration service.'),
    status,
    latency: raw.latency ? String(raw.latency) : undefined,
    connectedAt: raw.updated_at ? new Date(String(raw.updated_at)).toLocaleDateString() : undefined
  };
}

export const AdminIntegrationsPage: React.FC = () => {
  const { showToast } = useApp();
  const [integrations, setIntegrations] = useState<IntegrationCardItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationCardItem | null>(null);
  const [crmStats, setCrmStats] = useState<CrmAdminStats | null>(null);
  const [crmEnabled, setCrmEnabled] = useState<boolean>(true);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

  const loadIntegrations = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.getIntegrationsList();
      const mapped = (res.integrations || []).map((raw) => mapApiIntegration(raw));
      setIntegrations(mapped);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load system integrations.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadIntegrations();

    apiClient.getCrmStatus()
      .then((res) => {
        if (res.success && typeof res.enabled === 'boolean') {
          setCrmEnabled(res.enabled);
        }
      })
      .catch(() => {});

    apiClient.getAdminCrmStats()
      .then((res) => {
        if (res.success && res.stats) {
          setCrmStats(res.stats);
        }
      })
      .catch(() => {});
  }, [loadIntegrations]);

  const handleTestConnection = async (item: IntegrationCardItem) => {
    if (pingingId === item.id) return;
    const isCrmItem =
      item.category.toUpperCase() === 'CRM' ||
      item.name.toLowerCase().includes('crm') ||
      item.name.toLowerCase().includes('nergy');

    setPingingId(item.id);
    try {
      if (isCrmItem) {
        const start = performance.now();
        const res = await apiClient.getCrmStatus();
        const latency = Math.round(performance.now() - start);
        setCrmEnabled(res.enabled);
        showToast(
          `CRM nErgy Bridge: ${res.enabled ? 'OPERATIONAL' : 'DISABLED'} (${latency}ms latency, 200 OK)`,
          res.enabled ? 'success' : 'warning'
        );
      } else {
        const start = performance.now();
        const res = await apiClient.testIntegration(item.id);
        const latency = res.latencyMs ?? Math.round(performance.now() - start);
        setIntegrations((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, latency: `${latency}ms` } : p))
        );
        showToast(
          res.message || `${item.name}: Health check passed (${latency}ms)`,
          res.success ? 'success' : 'warning'
        );
      }
    } catch (err: unknown) {
      showToast(`${item.name} Ping Failed: ${err instanceof Error ? err.message : 'Unknown error'}`, 'error');
    } finally {
      setPingingId(null);
    }
  };

  const handleToggleIntegration = async (item: IntegrationCardItem, enable: boolean) => {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      await apiClient.updateIntegration(item.id, {
        integration_status: enable ? 'ACTIVE' : 'DISABLED'
      });
      await loadIntegrations();
      showToast(`${item.name} ${enable ? 'enabled' : 'disconnected'} in MySQL`, enable ? 'success' : 'info');
      setSelectedIntegration(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update integration status.', 'error');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const getPermissionsForService = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('google')) return ['customsearch.readonly', 'cse.list', 'searchconsole.readonly'];
    if (n.includes('openai')) return ['model.chat.completions', 'embeddings.create', 'usage.read'];
    if (n.includes('anthropic') || n.includes('claude')) return ['messages.create', 'models.read'];
    if (n.includes('s3') || n.includes('aws') || n.includes('storage')) return ['s3:PutObject', 's3:GetObject', 's3:ListBucket'];
    if (n.includes('crm') || n.includes('nergy')) return ['crm.leads.read', 'crm.leads.write', 'webhooks.ingest'];
    return ['api.read', 'api.write', 'telemetry.sync'];
  };

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Cpu size={26} color="#A78BFA" />
            Supported System Integrations
          </h1>
          <p className="dashboard-subtitle">
            Inspect verified external service connections, search APIs, LLM inference endpoints, cloud storage buckets, and CRM bridges.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="badge badge-success">
            {integrations.filter((i) => i.status === 'CONNECTED').length} Active Services
          </div>
        </div>
      </div>

      {/* Integrations Grid */}
      {isLoading && integrations.length === 0 ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#5F6B85' }}>
          Loading system integrations from database...
        </div>
      ) : integrations.length === 0 ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#5F6B85' }}>
          No system integrations configured in database.
        </div>
      ) : (
        <div className="cards-grid-2">
          {integrations.map((item) => {
            const isCrmItem =
              item.category.toUpperCase() === 'CRM' ||
              item.name.toLowerCase().includes('crm') ||
              item.name.toLowerCase().includes('nergy');
            const effectiveStatus = isCrmItem ? (crmEnabled ? 'CONNECTED' : 'DISCONNECTED') : item.status;
            const isPinging = pingingId === item.id;

            return (
              <div key={item.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                      {item.category}
                    </span>
                    <span
                      className={`status-chip ${
                        effectiveStatus === 'CONNECTED'
                          ? 'success'
                          : effectiveStatus === 'MAINTENANCE'
                          ? 'warning'
                          : 'danger'
                      }`}
                    >
                      {effectiveStatus === 'CONNECTED' ? (
                        <CheckCircle2 size={12} />
                      ) : effectiveStatus === 'MAINTENANCE' ? (
                        <AlertTriangle size={12} />
                      ) : (
                        <Power size={12} />
                      )}
                      {effectiveStatus}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '17px', fontWeight: '800', color: '#111625', marginBottom: '6px' }}>
                    {item.name}
                  </h3>
                  <p style={{ fontSize: '13px', color: '#5F6B85', lineHeight: '1.4', marginBottom: '16px' }}>
                    {item.description}
                  </p>

                  {isCrmItem && crmStats ? (
                    <div style={{ background: '#FAFBFD', border: '1px solid #E8ECF5', borderRadius: '8px', padding: '12px', marginBottom: '16px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#6E56CF', textTransform: 'uppercase', marginBottom: '8px' }}>
                        Authorized Platform CRM Telemetry (Aggregated)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '8px', fontSize: '12px' }}>
                        <div>
                          <span style={{ color: '#5F6B85' }}>Contacts &amp; Leads:</span> <strong style={{ color: '#111625' }}>{crmStats.totalContacts}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#5F6B85' }}>Pipeline Deals:</span> <strong style={{ color: '#111625' }}>{crmStats.totalDeals} (${crmStats.totalPipelineValue.toLocaleString()})</strong>
                        </div>
                        <div>
                          <span style={{ color: '#5F6B85' }}>Active Projects:</span> <strong style={{ color: '#111625' }}>{crmStats.totalProjects}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#5F6B85' }}>Active CRM Users:</span> <strong style={{ color: '#111625' }}>{crmStats.activeCrmUsers}</strong>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#5F6B85', marginBottom: '16px' }}>
                      <span>Latency: <strong style={{ color: '#111625' }}>{item.latency || 'N/A'}</strong></span>
                      {item.connectedAt && (
                        <span>Updated: <strong style={{ color: '#111625' }}>{item.connectedAt}</strong></span>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid #E8ECF5', paddingTop: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleTestConnection(item)}
                    disabled={isPinging}
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                  >
                    <RefreshCw size={12} className={isPinging ? 'spin' : ''} />
                    <span>{isPinging ? 'Pinging...' : 'Ping Health'}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setSelectedIntegration(item)}
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                  >
                    <Sliders size={12} />
                    <span>Configure</span>
                  </button>

                  <button
                    type="button"
                    className={`btn btn-sm ${effectiveStatus === 'CONNECTED' ? 'btn-danger' : 'btn-secondary'}`}
                    onClick={() => setSelectedIntegration(item)}
                    style={{
                      padding: '4px 10px',
                      fontSize: '11px',
                      background: effectiveStatus === 'CONNECTED' ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)',
                      color: effectiveStatus === 'CONNECTED' ? '#F87171' : '#34D399',
                      borderColor: effectiveStatus === 'CONNECTED' ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'
                    }}
                  >
                    <Power size={12} />
                    <span>{effectiveStatus === 'CONNECTED' ? 'Disconnect' : 'Connect'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Platform & Integration Connection Dialog */}
      {selectedIntegration && (
        <PlatformConnectionModal
          isOpen={Boolean(selectedIntegration)}
          onClose={() => setSelectedIntegration(null)}
          platformId={selectedIntegration.id}
          platformName={selectedIntegration.name}
          category={selectedIntegration.category}
          currentStatus={selectedIntegration.status === 'CONNECTED' ? 'CONNECTED' : 'DISCONNECTED'}
          purposeDescription={selectedIntegration.description}
          knownPermissions={getPermissionsForService(selectedIntegration.name)}
          onConnect={() => handleToggleIntegration(selectedIntegration, true)}
          onDisconnect={() => handleToggleIntegration(selectedIntegration, false)}
        />
      )}
    </div>
  );
};
