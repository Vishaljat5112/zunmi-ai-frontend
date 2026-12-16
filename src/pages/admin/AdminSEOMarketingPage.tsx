import React, { useState, useEffect, useCallback } from 'react';
import {
  SearchCheck,
  TrendingUp,
  Target,
  FileText,
  RefreshCw,
  Plus,
  Edit3,
  Trash2,
  X,
  Search,
  Globe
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

interface AdminSeoProject {
  id: string;
  userId?: string;
  name: string;
  domain: string;
  targetCountry: string;
  keywordCount: number;
  createdAt?: string;
}

interface AdminSeoKeywordRow extends SEOKeyword {
  projectId?: string;
}

export const AdminSEOMarketingPage: React.FC = () => {
  const { showToast } = useApp();
  const [seoKeywords, setSeoKeywords] = useState<AdminSeoKeywordRow[]>([]);
  const [seoProjects, setSeoProjects] = useState<AdminSeoProject[]>([]);
  const [metrics, setMetrics] = useState<AdminSeoMetrics>({
    totalProjects: 0,
    totalKeywords: 0,
    avgDifficulty: 0,
    publishedKeywords: 0
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Keyword Create/Edit Modal State
  const [keywordModalOpen, setKeywordModalOpen] = useState(false);
  const [editingKeyword, setEditingKeyword] = useState<AdminSeoKeywordRow | null>(null);
  const [kwText, setKwText] = useState('');
  const [kwProjectId, setKwProjectId] = useState('');
  const [kwVolume, setKwVolume] = useState('5,000/mo');
  const [kwDifficulty, setKwDifficulty] = useState('Moderate');
  const [kwDifficultyScore, setKwDifficultyScore] = useState<number>(50);
  const [kwCpc, setKwCpc] = useState('$2.50');
  const [kwIntent, setKwIntent] = useState('Commercial');
  const [kwStatus, setKwStatus] = useState('Targeted');
  const [isSavingKeyword, setIsSavingKeyword] = useState(false);

  // Project Create/Edit Modal State
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<AdminSeoProject | null>(null);
  const [projName, setProjName] = useState('');
  const [projDomain, setProjDomain] = useState('');
  const [projCountry, setProjCountry] = useState('US');
  const [isSavingProject, setIsSavingProject] = useState(false);

  // Inline Delete Confirmation State
  const [deletingKeywordId, setDeletingKeywordId] = useState<string | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [confirmDeleteKeywordId, setConfirmDeleteKeywordId] = useState<string | null>(null);
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);

  const loadSeoData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [overviewRes, projectsRes] = await Promise.all([
        apiClient.getAdminSeoOverview(),
        apiClient.getAdminSeoProjects().catch(() => ({ success: true, projects: [] as AdminSeoProject[] }))
      ]);
      setSeoKeywords((overviewRes.keywords || []) as unknown as AdminSeoKeywordRow[]);
      setSeoProjects(projectsRes.projects || []);
      setMetrics({
        totalProjects: Number(overviewRes.metrics?.totalProjects ?? 0),
        totalKeywords: Number(overviewRes.metrics?.totalKeywords ?? 0),
        avgDifficulty: Number(overviewRes.metrics?.avgDifficulty ?? 0),
        publishedKeywords: Number(overviewRes.metrics?.publishedKeywords ?? 0)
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
    loadSeoData();
  }, [loadSeoData]);

  const openCreateKeywordModal = () => {
    setEditingKeyword(null);
    setKwText('');
    setKwProjectId(seoProjects[0]?.id || '');
    setKwVolume('5,000/mo');
    setKwDifficulty('Moderate');
    setKwDifficultyScore(50);
    setKwCpc('$2.50');
    setKwIntent('Commercial');
    setKwStatus('Targeted');
    setKeywordModalOpen(true);
  };

  const openEditKeywordModal = (kw: AdminSeoKeywordRow) => {
    setEditingKeyword(kw);
    setKwText(kw.keyword || '');
    setKwProjectId(kw.projectId || seoProjects[0]?.id || '');
    setKwVolume(kw.searchVolume || 'N/A');
    setKwDifficulty(kw.difficulty || 'Moderate');
    setKwDifficultyScore(Number(kw.difficultyScore ?? 50));
    setKwCpc(kw.cpc || 'N/A');
    setKwIntent(kw.intent || 'Informational');
    setKwStatus(kw.status || 'Targeted');
    setKeywordModalOpen(true);
  };

  const handleSaveKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = kwText.trim();
    if (!trimmed) {
      showToast('Keyword is required.', 'warning');
      return;
    }

    setIsSavingKeyword(true);
    try {
      const payload = {
        keyword: trimmed,
        projectId: kwProjectId || undefined,
        searchVolume: kwVolume.trim() || 'N/A',
        difficulty: kwDifficulty,
        difficultyScore: Math.max(0, Math.min(100, Number(kwDifficultyScore) || 0)),
        cpc: kwCpc.trim() || 'N/A',
        intent: kwIntent,
        status: kwStatus
      };

      if (editingKeyword) {
        await apiClient.updateAdminSeoKeyword(editingKeyword.id, payload);
        showToast(`Updated SEO keyword "${trimmed}".`, 'success');
      } else {
        await apiClient.createAdminSeoKeyword(payload);
        showToast(`Added SEO keyword "${trimmed}".`, 'success');
      }

      setKeywordModalOpen(false);
      setEditingKeyword(null);
      await loadSeoData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save SEO keyword.', 'error');
    } finally {
      setIsSavingKeyword(false);
    }
  };

  const handleDeleteKeyword = async (kw: AdminSeoKeywordRow) => {
    setDeletingKeywordId(kw.id);
    try {
      await apiClient.deleteAdminSeoKeyword(kw.id);
      setConfirmDeleteKeywordId(null);
      showToast(`Deleted keyword "${kw.keyword}".`, 'info');
      await loadSeoData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete SEO keyword.', 'error');
    } finally {
      setDeletingKeywordId(null);
    }
  };

  const openCreateProjectModal = () => {
    setEditingProject(null);
    setProjName('');
    setProjDomain('');
    setProjCountry('US');
    setProjectModalOpen(true);
  };

  const openEditProjectModal = (proj: AdminSeoProject) => {
    setEditingProject(proj);
    setProjName(proj.name || '');
    setProjDomain(proj.domain || '');
    setProjCountry(proj.targetCountry || 'US');
    setProjectModalOpen(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = projName.trim();
    const cleanDomain = projDomain.trim();
    if (!cleanName || !cleanDomain) {
      showToast('Project name and domain are required.', 'warning');
      return;
    }

    setIsSavingProject(true);
    try {
      const payload = {
        name: cleanName,
        domain: cleanDomain,
        targetCountry: projCountry.trim().toUpperCase() || 'US'
      };
      if (editingProject) {
        await apiClient.updateAdminSeoProject(editingProject.id, payload);
        showToast(`Updated SEO project "${cleanName}".`, 'success');
      } else {
        await apiClient.createAdminSeoProject(payload);
        showToast(`Created SEO project "${cleanName}".`, 'success');
      }

      setProjectModalOpen(false);
      setEditingProject(null);
      await loadSeoData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save SEO project.', 'error');
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleDeleteProject = async (proj: AdminSeoProject) => {
    setDeletingProjectId(proj.id);
    try {
      await apiClient.deleteAdminSeoProject(proj.id);
      setConfirmDeleteProjectId(null);
      showToast(`Deleted SEO project "${proj.name}".`, 'info');
      await loadSeoData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete SEO project.', 'error');
    } finally {
      setDeletingProjectId(null);
    }
  };

  const filteredKeywords = seoKeywords.filter((kw) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (kw.keyword || '').toLowerCase().includes(q) ||
      (kw.intent || '').toLowerCase().includes(q) ||
      (kw.status || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || (kw.status || '').toLowerCase() === statusFilter.toLowerCase();
    return matchesQuery && matchesStatus;
  });

  const projectNameById = new Map(seoProjects.map((p) => [p.id, p.name]));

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
            onClick={loadSeoData}
            disabled={isLoading}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={openCreateProjectModal}
          >
            <Plus size={14} />
            <span>New Project</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openCreateKeywordModal}
          >
            <Plus size={14} />
            <span>Add Keyword</span>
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
          <button type="button" className="btn btn-outline btn-sm" onClick={loadSeoData} disabled={isLoading}>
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
        <div
          className="panel-header"
          style={{ padding: 'var(--space-4) var(--space-5)', margin: 0, flexWrap: 'wrap', gap: '12px' }}
        >
          <div className="panel-title">Tracked SEO Focus Keywords</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div className="search-box-wrap" style={{ maxWidth: 'min(100%, 240px)' }}>
              <Search size={14} />
              <input
                type="text"
                className="input-field"
                aria-label="Filter SEO keywords"
                placeholder="Filter keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ padding: '6px 12px 6px 34px', fontSize: '12.5px' }}
              />
            </div>
            <select
              aria-label="Filter keyword status"
              className="input-field"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ width: 'auto', padding: '6px 10px', fontSize: '12.5px' }}
            >
              <option value="ALL">All Statuses</option>
              <option value="Targeted">Targeted</option>
              <option value="Draft">Draft</option>
              <option value="Published">Published</option>
              <option value="Paused">Paused</option>
            </select>
          </div>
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
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && seoKeywords.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
                    Loading platform SEO keywords...
                  </td>
                </tr>
              ) : filteredKeywords.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
                    {seoKeywords.length === 0
                      ? 'No SEO keywords recorded in database.'
                      : 'No keywords match your current filter.'}
                  </td>
                </tr>
              ) : (
                filteredKeywords.map((kw) => (
                  <tr key={kw.id}>
                    <td>
                      <div style={{ fontWeight: '700', color: '#111625' }}>{kw.keyword}</div>
                      {kw.projectId && projectNameById.get(kw.projectId) && (
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          Project: {projectNameById.get(kw.projectId)}
                        </div>
                      )}
                    </td>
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
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openEditKeywordModal(kw)}
                          aria-label={`Edit keyword ${kw.keyword}`}
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteKeywordId === kw.id ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ background: '#DC2626', color: '#FFFFFF', border: 'none' }}
                              disabled={deletingKeywordId === kw.id}
                              onClick={() => handleDeleteKeyword(kw)}
                            >
                              {deletingKeywordId === kw.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteKeywordId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#DC2626', borderColor: 'rgba(220, 38, 38, 0.3)' }}
                            onClick={() => setConfirmDeleteKeywordId(kw.id)}
                            aria-label={`Delete keyword ${kw.keyword}`}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SEO Projects Table */}
      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="panel-header" style={{ padding: 'var(--space-4) var(--space-5)', margin: 0, flexWrap: 'wrap', gap: '10px' }}>
          <div className="panel-title">
            <Globe size={17} color="#6E56CF" />
            <span>Platform SEO Projects ({seoProjects.length})</span>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={openCreateProjectModal}
          >
            <Plus size={13} />
            <span>Create Project</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Project Name</th>
                <th>Target Domain</th>
                <th>Country</th>
                <th>Keywords</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && seoProjects.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: '#94A3B8' }}>
                    Loading SEO projects...
                  </td>
                </tr>
              ) : seoProjects.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: '#94A3B8' }}>
                    No SEO projects found. Create one to organize platform keywords.
                  </td>
                </tr>
              ) : (
                seoProjects.map((proj) => (
                  <tr key={proj.id}>
                    <td style={{ fontWeight: '700', color: '#111625' }}>{proj.name}</td>
                    <td>{proj.domain}</td>
                    <td>
                      <span className="badge badge-neutral">{proj.targetCountry || 'US'}</span>
                    </td>
                    <td>{proj.keywordCount}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openEditProjectModal(proj)}
                          aria-label={`Edit project ${proj.name}`}
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteProjectId === proj.id ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ background: '#DC2626', color: '#FFFFFF', border: 'none' }}
                              disabled={deletingProjectId === proj.id}
                              onClick={() => handleDeleteProject(proj)}
                            >
                              {deletingProjectId === proj.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteProjectId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#DC2626', borderColor: 'rgba(220, 38, 38, 0.3)' }}
                            onClick={() => setConfirmDeleteProjectId(proj.id)}
                            aria-label={`Delete project ${proj.name}`}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Keyword Modal */}
      {keywordModalOpen && (
        <div
          className="dashboard-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingKeyword ? 'Edit SEO Keyword' : 'Add SEO Keyword'}
          onClick={() => !isSavingKeyword && setKeywordModalOpen(false)}
        >
          <div
            className="dashboard-modal-container"
            style={{ maxWidth: '560px', width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title">
                <Target size={18} color="#6E56CF" />
                <span>{editingKeyword ? 'Edit SEO Keyword' : 'Add SEO Keyword'}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => !isSavingKeyword && setKeywordModalOpen(false)}
                aria-label="Close keyword modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveKeyword} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label htmlFor="admin-seo-kw-input" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                  Target Keyword *
                </label>
                <input
                  id="admin-seo-kw-input"
                  type="text"
                  className="input-field"
                  placeholder="e.g. enterprise ai marketing platform"
                  value={kwText}
                  onChange={(e) => setKwText(e.target.value)}
                  required
                />
              </div>

              {seoProjects.length > 0 && (
                <div>
                  <label htmlFor="admin-seo-kw-project" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    SEO Project
                  </label>
                  <select
                    id="admin-seo-kw-project"
                    className="input-field"
                    value={kwProjectId}
                    onChange={(e) => setKwProjectId(e.target.value)}
                  >
                    <option value="">Auto-assign Default Project</option>
                    {seoProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.domain})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-grid-2">
                <div>
                  <label htmlFor="admin-seo-kw-volume" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Search Volume
                  </label>
                  <input
                    id="admin-seo-kw-volume"
                    type="text"
                    className="input-field"
                    placeholder="e.g. 12,000/mo"
                    value={kwVolume}
                    onChange={(e) => setKwVolume(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="admin-seo-kw-cpc" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Estimated CPC
                  </label>
                  <input
                    id="admin-seo-kw-cpc"
                    type="text"
                    className="input-field"
                    placeholder="e.g. $3.50"
                    value={kwCpc}
                    onChange={(e) => setKwCpc(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div>
                  <label htmlFor="admin-seo-kw-diff" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Difficulty Label
                  </label>
                  <select
                    id="admin-seo-kw-diff"
                    className="input-field"
                    value={kwDifficulty}
                    onChange={(e) => setKwDifficulty(e.target.value)}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-seo-kw-score" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Difficulty Score (0–100)
                  </label>
                  <input
                    id="admin-seo-kw-score"
                    type="number"
                    min={0}
                    max={100}
                    className="input-field"
                    value={kwDifficultyScore}
                    onChange={(e) => setKwDifficultyScore(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div>
                  <label htmlFor="admin-seo-kw-intent" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Search Intent
                  </label>
                  <select
                    id="admin-seo-kw-intent"
                    className="input-field"
                    value={kwIntent}
                    onChange={(e) => setKwIntent(e.target.value)}
                  >
                    <option value="Informational">Informational</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Transactional">Transactional</option>
                    <option value="Navigational">Navigational</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-seo-kw-status" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Lifecycle Status
                  </label>
                  <select
                    id="admin-seo-kw-status"
                    className="input-field"
                    value={kwStatus}
                    onChange={(e) => setKwStatus(e.target.value)}
                  >
                    <option value="Targeted">Targeted</option>
                    <option value="Draft">Draft</option>
                    <option value="Published">Published</option>
                    <option value="Paused">Paused</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '8px', borderTop: '1px solid #E8ECF5', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isSavingKeyword}
                  onClick={() => setKeywordModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSavingKeyword}>
                  {isSavingKeyword ? 'Saving...' : editingKeyword ? 'Save Changes' : 'Create Keyword'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {projectModalOpen && (
        <div
          className="dashboard-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingProject ? 'Edit SEO Project' : 'Create SEO Project'}
          onClick={() => !isSavingProject && setProjectModalOpen(false)}
        >
          <div
            className="dashboard-modal-container"
            style={{ maxWidth: '480px', width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-header" style={{ padding: '16px 20px', borderBottom: '1px solid #E8ECF5', margin: 0 }}>
              <div className="panel-title">
                <Globe size={18} color="#6E56CF" />
                <span>{editingProject ? 'Edit SEO Project' : 'Create SEO Project'}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => !isSavingProject && setProjectModalOpen(false)}
                aria-label="Close project modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveProject} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label htmlFor="admin-seo-proj-name" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                  Project Name *
                </label>
                <input
                  id="admin-seo-proj-name"
                  type="text"
                  className="input-field"
                  placeholder="e.g. Zunme Core Organic Growth"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  required
                />
              </div>

              <div className="form-grid-2">
                <div>
                  <label htmlFor="admin-seo-proj-domain" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Target Domain *
                  </label>
                  <input
                    id="admin-seo-proj-domain"
                    type="text"
                    className="input-field"
                    placeholder="e.g. zunme.ai"
                    value={projDomain}
                    onChange={(e) => setProjDomain(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="admin-seo-proj-country" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                    Target Country
                  </label>
                  <input
                    id="admin-seo-proj-country"
                    type="text"
                    maxLength={10}
                    className="input-field"
                    placeholder="US"
                    value={projCountry}
                    onChange={(e) => setProjCountry(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '8px', borderTop: '1px solid #E8ECF5', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isSavingProject}
                  onClick={() => setProjectModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSavingProject}>
                  {isSavingProject ? 'Saving...' : editingProject ? 'Save Project' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
