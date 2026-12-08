import React, { useState, useEffect, useCallback } from 'react';
import {
  SearchCheck,
  TrendingUp,
  Target,
  FileText,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { SEOKeyword } from '../../types';
import '../../styles/dashboard.css';

interface AdminSeoMetrics {
  totalProjects: number;
  totalKeywords: number;
  avgDifficulty: number;
  publishedKeywords: number;
}

export const AdminSEOMarketingPage: React.FC = () => {
  const { showToast } = useApp();
  const [seoKeywords, setSeoKeywords] = useState<SEOKeyword[]>([]);
  const [metrics, setMetrics] = useState<AdminSeoMetrics>({
    totalProjects: 0,
    totalKeywords: 0,
    avgDifficulty: 0,
    publishedKeywords: 0
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSeoOverview = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.getAdminSeoOverview();
      setSeoKeywords((res.keywords || []) as unknown as SEOKeyword[]);
      setMetrics({
        totalProjects: Number(res.metrics?.totalProjects ?? 0),
        totalKeywords: Number(res.metrics?.totalKeywords ?? 0),
        avgDifficulty: Number(res.metrics?.avgDifficulty ?? 0),
        publishedKeywords: Number(res.metrics?.publishedKeywords ?? 0)
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load platform SEO overview.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSeoOverview();
  }, [loadSeoOverview]);

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <SearchCheck size={26} color="#A78BFA" />
            SEO &amp; Marketing Operations
          </h1>
          <p className="dashboard-subtitle">
            Platform-wide SEO projects, keyword index tracking, search intent categorization, and organic growth telemetry.
          </p>
        </div>

        <div className="dashboard-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadSeoOverview}
            disabled={isLoading}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <span className="badge badge-primary">
            {metrics.totalKeywords} Targeted Keywords
          </span>
        </div>
      </div>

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
          <button type="button" className="btn btn-outline btn-sm" onClick={loadSeoOverview} disabled={isLoading}>
            Retry
          </button>
        </div>
      )}

      {/* Metrics Row */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box">
              <Target size={20} />
            </div>
            <span className="metric-badge positive">Platform-Wide</span>
          </div>
          <div className="metric-value">{metrics.totalKeywords}</div>
          <div className="metric-label">Tracked Keywords in Database</div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#34D399', background: 'rgba(16, 185, 129, 0.12)' }}>
              <TrendingUp size={20} />
            </div>
            <span className="metric-badge positive">DB Average</span>
          </div>
          <div className="metric-value">{metrics.avgDifficulty}</div>
          <div className="metric-label">Average Keyword Difficulty Score</div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <div className="metric-icon-box" style={{ color: '#38BDF8', background: 'rgba(56, 189, 248, 0.12)' }}>
              <FileText size={20} />
            </div>
            <span className="metric-badge neutral">Platform-Wide</span>
          </div>
          <div className="metric-value">{metrics.totalProjects}</div>
          <div className="metric-label">Active SEO Projects</div>
        </div>
      </div>

      {/* Active Keyword Targets Table */}
      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="panel-header" style={{ padding: 'var(--space-4) var(--space-5)', margin: 0 }}>
          <div className="panel-title">Tracked SEO Focus Keywords</div>
          <span className="badge badge-neutral">Operational View</span>
        </div>

        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Target Keyword</th>
                <th>Search Volume</th>
                <th>Difficulty</th>
                <th>Estimated CPC</th>
                <th>Search Intent</th>
                <th>Lifecycle Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && seoKeywords.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
                    Loading platform SEO keywords...
                  </td>
                </tr>
              ) : seoKeywords.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
                    No SEO keywords recorded in database.
                  </td>
                </tr>
              ) : (
                seoKeywords.map((kw) => (
                  <tr key={kw.id}>
                    <td style={{ fontWeight: '700', color: '#111625' }}>{kw.keyword}</td>
                    <td>{kw.searchVolume}</td>
                    <td>
                      <span
                        className={`status-chip ${
                          kw.difficulty === 'Easy'
                            ? 'success'
                            : kw.difficulty === 'Moderate'
                            ? 'warning'
                            : 'danger'
                        }`}
                      >
                        {kw.difficulty} ({kw.difficultyScore})
                      </span>
                    </td>
                    <td>{kw.cpc}</td>
                    <td>{kw.intent}</td>
                    <td>
                      <span className="badge badge-neutral">{kw.status}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
