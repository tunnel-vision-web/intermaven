import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api, useAuth, useToast } from '../App';
import EmailReachoutManager from './EmailReachoutManager';
import {
  Sparkles,
  BarChart2,
  Users,
  Send,
  Music,
  TrendingUp,
  Plus,
  Download,
  Search,
  ExternalLink,
  X,
  RefreshCw,
} from 'lucide-react';

export default function SmartCrmStudioPanel() {
  const auth = useAuth() || {};
  const toast = useToast() || {};
  const user = auth.user;
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const addToast = useCallback((msg, type = 'info') => {
    if (typeof toastRef.current?.addToast === 'function') {
      toastRef.current.addToast(msg, type);
    }
  }, []);

  const [activeTab, setActiveTab] = useState('reachout');
  const [liveCampaigns, setLiveCampaigns] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [contactSearch, setContactSearch] = useState('');
  const [showAddLead, setShowAddLead] = useState(false);
  const [leadForm, setLeadForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    preferred_comm_method: 'email',
    source: 'smart_crm',
    message: '',
  });

  // Broadcasts tab state
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    subject: '',
    body: '',
  });
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Playlists tab state
  const [playlists, setPlaylists] = useState([
    { id: 'pl_1', name: 'VIP Early Access Listeners', curators: 18, tracks: 24, status: 'Active' },
    { id: 'pl_2', name: 'Sync Supervisor Shortlist', curators: 9, tracks: 16, status: 'Active' },
  ]);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // Pipeline tab state (bound to live /api/crm/reachout/activity + contacts.length)
  const [pipelineActivity, setPipelineActivity] = useState({ summary: {}, activities: [] });

  const loadStudioData = useCallback(async () => {
    try {
      const [contRes, campRes, actRes] = await Promise.all([
        api.get('/api/crm/contacts', { params: user?.username ? { creator_username: user.username } : {} }).catch(() => ({ data: { contacts: [] } })),
        api.get('/api/crm/campaigns').catch(() => ({ data: { campaigns: [] } })),
        api.get('/api/crm/reachout/activity', { params: { limit: 30 } }).catch(() => ({ data: { summary: {}, activities: [] } })),
      ]);
      setContacts(contRes.data?.contacts || []);
      setLiveCampaigns(campRes.data?.campaigns || []);
      setPipelineActivity(actRes.data || { summary: {}, activities: [] });
    } catch {
      // ignore
    }
  }, [user?.username]);

  useEffect(() => {
    loadStudioData();
  }, [loadStudioData]);

  const handleAddLead = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/crm/contacts', {
        ...leadForm,
        creator_username: user?.username || 'admin',
      });
      setLeadForm({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        preferred_comm_method: 'email',
        source: 'smart_crm',
        message: '',
      });
      setShowAddLead(false);
      await loadStudioData();
      addToast('Lead saved to Smart CRM.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to save lead', 'error');
    }
  };

  const handleExportCsv = () => {
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Source', 'Status'];
    const rows = contacts.map((c) => [
      c.first_name || '',
      c.last_name || '',
      c.email || '',
      c.phone || '',
      c.source || '',
      c.status || 'new',
    ]);
    const csv = [headers, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smart_crm_leads.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastForm.subject.trim() || !broadcastForm.body.trim()) return;
    setSendingBroadcast(true);
    try {
      await api.post('/api/crm/campaigns', {
        title: broadcastForm.title.trim() || broadcastForm.subject.trim(),
        name: broadcastForm.title.trim() || broadcastForm.subject.trim(),
        subject: broadcastForm.subject.trim(),
        body: broadcastForm.body.trim(),
        channels: ['email'],
        promotion_type: 'product_service',
        dispatch_now: true,
      });
      setBroadcastForm({ title: '', subject: '', body: '' });
      await loadStudioData();
      addToast('Broadcast dispatched and logged.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Broadcast dispatch failed', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const filteredContacts = contacts.filter((c) => {
    if (!contactSearch.trim()) return true;
    const q = contactSearch.toLowerCase();
    return (
      (c.first_name || '').toLowerCase().includes(q) ||
      (c.last_name || '').toLowerCase().includes(q) ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  const tabs = [
    { id: 'reachout', label: 'Reachout Wizard', icon: Sparkles },
    { id: 'tracking', label: 'Campaign Tracking', icon: BarChart2, badge: liveCampaigns.length },
    { id: 'contacts', label: 'Audience & Fan Leads', icon: Users, badge: contacts.length },
    { id: 'broadcasts', label: 'Omnichannel Broadcasts', icon: Send },
    { id: 'playlists', label: 'Fan Playlists & Curations', icon: Music },
    { id: 'pipeline', label: 'Pipeline & Conversion Funnel', icon: TrendingUp },
  ];

  const summary = pipelineActivity.summary || {};

  return (
    <div className="smart-crm-studio-root">
      <div className="crm-tabs-bar">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`crm-studio-tab ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              <Icon size={14} />
              <span>{t.label}</span>
              {typeof t.badge === 'number' && (
                <span className="crm-tab-badge">{t.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'reachout' && (
        <EmailReachoutManager initialStep={1} onCampaignsLoaded={setLiveCampaigns} />
      )}

      {activeTab === 'tracking' && (
        <EmailReachoutManager initialStep={5} onCampaignsLoaded={setLiveCampaigns} />
      )}

      {activeTab === 'contacts' && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Audience & Fan Leads</h3>
              <p className="reachout-muted">Centralized Smart CRM leads captured across EPKs, landing pages, and manual intake.</p>
            </div>
            <div className="reachout-header-actions">
              <button type="button" className="reachout-btn-secondary" onClick={handleExportCsv}>
                <Download size={14} /> Export CSV
              </button>
              <button type="button" className="reachout-btn-primary" onClick={() => setShowAddLead(true)}>
                <Plus size={14} /> Add Lead
              </button>
            </div>
          </div>

          <div className="reachout-search-row">
            <Search size={14} />
            <input
              type="text"
              placeholder="Search leads by name or email..."
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
            />
            <button type="button" className="reachout-btn-ghost" onClick={loadStudioData}>
              <RefreshCw size={13} />
            </button>
          </div>

          {showAddLead && (
            <form onSubmit={handleAddLead} className="reachout-inline-box">
              <div className="reachout-step-header">
                <h4>Add New Fan / Industry Lead</h4>
                <button type="button" className="reachout-btn-ghost" onClick={() => setShowAddLead(false)}>
                  <X size={14} />
                </button>
              </div>
              <div className="crm-form-row-2">
                <input
                  type="text"
                  placeholder="First Name"
                  value={leadForm.first_name}
                  onChange={(e) => setLeadForm({ ...leadForm, first_name: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Last Name"
                  value={leadForm.last_name}
                  onChange={(e) => setLeadForm({ ...leadForm, last_name: e.target.value })}
                />
              </div>
              <div className="crm-form-row-2" style={{ marginTop: 8 }}>
                <input
                  type="email"
                  placeholder="Email Address"
                  value={leadForm.email}
                  onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Phone (optional)"
                  value={leadForm.phone}
                  onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                />
              </div>
              <textarea
                rows={2}
                style={{ marginTop: 8 }}
                placeholder="Notes or message..."
                value={leadForm.message}
                onChange={(e) => setLeadForm({ ...leadForm, message: e.target.value })}
              />
              <div className="reachout-inline-actions">
                <button type="submit" className="reachout-btn-primary">Save Lead</button>
              </div>
            </form>
          )}

          <div className="dashboard-table-responsive">
            <table className="reachout-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {filteredContacts.map((c, idx) => (
                  <tr key={c.id || idx}>
                    <td><strong>{c.name || `${c.first_name || ''} ${c.last_name || ''}`.trim() || 'Lead'}</strong></td>
                    <td>{c.email || '—'}</td>
                    <td><span className="reachout-tag-email">{c.source || 'smart_crm'}</span></td>
                    <td>{c.status || 'new'}</td>
                    <td className="reachout-muted-sm">{c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
                {filteredContacts.length === 0 && (
                  <tr><td colSpan={5} className="reachout-empty-cell">No leads found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'broadcasts' && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Omnichannel Broadcasts</h3>
              <p className="reachout-muted">Send a quick email broadcast or jump into the full 5-step Campaign Tracker.</p>
            </div>
            <button type="button" className="reachout-btn-secondary" onClick={() => setActiveTab('tracking')}>
              <ExternalLink size={14} /> Open Full Campaign Tracker
            </button>
          </div>

          <div className="crm-broadcast-grid">
            <form onSubmit={handleSendBroadcast} className="reachout-inline-box">
              <h4>Quick Broadcast Composer</h4>
              <div className="reachout-field">
                <label>Broadcast Title</label>
                <input
                  type="text"
                  placeholder="e.g. New Release Drop"
                  value={broadcastForm.title}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                />
              </div>
              <div className="reachout-field" style={{ marginTop: 8 }}>
                <label>Email Subject</label>
                <input
                  type="text"
                  placeholder="Subject line..."
                  value={broadcastForm.subject}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, subject: e.target.value })}
                  required
                />
              </div>
              <div className="reachout-field" style={{ marginTop: 8 }}>
                <label>Message Body</label>
                <textarea
                  rows={5}
                  placeholder="Write your announcement..."
                  value={broadcastForm.body}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, body: e.target.value })}
                  required
                />
              </div>
              <div className="reachout-inline-actions">
                <button type="submit" className="reachout-btn-primary" disabled={sendingBroadcast}>
                  <Send size={14} /> {sendingBroadcast ? 'Sending...' : 'Dispatch Broadcast'}
                </button>
              </div>
            </form>

            <div className="reachout-inline-box">
              <h4>Live Dispatch Log</h4>
              <div className="dashboard-table-responsive">
                <table className="reachout-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Sent</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveCampaigns.slice(0, 8).map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.title || c.name}</strong>
                          <div className="reachout-muted-sm">{c.subject}</div>
                        </td>
                        <td>{c.stats?.sent ?? c.recipient_count ?? 0}</td>
                        <td><span className="reachout-tag-email">{c.status}</span></td>
                      </tr>
                    ))}
                    {liveCampaigns.length === 0 && (
                      <tr><td colSpan={3} className="reachout-empty-cell">No broadcasts dispatched yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'playlists' && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Fan Playlists & Curations</h3>
              <p className="reachout-muted">Segment tastemakers and super-fans into curated listening pools.</p>
            </div>
          </div>
          <div className="crm-form-row-2" style={{ marginBottom: 14 }}>
            <input
              type="text"
              placeholder="New curation pool name..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
            />
            <button
              type="button"
              className="reachout-btn-primary"
              onClick={() => {
                if (!newPlaylistName.trim()) return;
                setPlaylists((prev) => [
                  { id: `pl_${Date.now()}`, name: newPlaylistName.trim(), curators: 1, tracks: 0, status: 'Active' },
                  ...prev,
                ]);
                setNewPlaylistName('');
                addToast('Curation pool added.', 'success');
              }}
            >
              <Plus size={14} /> Create Curation Pool
            </button>
          </div>
          <div className="dashboard-table-responsive">
            <table className="reachout-table">
              <thead>
                <tr>
                  <th>Playlist / Curation</th>
                  <th>Curators</th>
                  <th>Tracks</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {playlists.map((pl) => (
                  <tr key={pl.id}>
                    <td><strong>{pl.name}</strong></td>
                    <td>{pl.curators}</td>
                    <td>{pl.tracks}</td>
                    <td><span className="reachout-tag-email">{pl.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pipeline' && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Pipeline & Conversion Funnel</h3>
              <p className="reachout-muted">Live 4-stage funnel bound directly to CRM leads and reachout attribution telemetry.</p>
            </div>
            <button type="button" className="reachout-btn-ghost" onClick={loadStudioData}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          <div className="crm-pipeline-grid">
            <div className="reachout-kpi-card">
              <span>{contacts.length}</span>
              <small>1. Captured Leads</small>
            </div>
            <div className="reachout-kpi-card">
              <span>{summary.clicks ?? 0}</span>
              <small>2. Reachout Clicks</small>
            </div>
            <div className="reachout-kpi-card">
              <span>{(summary.rsvps ?? 0) + (summary.onboardings ?? 0)}</span>
              <small>3. RSVPs & Onboardings</small>
            </div>
            <div className="reachout-kpi-card">
              <span>{summary.purchases ?? 0} (${summary.total_spend_usd ?? 0})</span>
              <small>4. Attributed Spend</small>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
