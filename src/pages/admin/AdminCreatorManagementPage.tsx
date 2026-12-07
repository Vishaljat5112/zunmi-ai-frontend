import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Search,
  MessageSquare,
  AlertCircle,
  X,
  Send
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { CreatorSubmission } from '../../types';
import '../../styles/dashboard.css';

interface AdminCreatorSubmissionItem extends CreatorSubmission {
  creatorName?: string;
  creatorEmail?: string;
}

export const AdminCreatorManagementPage: React.FC = () => {
  const { showToast } = useApp();
  const [creatorSubmissions, setCreatorSubmissions] = useState<AdminCreatorSubmissionItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSub, setSelectedSub] = useState<AdminCreatorSubmissionItem | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    apiClient.getAdminCreatorSubmissions()
      .then((res) => {
        const mapped: AdminCreatorSubmissionItem[] = (res.submissions || []).map((s) => ({
          id: String(s.id),
          title: String(s.title || ''),
          type: String(s.type || 'Template'),
          category: String(s.category || 'General'),
          status: (String(s.status || 'IN_REVIEW') as CreatorSubmission['status']),
          submittedAt: String(s.submitted_at || s.submittedAt || new Date().toISOString()),
          downloads: Number(s.downloads || 0),
          feedback: s.feedback ? String(s.feedback) : undefined,
          creatorName: s.creator_name ? String(s.creator_name) : undefined,
          creatorEmail: s.creator_email ? String(s.creator_email) : undefined
        }));
        setCreatorSubmissions(mapped);
      })
      .catch((err: unknown) => showToast(err instanceof Error ? err.message : 'Failed to load creator queue.', 'error'));
  }, [showToast]);

  const filtered = creatorSubmissions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.creatorName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleStatusChange = async (
    id: string,
    status: 'APPROVED' | 'CHANGES_REQUESTED',
    feedback?: string
  ) => {
    setIsSaving(true);
    try {
      const res = await apiClient.reviewAdminCreatorSubmission(id, status, feedback);
      const nextStatus = (res.status || status) as CreatorSubmission['status'];
      const nextFeedback = res.feedback !== undefined ? res.feedback : feedback;
      setCreatorSubmissions((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                status: nextStatus,
                feedback: nextFeedback !== undefined ? nextFeedback : s.feedback
              }
            : s
        )
      );
      showToast(
        nextStatus === 'APPROVED'
          ? 'Submission approved in MySQL'
          : 'Changes requested & saved in MySQL',
        'success'
      );
      setSelectedSub(null);
      setFeedbackDraft('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update submission.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const openChangesModal = (sub: AdminCreatorSubmissionItem) => {
    setSelectedSub(sub);
    setFeedbackDraft(sub.feedback || '');
  };

  const handleSubmitChangesRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;
    const trimmed = feedbackDraft.trim();
    if (!trimmed) {
      showToast('Please enter review feedback for the creator.', 'warning');
      return;
    }
    await handleStatusChange(selectedSub.id, 'CHANGES_REQUESTED', trimmed);
  };

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <Sparkles size={26} color="#A78BFA" />
            Creator Management & Verification
          </h1>
          <p className="dashboard-subtitle">
            Review creator asset submissions, verify creator badges, provide editorial review feedback, and manage publishing approvals.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <div className="badge badge-warning">
            {creatorSubmissions.filter((s) => s.status === 'IN_REVIEW').length} Pending Reviews
          </div>
        </div>
      </div>

      {/* Creator Queue Table */}
      <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="panel-header" style={{ padding: 'var(--space-4) var(--space-5)', margin: 0 }}>
          <div className="panel-title">Creator Submissions Review Queue</div>
          <div className="search-box-wrap" style={{ maxWidth: '320px' }}>
            <Search size={14} />
            <input
              type="text"
              className="input-field"
              placeholder="Filter submissions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ padding: '6px 12px 6px 36px' }}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Submission Title</th>
                <th>Asset Type</th>
                <th>Category</th>
                <th>Submitted Date</th>
                <th>Review Status</th>
                <th style={{ textAlign: 'right' }}>Editorial Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                    No creator submissions found in database.
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => (
                  <tr key={sub.id}>
                    <td>
                      <div style={{ fontWeight: '700', color: '#111625' }}>{sub.title}</div>
                      {sub.creatorName && (
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          By {sub.creatorName} {sub.creatorEmail ? `(${sub.creatorEmail})` : ''}
                        </div>
                      )}
                      {sub.feedback && (
                        <div style={{ fontSize: '11px', color: '#D97706', marginTop: '2px' }}>
                          Feedback: {sub.feedback}
                        </div>
                      )}
                    </td>

                    <td>
                      <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                        {sub.type}
                      </span>
                    </td>

                    <td>{sub.category}</td>

                    <td>{new Date(sub.submittedAt).toLocaleDateString()}</td>

                    <td>
                      <span
                        className={`status-chip ${
                          sub.status === 'APPROVED'
                            ? 'success'
                            : sub.status === 'IN_REVIEW'
                            ? 'warning'
                            : 'danger'
                        }`}
                      >
                        {sub.status === 'APPROVED' ? (
                          <CheckCircle2 size={12} />
                        ) : sub.status === 'IN_REVIEW' ? (
                          <Clock size={12} />
                        ) : (
                          <AlertCircle size={12} />
                        )}
                        {sub.status.replace('_', ' ')}
                      </span>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => handleStatusChange(sub.id, 'APPROVED', 'Approved by Admin team for quality standards.')}
                          disabled={sub.status === 'APPROVED' || isSaving}
                          title="Approve Submission"
                          style={{ padding: '4px 8px', fontSize: '11px' }}
                        >
                          <CheckCircle2 size={12} />
                          <span>Approve</span>
                        </button>

                        <button
                          className="btn btn-sm btn-outline"
                          onClick={() => openChangesModal(sub)}
                          disabled={isSaving}
                          title="Request Changes"
                          style={{ padding: '4px 8px', fontSize: '11px' }}
                        >
                          <MessageSquare size={12} />
                          <span>Changes</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Changes Modal */}
      {selectedSub && (
        <div className="modal-overlay" onClick={() => setSelectedSub(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Request Changes: {selectedSub.title}</div>
              <button className="btn-ghost" onClick={() => setSelectedSub(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitChangesRequest} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#111625', marginBottom: '6px' }}>
                  Editorial Review Feedback (Saved in MySQL)
                </label>
                <textarea
                  className="input-field"
                  rows={4}
                  placeholder="Describe the changes required before approval..."
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedSub(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
                  <Send size={13} />
                  <span>{isSaving ? 'Saving...' : 'Submit Changes Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
