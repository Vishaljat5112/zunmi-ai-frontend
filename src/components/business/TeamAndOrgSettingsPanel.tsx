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
    return <div className="glass-panel" style={{ color: '#64748B' }}>Loading organization...</div>;
  }

  if (errorMsg) {
    return (
      <div className="glass-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <span style={{ color: '#DC2626', fontWeight: 600 }}>{errorMsg}</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadData}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  if (mode === 'settings') {
    return (
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="panel-header" style={{ marginBottom: '4px' }}>
          <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={18} /> Organization Settings
          </div>
          <span className="badge badge-primary">
            <Shield size={12} /> Role: {myRole}
          </span>
        </div>
        <form onSubmit={handleSaveOrg} style={{ display: 'grid', gap: '14px', maxWidth: '540px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Organization Name</label>
            <input className="input-field" style={{ boxSizing: 'border-box' }} value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Organization Name" disabled={!isAdmin} required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Contact Email</label>
            <input className="input-field" style={{ boxSizing: 'border-box' }} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Contact Email" disabled={!isAdmin} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Contact Phone</label>
            <input className="input-field" style={{ boxSizing: 'border-box' }} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Contact Phone" disabled={!isAdmin} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Website</label>
            <input className="input-field" style={{ boxSizing: 'border-box' }} value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website" disabled={!isAdmin} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Timezone</label>
            <input className="input-field" style={{ boxSizing: 'border-box' }} value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Timezone (e.g. UTC)" disabled={!isAdmin} />
          </div>
          {isAdmin && (
            <div style={{ paddingTop: '4px' }}>
              <button type="submit" className="btn btn-primary" disabled={isSavingOrg}>
                {isSavingOrg ? 'Saving...' : 'Save Organization Settings'}
              </button>
            </div>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="panel-header">
        <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={18} /> Team &amp; Access ({members.length})
        </div>
        <span className="badge badge-primary">
          <Shield size={12} /> Your Role: {myRole}
        </span>
      </div>

      {isAdmin && (
        <form onSubmit={handleInvite} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="email"
            className="input-field"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Invite teammate by email..."
            required
            style={{ flex: '1 1 240px', minWidth: 'min(100%, 200px)', height: '40px', boxSizing: 'border-box' }}
          />
          <select
            className="input-field"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as 'ADMIN' | 'EDITOR' | 'VIEWER')}
            style={{ width: 'auto', minWidth: '125px', height: '40px', boxSizing: 'border-box' }}
          >
            <option value="ADMIN">ADMIN</option>
            <option value="EDITOR">EDITOR</option>
            <option value="VIEWER">VIEWER</option>
          </select>
          <button type="submit" className="btn btn-primary" disabled={isInviting} style={{ height: '40px', whiteSpace: 'nowrap' }}>
            <UserPlus size={15} /> {isInviting ? 'Inviting...' : 'Invite Member'}
          </button>
        </form>
      )}

      {members.length === 0 ? (
        <div style={{ color: '#64748B', fontSize: '13px' }}>No team members found.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {members.map((m) => (
            <div
              key={m.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                background: '#FFFFFF',
                border: '1px solid #E2E6F2',
                borderRadius: '10px',
                gap: '12px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#1E293B', overflowWrap: 'anywhere' }}>{m.email}</div>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  Status: {m.status} • Role: {m.role}
                </div>
              </div>
              {isAdmin && m.role !== 'OWNER' && (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    className="input-field"
                    value={m.role}
                    disabled={mutatingId === m.id}
                    onChange={(e) => handleRoleChange(m.id, e.target.value)}
                    style={{ width: 'auto', minWidth: '120px', padding: '6px 10px', fontSize: '12.5px', boxSizing: 'border-box' }}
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
