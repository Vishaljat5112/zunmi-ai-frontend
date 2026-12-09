import React, { useEffect, useState } from 'react';
import { NavLink, useParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ShieldCheck,
  Star,
  Users,
  Download,
  Share2,
  Briefcase,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Award,
  Layers,
  Heart
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { HireCreatorModal } from '../../components/modals/HireCreatorModal';
import { AssetPaywallModal } from '../../components/modals/AssetPaywallModal';
import './PublicCreatorProfilePage.css';

interface CreatorAsset {
  id: string;
  title: string;
  category: string;
  downloads: number;
  likes: number;
  isPro: boolean;
  format: string;
}

export const PublicCreatorProfilePage: React.FC = () => {
  const { creatorId } = useParams<{ creatorId: string }>();
  const navigate = useNavigate();
  const { showToast } = useApp();

  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'assets' | 'reviews' | 'about'>('assets');
  const [isHireModalOpen, setIsHireModalOpen] = useState(false);
  const [selectedPaywallAsset, setSelectedPaywallAsset] = useState<CreatorAsset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<{
    id: string;
    userId: string;
    displayName: string;
    bio: string;
    tierLevel: string;
    isVerified: boolean;
    followersCount: number;
    createdAt: string;
    submissions: Array<{
      id: string;
      title: string;
      type: string;
      category: string;
      downloads: number;
      submittedAt: string;
    }>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const targetId = creatorId || 'usr_creator';
    setIsLoading(true);
    setErrorMsg(null);
    apiClient
      .getPublicCreatorProfile(targetId)
      .then((res) => {
        if (!active) return;
        setProfileData(res.creator);
        setFollowerCount(Number(res.creator.followersCount || 0));
      })
      .catch((err) => {
        if (!active) return;
        setProfileData(null);
        setErrorMsg(err instanceof Error ? err.message : 'Creator profile not found.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [creatorId]);

  if (isLoading) {
    return (
      <div className="dashboard-page-container" style={{ padding: '48px', textAlign: 'center', color: '#64748B' }}>
        Loading creator profile...
      </div>
    );
  }

  if (errorMsg || !profileData) {
    return (
      <div className="dashboard-page-container" style={{ padding: '48px', textAlign: 'center' }}>
        <p style={{ color: '#DC2626', fontWeight: 600, marginBottom: '12px' }}>
          {errorMsg || 'Creator profile not found.'}
        </p>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate(-1)}>
          Go Back
        </button>
      </div>
    );
  }

  const totalDownloadsCount = profileData.submissions.reduce((sum, s) => sum + Number(s.downloads || 0), 0);
  const creator = {
    id: profileData.id,
    name: profileData.displayName || 'Creator',
    handle: `@${(profileData.userId || profileData.id).replace(/[^a-zA-Z0-9_]/g, '_')}`,
    tier: profileData.tierLevel || 'Creator',
    badge: profileData.isVerified ? 'Verified Creator' : 'Creator',
    bio: profileData.bio || '',
    specialty: 'Approved Zunme AI Creator',
    rating: 5.0,
    reviewsCount: 0,
    totalDownloads: String(totalDownloadsCount),
    totalAssets: profileData.submissions.length,
    joinedDate: profileData.createdAt ? new Date(profileData.createdAt).toLocaleDateString() : ''
  };

  const assets: CreatorAsset[] = profileData.submissions.map((s) => ({
    id: s.id,
    title: s.title,
    category: s.category || s.type || 'Template',
    downloads: Number(s.downloads || 0),
    likes: 0,
    isPro: false,
    format: s.type || 'Template'
  }));

  const handleFollowToggle = () => {
    if (isFollowing) {
      setIsFollowing(false);
      setFollowerCount((prev) => prev - 1);
      showToast(`Unfollowed ${creator.name}`, 'info');
    } else {
      setIsFollowing(true);
      setFollowerCount((prev) => prev + 1);
      showToast(`You are now following ${creator.name}! You will receive new asset alerts.`, 'success');
    }
  };

  const handleAssetClick = (asset: CreatorAsset) => {
    if (asset.isPro) {
      setSelectedPaywallAsset(asset);
    } else {
      showToast(`Asset "${asset.title}" copied to your clipboard & saved to library!`, 'success');
    }
  };

  return (
    <div className="creator-profile-page">
      {/* Top Banner Navigation */}
      <div className="creator-profile-topbar">
        <div className="creator-profile-container">
          <button
            type="button"
            className="btn-back-link"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={16} />
            <span>Back to Workspace</span>
          </button>
          <NavLink to="/" className="creator-profile-brand">
            <img src="/zunme_logo.png" alt="Zunme AI" style={{ height: '30px', width: 'auto', display: 'block' }} />
          </NavLink>
        </div>
      </div>

      {/* Hero Banner Header */}
      <div className="creator-hero-banner">
        <div className="creator-profile-container">
          <div className="creator-hero-card">
            <div className="creator-avatar-wrap">
              <div className="creator-avatar-letter">
                {creator.name.charAt(0)}
              </div>
              <div className="creator-verified-badge" title="Verified Zunme Creator">
                <ShieldCheck size={18} />
              </div>
            </div>

            <div className="creator-details">
              <div className="creator-name-row">
                <h1 className="creator-name">{creator.name}</h1>
                <span className="creator-tier-pill">{creator.tier}</span>
                <span className="creator-specialty-badge">{creator.badge}</span>
              </div>
              <p className="creator-handle">{creator.handle} • Joined {creator.joinedDate}</p>
              <p className="creator-bio">{creator.bio}</p>

              <div className="creator-metrics-row">
                <div className="c-metric">
                  <span className="c-metric-val">{creator.totalDownloads}</span>
                  <span className="c-metric-lbl">Total Downloads</span>
                </div>
                <div className="c-metric-divider" />
                <div className="c-metric">
                  <span className="c-metric-val">{followerCount.toLocaleString()}</span>
                  <span className="c-metric-lbl">Followers</span>
                </div>
                <div className="c-metric-divider" />
                <div className="c-metric">
                  <span className="c-metric-val">
                    <Star size={14} className="star-icon" fill="#F59E0B" />
                    {creator.rating}
                  </span>
                  <span className="c-metric-lbl">{creator.reviewsCount} Reviews</span>
                </div>
              </div>
            </div>

            <div className="creator-hero-actions">
              <button
                type="button"
                className={`btn-follow ${isFollowing ? 'is-following' : ''}`}
                onClick={handleFollowToggle}
              >
                <Heart size={15} fill={isFollowing ? 'currentColor' : 'none'} />
                <span>{isFollowing ? 'Following' : 'Follow Creator'}</span>
              </button>
              <button
                type="button"
                className="btn-hire-creator"
                onClick={() => setIsHireModalOpen(true)}
              >
                <Briefcase size={15} />
                <span>Hire for Project</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs and Portfolio Section */}
      <div className="creator-body-section">
        <div className="creator-profile-container">
          <div className="creator-tabs-bar">
            <button
              type="button"
              className={`creator-tab ${activeTab === 'assets' ? 'active' : ''}`}
              onClick={() => setActiveTab('assets')}
            >
              <Layers size={15} />
              <span>Published Assets ({assets.length})</span>
            </button>
            <button
              type="button"
              className={`creator-tab ${activeTab === 'reviews' ? 'active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              <Star size={15} />
              <span>Reviews ({creator.reviewsCount})</span>
            </button>
            <button
              type="button"
              className={`creator-tab ${activeTab === 'about' ? 'active' : ''}`}
              onClick={() => setActiveTab('about')}
            >
              <Award size={15} />
              <span>Creator Credentials</span>
            </button>
          </div>

          {/* Tab 1: Published Assets */}
          {activeTab === 'assets' && (
            <div className="creator-assets-grid">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="creator-asset-card"
                  onClick={() => handleAssetClick(asset)}
                >
                  <div className="asset-card-top">
                    <span className="asset-category-pill">{asset.category}</span>
                    {asset.isPro ? (
                      <span className="asset-pro-badge">PRO ONLY</span>
                    ) : (
                      <span className="asset-free-badge">COMMUNITY FREE</span>
                    )}
                  </div>
                  <h3 className="asset-card-title">{asset.title}</h3>
                  <div className="asset-format-meta">{asset.format}</div>
                  <div className="asset-card-footer">
                    <div className="asset-downloads">
                      <Download size={13} />
                      <span>{asset.downloads.toLocaleString()} downloads</span>
                    </div>
                    <span className="asset-action-link">
                      {asset.isPro ? 'Unlock Pro Asset →' : 'Use in Workspace →'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tab 2: Reviews */}
          {activeTab === 'reviews' && (
            <div className="creator-reviews-list">
              <div className="review-card">
                <div className="review-header">
                  <div className="reviewer-name">Alex Johnson, Head of Content</div>
                  <div className="review-stars">★★★★★</div>
                </div>
                <p className="review-text">
                  "Marcus's SEO clusters transformed our organic strategy. The topical maps are mathematically sound and generate immediate ranking velocity."
                </p>
                <div className="review-date">Verified Purchase • 2 weeks ago</div>
              </div>
              <div className="review-card">
                <div className="review-header">
                  <div className="reviewer-name">Elena Rostova, Founder</div>
                  <div className="review-stars">★★★★★</div>
                </div>
                <p className="review-text">
                  "Hired Marcus for a custom LinkedIn newsletter campaign. Delivered ahead of schedule with 10 stellar templates."
                </p>
                <div className="review-date">Custom Project Review • 1 month ago</div>
              </div>
            </div>
          )}

          {/* Tab 3: About */}
          {activeTab === 'about' && (
            <div className="creator-credentials-panel">
              <div className="cred-item">
                <h4>Verified Creator Rights</h4>
                <p>All assets published under verified cryptographic authorship on Zunme AI, protected by digital copyright and licensing compliance.</p>
              </div>
              <div className="cred-item">
                <h4>Accepted Custom Commission Categories</h4>
                <p>SEO Topical Mapping, Technical Prompt Engineering, Enterprise Editorial Architecture, Newsletter Sequence Drafting.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hire Creator Modal */}
      <HireCreatorModal
        isOpen={isHireModalOpen}
        onClose={() => setIsHireModalOpen(false)}
        creatorName={creator.name}
        creatorTier={creator.tier}
      />

      {/* Asset Paywall Modal */}
      {selectedPaywallAsset && (
        <AssetPaywallModal
          isOpen={!!selectedPaywallAsset}
          onClose={() => setSelectedPaywallAsset(null)}
          assetTitle={selectedPaywallAsset.title}
          creatorName={creator.name}
          category={selectedPaywallAsset.category}
        />
      )}
    </div>
  );
};
export default PublicCreatorProfilePage;
