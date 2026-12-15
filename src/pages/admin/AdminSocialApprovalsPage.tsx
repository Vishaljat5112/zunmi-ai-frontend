import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Check,
  X,
  RefreshCw,
  MessageCircle,
  History,
  Clock,
  Calendar,
  User as UserIcon,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import '../../styles/dashboard.css';

interface ApprovalPost {
  id: string;
  title: string;
  content: string;
  platforms: string[];
  scheduledDate: string;
  scheduledTime: string;
  approvalStatus: string;
  creatorName?: string;
  submittedAt?: string;
  hasMedia?: boolean;
  mediaUrl?: string | null;
  mediaType?: string | null;
}

export const AdminSocialApprovalsPage: React.FC = () => {
  const { showToast } = useApp();
  const [posts, setPosts] = useState<ApprovalPost[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<string>('PENDING_APPROVAL');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedPost, setSelectedPost] = useState<ApprovalPost | null>(null);
  const [comments, setComments] = useState<Array<Record<string, unknown>>>([]);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [feedback, setFeedback] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadApprovals = useCallback(async (statusFilter = filter) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.getSocialApprovals(statusFilter === 'ALL' ? undefined : statusFilter);
      const rawPosts = (res.posts || []) as Array<Record<string, unknown>>;
      const mapped: ApprovalPost[] = rawPosts.map((p) => {
        let platforms: string[] = [];
        if (typeof p.platforms_json === 'string') {
          try {
            const parsed = JSON.parse(p.platforms_json);
            if (Array.isArray(parsed)) platforms = parsed.map(String);
          } catch {}
        }
        if (platforms.length === 0 && p.platform) platforms = [String(p.platform)];
        return {
          id: String(p.id),
          title: String(p.title || 'Untitled Post'),
          content: String(p.content || ''),
          platforms,
          scheduledDate: String(p.scheduled_date || '').split('T')[0],
          scheduledTime: String(p.scheduled_time || '09:00'),
          approvalStatus: String(p.approval_status || 'DRAFT').toUpperCase(),
          creatorName: String(p.creator_name || p.creator_email || p.user_id || 'Creator'),
          submittedAt: p.submitted_at ? String(p.submitted_at) : undefined,
          hasMedia: Boolean(p.has_media),
          mediaUrl: p.media_url ? String(p.media_url) : null,
          mediaType: p.media_type ? String(p.media_type) : null
        };
      });
      setPosts(mapped);
      setCounts((res.counts || {}) as Record<string, number>);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load social approval requests.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadApprovals(filter);
  }, [filter, loadApprovals]);

  const openDetails = async (post: ApprovalPost) => {
    setSelectedPost(post);
    setFeedback('');
    try {
      const res = await apiClient.getSocialPostApprovalDetails(post.id);
      setComments((res.comments || []) as Array<Record<string, unknown>>);
      setHistory((res.history || []) as Array<Record<string, unknown>>);
    } catch {
      setComments([]);
      setHistory([]);
    }
  };

  const handleDecision = async (decision: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED') => {
    if (!selectedPost) return;
    if ((decision === 'REJECTED' || decision === 'CHANGES_REQUESTED') && !feedback.trim()) {
      showToast('Please enter a comment explaining the rejection or requested changes.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.reviewSocialPost(selectedPost.id, {
        decision,
        comment: feedback.trim() || undefined
      });
      showToast(`Post ${decision.replace('_', ' ').toLowerCase()} successfully.`, 'success');
      setSelectedPost(null);
      await loadApprovals(filter);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit review decision.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusTabs = [
    { key: 'PENDING_APPROVAL', label: 'Pending Approval', count: counts.PENDING_APPROVAL ?? 0 },
    { key: 'APPROVED', label: 'Approved', count: counts.APPROVED ?? 0 },
    { key: 'CHANGES_REQUESTED', label: 'Changes Requested', count: counts.CHANGES_REQUESTED ?? 0 },
    { key: 'REJECTED', label: 'Rejected', count: counts.REJECTED ?? 0 },
    { key: 'ALL', label: 'All Posts', count: counts.all ?? 0 }
  ];

  return (
    <div className="dashboard-page-container">
      <div className="dashboard-header">
        <div className="dashboard-title-group">
          <h1>
            <ShieldCheck size={26} color="#635BFF" />
            Social Content Approvals
          </h1>
          <p className="dashboard-subtitle">
            Review, approve, reject, or request changes on Creator social media posts before scheduled or live publishing.
          </p>
        </div>

        <div className="dashboard-header-actions" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span className="badge badge-warning">
            {counts.PENDING_APPROVAL ?? 0} Pending Review
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => loadApprovals(filter)} disabled={isLoading}>
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {statusTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`btn btn-sm ${filter === t.key ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter(t.key)}
          >
            <span>{t.label}</span>
            <span style={{ opacity: 0.8 }}>({t.count})</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="glass-panel" style={{ padding: '12px 16px', marginBottom: '16px', borderColor: '#FCA5A5', background: '#FEF2F2', color: '#B91C1C', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="glass-panel">
        {isLoading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>Loading approval queue...</div>
        ) : posts.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
            No social posts found in {filter.replace('_', ' ')} status.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {posts.map((post) => (
              <div
                key={post.id}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  background: '#FAFBFD',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '16px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ flex: 1, minWidth: 'min(100%, 260px)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <span className={`badge ${post.approvalStatus === 'APPROVED' ? 'badge-success' : post.approvalStatus === 'PENDING_APPROVAL' ? 'badge-warning' : 'badge-neutral'}`}>
                      {post.approvalStatus}
                    </span>
                    <span style={{ fontSize: '12px', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <UserIcon size={12} /> {post.creatorName}
                    </span>
                    <span style={{ fontSize: '12px', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={12} /> {post.scheduledDate} {post.scheduledTime}
                    </span>
                    {post.submittedAt && (
                      <span style={{ fontSize: '12px', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} /> Submitted {new Date(post.submittedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#111625', margin: '0 0 4px' }}>{post.title}</h3>
                  <p style={{ fontSize: '13px', color: '#475569', margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{post.content}</p>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {post.platforms.map((plt) => (
                      <span key={plt} className="badge badge-primary" style={{ fontSize: '11px' }}>{plt.toUpperCase()}</span>
                    ))}
                    {post.hasMedia && (
                      <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                        Media: {post.mediaType || 'image'}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => openDetails(post)}>
                    Review Post
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedPost && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'clamp(10px, 3vw, 16px)' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '680px', maxHeight: '90dvh', overflowY: 'auto', padding: 'clamp(14px, 3vw, 20px)', background: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0, minWidth: 0, overflowWrap: 'anywhere' }}>{selectedPost.title}</h2>
              <button type="button" className="btn btn-sm btn-ghost" style={{ flexShrink: 0 }} onClick={() => setSelectedPost(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '10px' }}>
              Creator: <strong>{selectedPost.creatorName}</strong> • Scheduled: <strong>{selectedPost.scheduledDate} {selectedPost.scheduledTime}</strong> • Status: <strong>{selectedPost.approvalStatus}</strong>
            </div>

            <p style={{ fontSize: '13.5px', color: '#1E293B', whiteSpace: 'pre-wrap', padding: '12px', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              {selectedPost.content}
            </p>

            {selectedPost.mediaUrl && (
              <div style={{ marginTop: '10px' }}>
                {selectedPost.mediaType === 'video' ? (
                  <video src={selectedPost.mediaUrl} controls style={{ maxWidth: '100%', maxHeight: '240px', borderRadius: '8px' }} />
                ) : (
                  <img src={selectedPost.mediaUrl} alt={selectedPost.title} style={{ maxWidth: '100%', maxHeight: '240px', borderRadius: '8px', objectFit: 'contain' }} />
                )}
              </div>
            )}

            <div style={{ marginTop: '14px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>Admin Review Feedback</label>
              <textarea
                className="input-field"
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Enter approval notes or reason for rejection / requested changes..."
              />
            </div>

            {selectedPost.approvalStatus === 'PENDING_APPROVAL' && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                <button type="button" className="btn btn-sm btn-primary" style={{ background: '#16A34A', borderColor: '#16A34A' }} disabled={isSubmitting} onClick={() => handleDecision('APPROVED')}>
                  <Check size={14} /> Approve
                </button>
                <button type="button" className="btn btn-sm btn-outline" style={{ color: '#C2410C', borderColor: '#FDBA74' }} disabled={isSubmitting} onClick={() => handleDecision('CHANGES_REQUESTED')}>
                  Request Changes
                </button>
                <button type="button" className="btn btn-sm btn-outline" style={{ color: '#BE123C', borderColor: '#FDA4AF' }} disabled={isSubmitting} onClick={() => handleDecision('REJECTED')}>
                  Reject
                </button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px', marginTop: '16px' }}>
              <div style={{ padding: '10px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MessageCircle size={13} /> Comments ({comments.length})
                </div>
                {comments.length === 0 ? <div style={{ fontSize: '12px', color: '#64748B' }}>No comments yet.</div> : comments.map((c, idx) => (
                  <div key={idx} style={{ fontSize: '12px', marginBottom: '6px', paddingBottom: '6px', borderBottom: '1px solid #E2E8F0' }}>
                    <strong>{String(c.user_name || 'User')}</strong>: {String(c.comment || '')}
                  </div>
                ))}
              </div>
              <div style={{ padding: '10px', background: '#FAFBFD', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <History size={13} /> Approval History ({history.length})
                </div>
                {history.length === 0 ? <div style={{ fontSize: '12px', color: '#64748B' }}>No history yet.</div> : history.map((h, idx) => (
                  <div key={idx} style={{ fontSize: '12px', marginBottom: '6px', paddingBottom: '6px', borderBottom: '1px solid #E2E8F0' }}>
                    <strong>{String(h.action || '')}</strong> by {String(h.actor_name || 'User')} ({String(h.to_status || '')})
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
