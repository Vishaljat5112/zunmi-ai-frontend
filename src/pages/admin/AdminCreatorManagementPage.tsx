import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Search,
  MessageSquare,
  AlertCircle,
  X,
  Send,
  BadgeCheck,
  ShieldOff,
  Wallet,
  XCircle,
  Info
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { CreatorSubmission } from '../../types';
import '../../styles/dashboard.css';

interface AdminCreatorSubmissionItem extends CreatorSubmission {
  creatorName?: string;
  creatorEmail?: string;
}

interface AdminCreatorProfileItem {
  id: string;
  userId: string;
  displayName: string;
  bio: string;
  tierLevel: string;
  isVerified: boolean;
  totalEarnings: number;
  pendingBalance: number;
  followersCount: number;
  createdAt: string;
  userName?: string;
  userEmail?: string;
  totalSubmissions: number;
  approvedSubmissions: number;
}

interface AdminCreatorPayoutItem {
  id: string;
  creatorId: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  payoutMethod: string;
  requestedAt: string;
  processedAt?: string | null;
  creatorName?: string;
  creatorEmail?: string;
  isVerified: boolean;
}

type AdminCreatorTab = 'submissions' | 'badges' | 'payouts';

const normalizePayoutStatus = (raw: unknown): AdminCreatorPayoutItem['status'] => {
  const s = String(raw || 'PENDING').trim().toUpperCase();
  if (s === 'APPROVED' || s === 'REJECTED' || s === 'PAID') return s;
  return 'PENDING';
};

const formatCurrency = (val: number) =>
  `$${Number.isFinite(val) ? val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}`;

export const AdminCreatorManagementPage: React.FC = () => {
  const { showToast } = useApp();
  const [activeTab, setActiveTab] = useState<AdminCreatorTab>('submissions');

  // Submissions state
  const [creatorSubmissions, setCreatorSubmissions] = useState<AdminCreatorSubmissionItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSub, setSelectedSub] = useState<AdminCreatorSubmissionItem | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Creator Profiles & Badge Verification state
  const [creatorProfiles, setCreatorProfiles] = useState<AdminCreatorProfileItem[]>([]);
  const [profileSearch, setProfileSearch] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [verifyingProfileId, setVerifyingProfileId] = useState<string | null>(null);

  // Creator Payout Approvals state
  const [creatorPayouts, setCreatorPayouts] = useState<AdminCreatorPayoutItem[]>([]);
  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutStatusFilter, setPayoutStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [processingPayoutId, setProcessingPayoutId] = useState<string | null>(null);
  const [confirmRejectPayoutId, setConfirmRejectPayoutId] = useState<string | null>(null);

  const loadAllCreatorGovernanceData = useCallback(async () => {
    const [subsRes, profilesRes, payoutsRes] = await Promise.allSettled([
      apiClient.getAdminCreatorSubmissions(),
      apiClient.getAdminCreatorProfiles(),
      apiClient.getAdminCreatorPayouts()
    ]);

    if (subsRes.status === 'fulfilled') {
      const mapped: AdminCreatorSubmissionItem[] = (subsRes.value.submissions || []).map((s) => ({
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
    } else {
      showToast(
        subsRes.reason instanceof Error ? subsRes.reason.message : 'Failed to load creator queue.',
        'error'
      );
    }

    if (profilesRes.status === 'fulfilled') {
      const mappedProfiles: AdminCreatorProfileItem[] = (profilesRes.value.profiles || []).map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        displayName: String(p.display_name || p.user_name || 'Unnamed Creator'),
        bio: String(p.bio || ''),
        tierLevel: String(p.tier_level || 'Tier 1'),
        isVerified: Boolean(p.is_verified),
        totalEarnings: Number(p.total_earnings ?? 0),
        pendingBalance: Number(p.pending_balance ?? 0),
        followersCount: Number(p.followers_count ?? 0),
        createdAt: String(p.created_at || new Date().toISOString()),
        userName: p.user_name ? String(p.user_name) : undefined,
        userEmail: p.user_email ? String(p.user_email) : undefined,
        totalSubmissions: Number(p.total_submissions ?? 0),
        approvedSubmissions: Number(p.approved_submissions ?? 0)
      }));
      setCreatorProfiles(mappedProfiles);
    } else {
      showToast(
        profilesRes.reason instanceof Error ? profilesRes.reason.message : 'Failed to load creator profiles.',
        'error'
      );
    }

    if (payoutsRes.status === 'fulfilled') {
      const mappedPayouts: AdminCreatorPayoutItem[] = (payoutsRes.value.payouts || []).map((po) => ({
        id: String(po.id),
        creatorId: String(po.creator_id),
        amount: Number(po.amount ?? 0),
        status: normalizePayoutStatus(po.status),
        payoutMethod: String(po.payout_method || 'Direct Bank / ACH'),
        requestedAt: String(po.requested_at || new Date().toISOString()),
        processedAt: po.processed_at ? String(po.processed_at) : null,
        creatorName: po.creator_name ? String(po.creator_name) : po.display_name ? String(po.display_name) : undefined,
        creatorEmail: po.creator_email ? String(po.creator_email) : undefined,
        isVerified: Boolean(po.is_verified)
      }));
      setCreatorPayouts(mappedPayouts);
    } else {
      showToast(
        payoutsRes.reason instanceof Error ? payoutsRes.reason.message : 'Failed to load creator payouts.',
        'error'
      );
    }
  }, [showToast]);

  useEffect(() => {
    void loadAllCreatorGovernanceData();
  }, [loadAllCreatorGovernanceData]);

  const filteredSubmissions = creatorSubmissions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.creatorName || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProfiles = creatorProfiles.filter((p) => {
    if (verifiedFilter === 'verified' && !p.isVerified) return false;
    if (verifiedFilter === 'unverified' && p.isVerified) return false;
    const q = profileSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      (p.userName || '').toLowerCase().includes(q) ||
      (p.userEmail || '').toLowerCase().includes(q) ||
      p.tierLevel.toLowerCase().includes(q)
    );
  });

  const filteredPayouts = creatorPayouts.filter((po) => {
    if (payoutStatusFilter !== 'ALL' && po.status !== payoutStatusFilter) return false;
    const q = payoutSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      po.id.toLowerCase().includes(q) ||
      (po.creatorName || '').toLowerCase().includes(q) ||
      (po.creatorEmail || '').toLowerCase().includes(q) ||
      po.payoutMethod.toLowerCase().includes(q)
    );
  });

  const pendingReviewsCount = creatorSubmissions.filter((s) => s.status === 'IN_REVIEW').length;
  const verifiedCreatorsCount = creatorProfiles.filter((p) => p.isVerified).length;
  const pendingPayoutsCount = creatorPayouts.filter((po) => po.status === 'PENDING').length;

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

  const handleToggleCreatorVerification = async (profile: AdminCreatorProfileItem) => {
    const nextVerified = !profile.isVerified;
    setVerifyingProfileId(profile.id);
    try {
      const res = await apiClient.verifyAdminCreatorProfile(profile.id, nextVerified);
      const confirmedVerified = res.profile ? Boolean(res.profile.is_verified) : nextVerified;
      setCreatorProfiles((prev) =>
        prev.map((p) => (p.id === profile.id ? { ...p, isVerified: confirmedVerified } : p))
      );
      setCreatorPayouts((prev) =>
        prev.map((po) => (po.creatorId === profile.userId ? { ...po, isVerified: confirmedVerified } : po))
      );
      showToast(
        confirmedVerified
          ? `${profile.displayName} verified badge enabled in MySQL`
          : `${profile.displayName} verified badge revoked in MySQL`,
        'success'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update creator verification.', 'error');
    } finally {
      setVerifyingProfileId(null);
    }
  };

  const handlePayoutDecision = async (payout: AdminCreatorPayoutItem, status: 'APPROVED' | 'REJECTED') => {
    setProcessingPayoutId(payout.id);
    try {
      const res = await apiClient.updateAdminCreatorPayoutStatus(payout.id, status);
      const updatedStatus = normalizePayoutStatus(res.payout?.status || status);
      const updatedProcessedAt = res.payout?.processed_at || new Date().toISOString();
      setCreatorPayouts((prev) =>
        prev.map((po) =>
          po.id === payout.id
            ? { ...po, status: updatedStatus, processedAt: updatedProcessedAt }
            : po
        )
      );
      setConfirmRejectPayoutId(null);
      showToast(
        updatedStatus === 'APPROVED'
          ? `Payout ${payout.id} marked APPROVED in MySQL (no live transfer executed)`
          : `Payout ${payout.id} marked REJECTED in MySQL`,
        'success'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update payout status.', 'error');
    } finally {
      setProcessingPayoutId(null);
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
            Review creator asset submissions, verify creator badges, and approve or reject payout requests in MariaDB.
          </p>
        </div>

        <div className="dashboard-header-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <div className="badge badge-warning">{pendingReviewsCount} Pending Reviews</div>
          <div className="badge badge-info">{verifiedCreatorsCount} Verified Creators</div>
          <div className="badge badge-neutral">{pendingPayoutsCount} Pending Payouts</div>
        </div>
      </div>

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Creator Management Sections"
        style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'submissions'}
          className={`btn btn-sm ${activeTab === 'submissions' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setActiveTab('submissions')}
        >
          <Sparkles size={14} />
          <span>Submissions Queue ({creatorSubmissions.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'badges'}
          className={`btn btn-sm ${activeTab === 'badges' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setActiveTab('badges')}
        >
          <BadgeCheck size={14} />
          <span>Creator Badges ({creatorProfiles.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'payouts'}
          className={`btn btn-sm ${activeTab === 'payouts' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setActiveTab('payouts')}
        >
          <Wallet size={14} />
          <span>Payout Approvals ({creatorPayouts.length})</span>
        </button>
      </div>

      {/* TAB 1: Creator Submissions Queue */}
      {activeTab === 'submissions' && (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="panel-header" style={{ padding: 'var(--space-4) var(--space-5)', margin: 0, flexWrap: 'wrap', gap: '12px' }}>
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
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                      No creator submissions found in database.
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((sub) => (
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
      )}

      {/* TAB 2: Creator Profiles & Badge Verification */}
      {activeTab === 'badges' && (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="panel-header" style={{ padding: 'var(--space-4) var(--space-5)', margin: 0, flexWrap: 'wrap', gap: '12px' }}>
            <div className="panel-title">Creator Profiles & Verification Badges</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'inline-flex', gap: '6px' }}>
                {(['all', 'verified', 'unverified'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    className={`btn btn-sm ${verifiedFilter === statusKey ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setVerifiedFilter(statusKey)}
                    style={{ padding: '4px 10px', fontSize: '11px', textTransform: 'capitalize' }}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>
              <div className="search-box-wrap" style={{ maxWidth: '280px' }}>
                <Search size={14} />
                <input
                  type="text"
                  className="input-field"
                  placeholder="Search creators..."
                  value={profileSearch}
                  onChange={(e) => setProfileSearch(e.target.value)}
                  style={{ padding: '6px 12px 6px 36px' }}
                />
              </div>
            </div>
          </div>

          <div className="table-responsive">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>Tier</th>
                  <th>Submissions</th>
                  <th>Earnings / Pending</th>
                  <th>Badge Status</th>
                  <th style={{ textAlign: 'right' }}>Verification Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProfiles.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                      No creator profiles found in database.
                    </td>
                  </tr>
                ) : (
                  filteredProfiles.map((profile) => {
                    const isBusy = verifyingProfileId === profile.id;
                    return (
                      <tr key={profile.id}>
                        <td>
                          <div style={{ fontWeight: '700', color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>{profile.displayName}</span>
                            {profile.isVerified && <BadgeCheck size={14} color="#10B981" aria-label="Verified Badge" />}
                          </div>
                          {(profile.userEmail || profile.userName) && (
                            <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                              {profile.userName ? `${profile.userName} · ` : ''}
                              {profile.userEmail || profile.userId}
                            </div>
                          )}
                        </td>

                        <td>
                          <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                            {profile.tierLevel}
                          </span>
                        </td>

                        <td>
                          <span style={{ fontWeight: 600, color: '#111625' }}>
                            {profile.approvedSubmissions} / {profile.totalSubmissions}
                          </span>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>Approved / Total</div>
                        </td>

                        <td>
                          <div style={{ fontWeight: 600, color: '#111625' }}>{formatCurrency(profile.totalEarnings)}</div>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>
                            Pending: {formatCurrency(profile.pendingBalance)}
                          </div>
                        </td>

                        <td>
                          <span className={`status-chip ${profile.isVerified ? 'success' : 'warning'}`}>
                            {profile.isVerified ? <BadgeCheck size={12} /> : <Clock size={12} />}
                            {profile.isVerified ? 'VERIFIED' : 'UNVERIFIED'}
                          </span>
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${profile.isVerified ? 'btn-outline' : 'btn-secondary'}`}
                            disabled={isBusy}
                            onClick={() => handleToggleCreatorVerification(profile)}
                            style={{ padding: '4px 10px', fontSize: '11px' }}
                          >
                            {profile.isVerified ? <ShieldOff size={12} /> : <BadgeCheck size={12} />}
                            <span>
                              {isBusy
                                ? 'Updating...'
                                : profile.isVerified
                                ? 'Revoke Badge'
                                : 'Verify Badge'}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Payout Requests Approval Queue */}
      {activeTab === 'payouts' && (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="panel-header" style={{ padding: 'var(--space-4) var(--space-5)', margin: 0, flexWrap: 'wrap', gap: '12px' }}>
            <div className="panel-title">Creator Payout Requests Queue</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '6px' }}>
                {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    className={`btn btn-sm ${payoutStatusFilter === statusKey ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setPayoutStatusFilter(statusKey)}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>
              <div className="search-box-wrap" style={{ maxWidth: '280px' }}>
                <Search size={14} />
                <input
                  type="text"
                  className="input-field"
                  placeholder="Filter payouts..."
                  value={payoutSearch}
                  onChange={(e) => setPayoutSearch(e.target.value)}
                  style={{ padding: '6px 12px 6px 36px' }}
                />
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px var(--space-5)',
              background: 'rgba(99, 102, 241, 0.06)',
              borderTop: '1px solid rgba(148, 163, 184, 0.16)',
              borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
              fontSize: '12px',
              color: '#475569'
            }}
          >
            <Info size={14} color="#6366F1" style={{ flexShrink: 0 }} />
            <span>
              Approving or rejecting records the decision in MariaDB only. Live Stripe payout transfers are not executed from this panel.
            </span>
          </div>

          <div className="table-responsive">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Creator & Request ID</th>
                  <th>Amount</th>
                  <th>Payout Method</th>
                  <th>Requested / Processed</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Decision Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: '#94A3B8' }}>
                      No creator payout requests found in database.
                    </td>
                  </tr>
                ) : (
                  filteredPayouts.map((po) => {
                    const isBusy = processingPayoutId === po.id;
                    const isPending = po.status === 'PENDING';
                    const isConfirmingReject = confirmRejectPayoutId === po.id;
                    return (
                      <tr key={po.id}>
                        <td>
                          <div style={{ fontWeight: '700', color: '#111625', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>{po.creatorName || po.creatorId}</span>
                            {po.isVerified && <BadgeCheck size={14} color="#10B981" aria-label="Verified Creator" />}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                            {po.creatorEmail ? `${po.creatorEmail} · ` : ''}
                            <code>{po.id}</code>
                          </div>
                        </td>

                        <td style={{ fontWeight: 700, color: '#111625' }}>
                          {formatCurrency(po.amount)}
                        </td>

                        <td>{po.payoutMethod}</td>

                        <td>
                          <div>{new Date(po.requestedAt).toLocaleDateString()}</div>
                          {po.processedAt && (
                            <div style={{ fontSize: '11px', color: '#64748B' }}>
                              Processed {new Date(po.processedAt).toLocaleDateString()}
                            </div>
                          )}
                        </td>

                        <td>
                          <span
                            className={`status-chip ${
                              po.status === 'APPROVED' || po.status === 'PAID'
                                ? 'success'
                                : po.status === 'PENDING'
                                ? 'warning'
                                : 'danger'
                            }`}
                          >
                            {po.status === 'APPROVED' || po.status === 'PAID' ? (
                              <CheckCircle2 size={12} />
                            ) : po.status === 'PENDING' ? (
                              <Clock size={12} />
                            ) : (
                              <XCircle size={12} />
                            )}
                            {po.status}
                          </span>
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          {isPending ? (
                            isConfirmingReject ? (
                              <div style={{ display: 'inline-flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  disabled={isBusy}
                                  onClick={() => handlePayoutDecision(po, 'REJECTED')}
                                  style={{ padding: '4px 8px', fontSize: '11px' }}
                                >
                                  <XCircle size={12} />
                                  <span>{isBusy ? 'Saving...' : 'Confirm Reject'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRejectPayoutId(null)}
                                  style={{ padding: '4px 8px', fontSize: '11px' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div style={{ display: 'inline-flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-secondary"
                                  disabled={isBusy}
                                  onClick={() => handlePayoutDecision(po, 'APPROVED')}
                                  title="Approve Payout Request"
                                  style={{ padding: '4px 8px', fontSize: '11px' }}
                                >
                                  <CheckCircle2 size={12} />
                                  <span>{isBusy ? 'Saving...' : 'Approve'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRejectPayoutId(po.id)}
                                  title="Reject Payout Request"
                                  style={{ padding: '4px 8px', fontSize: '11px' }}
                                >
                                  <XCircle size={12} />
                                  <span>Reject</span>
                                </button>
                              </div>
                            )
                          ) : (
                            <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>
                              Finalized ({po.status})
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
