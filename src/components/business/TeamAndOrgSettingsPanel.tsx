import React, { useCallback, useEffect, useState } from 'react';
import { Users, Shield, Settings, Trash2, UserPlus, RefreshCw } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useApp } from '../../context/AppContext';

interface OrgMember {
  id: string;
  email: string;
  role: string;
  status: string;
  created_at?: string;
}

export const TeamAndOrgSettingsPanel: React.FC<{ mode: 'team' | 'settings' }> = ({ mode }) => {
  const { showToast } = useApp();
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myRole, setMyRole] = useState<string>('VIEWER');
  const [members, setMembers] = useState<OrgMember[]>([]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'ADMIN' | 'EDITOR' | 'VIEWER'>('EDITOR');
  const [isInviting, setIsInviting] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const [orgName, setOrgName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [isSavingOrg, setIsSavingOrg] = useState(false);

  const isAdmin = myRole === 'OWNER' || myRole === 'ADMIN';

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const orgRes = await apiClient.getMyOrganization();
      const org = (orgRes.organization || {}) as Record<string, unknown>;
      setMyRole(orgRes.role || 'VIEWER');
      setOrgName(String(org.name || ''));
      setContactEmail(String(org.contact_email || ''));
      setContactPhone(String(org.contact_phone || ''));
      setWebsite(String(org.website || ''));
      setTimezone(String(org.timezone || 'UTC'));

      if (mode === 'team') {
        const memRes = await apiClient.getOrganizationMembers();
        setMembers(
          (memRes.members || []).map((m) => ({
            id: String(m.id),
            email: String(m.email || ''),
            role: String(m.role || 'VIEWER'),
            status: String(m.status || 'ACTIVE'),
            created_at: m.created_at ? String(m.created_at) : undefined
          }))
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load organization data.');
    } finally {
      setIsLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || isInviting) return;
    setIsInviting(true);
    try {
      const res = await apiClient.inviteOrganizationMember({ email: inviteEmail.trim(), role: inviteRole });
      if (res?.member) {
        setInviteEmail('');
        showToast('Team member invited.', 'success');
        await loadData();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to invite member.', 'error');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: string) => {
    if (mutatingId === memberId) return;
    setMutatingId(memberId);
    try {
      await apiClient.updateOrganizationMember(memberId, { role });
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
      showToast('Member role updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update role.', 'error');
    } finally {
      setMutatingId(null);
    }
  };

  const handleRemove = async (memberId: string) => {
    if (mutatingId === memberId) return;
    setMutatingId(memberId);
    try {
      await apiClient.removeOrganizationMember(memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      showToast('Member removed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove member.', 'error');
    } finally {
      setMutatingId(null);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || isSavingOrg) return;
    setIsSavingOrg(true);
    try {
      await apiClient.updateMyOrganization({
        name: orgName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        website: website.trim(),
        timezone: timezone.trim() || 'UTC'
      });
      showToast('Organization settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save organization settings.', 'error');
    } finally {
      setIsSavingOrg(false);
    }
  };

  if (isLoading) {
    return <div className="glass-panel" style={{ padding: '24px', color: '#64748B' }}>Loading organization...</div>;
  }

  if (errorMsg) {
    return (
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ color: '#DC2626', fontWeight: 600 }}>{errorMsg}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadData}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  if (mode === 'settings') {
    return (
      <div className="glass-panel" style={{ padding: '20px' }}>
        <div className="panel-header" style={{ marginBottom: '16px' }}>
          <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={18} /> Organization Settings
          </div>
          <span className="badge badge-info">Role: {myRole}</span>
        </div>
        <form onSubmit={handleSaveOrg} style={{ display: 'grid', gap: '12px', maxWidth: '520px' }}>
          <input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Organization Name" disabled={!isAdmin} required />
          <input className="input" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Contact Email" disabled={!isAdmin} />
          <input className="input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Contact Phone" disabled={!isAdmin} />
          <input className="input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website" disabled={!isAdmin} />
          <input className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Timezone (e.g. UTC)" disabled={!isAdmin} />
          {isAdmin && (
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSavingOrg}>
              {isSavingOrg ? 'Saving...' : 'Save Organization Settings'}
            </button>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="panel-header">
        <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={18} /> Team &amp; Access ({members.length})
        </div>
        <span className="badge badge-info">
          <Shield size={12} /> Your Role: {myRole}
        </span>
      </div>

      {isAdmin && (
        <form onSubmit={handleInvite} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="email"
            className="input"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Invite teammate by email..."
            required
            style={{ flex: 1, minWidth: '200px' }}
          />
          <select className="input" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'ADMIN' | 'EDITOR' | 'VIEWER')}>
            <option value="ADMIN">ADMIN</option>
            <option value="EDITOR">EDITOR</option>
            <option value="VIEWER">VIEWER</option>
          </select>
          <button type="submit" className="btn btn-primary btn-sm" disabled={isInviting}>
            <UserPlus size={14} /> {isInviting ? 'Inviting...' : 'Invite Member'}
          </button>
        </form>
      )}

      {members.length === 0 ? (
        <div style={{ color: '#64748B', fontSize: '13px' }}>No team members found.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {members.map((m) => (
            <div
              key={m.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 12px',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                gap: '8px',
                flexWrap: 'wrap'
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{m.email}</div>
                <div style={{ fontSize: '11.5px', color: '#64748B' }}>
                  Status: {m.status} • Role: {m.role}
                </div>
              </div>
              {isAdmin && m.role !== 'OWNER' && (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select
                    className="input"
                    value={m.role}
                    disabled={mutatingId === m.id}
                    onChange={(e) => handleRoleChange(m.id, e.target.value)}
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="EDITOR">EDITOR</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={mutatingId === m.id}
                    onClick={() => handleRemove(m.id)}
                    style={{ color: '#DC2626' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
