import React, { useState, useEffect } from 'react';
import { Download, Search, RefreshCw, ExternalLink, Briefcase, Users } from 'lucide-react';
import { api } from '../App';

const STATUS_OPTIONS = ['new', 'reviewing', 'shortlisted', 'interview', 'offered', 'rejected'];

export default function AdminCareersPanel({ addToast }) {
  const [applications, setApplications] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingId, setSavingId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [appsRes, posRes] = await Promise.all([
        api.get('/api/admin/careers/applications', {
          params: {
            status: statusFilter !== 'all' ? statusFilter : undefined,
            search: search.trim() || undefined
          }
        }),
        api.get('/api/admin/careers/positions')
      ]);
      setApplications(appsRes.data?.applications || []);
      setPositions(posRes.data?.positions || []);
    } catch (err) {
      addToast?.('Failed to load careers data', err.response?.data?.detail || '', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleUpdateApplication = async (appId, updates) => {
    setSavingId(appId);
    try {
      const res = await api.patch(`/api/admin/careers/applications/${appId}`, updates);
      const updated = res.data?.application;
      if (updated) {
        setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
        if (selectedApp?.id === appId) setSelectedApp(updated);
      }
      addToast?.('Application updated', '', 'success');
    } catch (err) {
      addToast?.('Update failed', err.response?.data?.detail || '', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleDownloadResume = async (app) => {
    try {
      const res = await api.get(`/api/admin/careers/applications/${app.id}/resume`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', app.resume_filename || `${app.id}_resume.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      addToast?.('Resume download failed', err.response?.data?.detail || '', 'error');
    }
  };

  const handleTogglePosition = async (pos) => {
    try {
      const res = await api.patch(`/api/admin/careers/positions/${pos.id}`, {
        is_active: !pos.is_active
      });
      if (res.data?.position) {
        setPositions((prev) => prev.map((p) => (p.id === pos.id ? res.data.position : p)));
      }
      addToast?.('Position updated', `${pos.title} is now ${!pos.is_active ? 'open' : 'closed'}.`, 'success');
    } catch (err) {
      addToast?.('Failed to update position', '', 'error');
    }
  };

  const newCount = applications.filter((a) => a.status === 'new').length;
  const activePipelineCount = applications.filter((a) => ['shortlisted', 'interview', 'offered'].includes(a.status)).length;
  const openPositionsCount = positions.filter((p) => p.is_active).length;

  return (
    <div style={{ display: 'grid', gap: '24px' }}>
      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
        {[
          { label: 'Total Applications', value: applications.length, icon: Users, color: '#22d3ee' },
          { label: 'New / Unreviewed', value: newCount, icon: Briefcase, color: '#f59e0b' },
          { label: 'Shortlisted & Interview', value: activePipelineCount, icon: Users, color: '#10b981' },
          { label: 'Open Positions', value: openPositionsCount, icon: Briefcase, color: '#c084fc' }
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>{kpi.label}</span>
                <Icon size={15} color={kpi.color} />
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#f8fafc' }}>{kpi.value}</div>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
          <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 260px' }}>
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadData()}
              placeholder="Search applicant name, email, role, or APP ID..."
              style={{ width: '100%', padding: '9px 12px 9px 34px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 12px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '13px' }}
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={loadData}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#e2e8f0', fontSize: '13px', cursor: 'pointer' }}
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Applications Table */}
      <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#94a3b8' }}>Loading applications...</div>
        ) : applications.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>No applications found.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#08090d', color: '#94a3b8', textAlign: 'left', borderBottom: '1px solid #1e293b' }}>
                  <th style={{ padding: '12px 14px' }}>Applicant</th>
                  <th style={{ padding: '12px 14px' }}>Position</th>
                  <th style={{ padding: '12px 14px' }}>Experience</th>
                  <th style={{ padding: '12px 14px' }}>Status</th>
                  <th style={{ padding: '12px 14px' }}>Resume</th>
                  <th style={{ padding: '12px 14px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id} style={{ borderBottom: '1px solid #1e293b', color: '#e2e8f0' }}>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600 }}>{app.full_name}</div>
                      <div style={{ fontSize: '12px', color: '#94a3b8' }}>{app.email}</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div>{app.position_title}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{app.id}</div>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#94a3b8' }}>{app.years_experience || '—'}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <select
                        value={app.status || 'new'}
                        disabled={savingId === app.id}
                        onChange={(e) => handleUpdateApplication(app.id, { status: e.target.value })}
                        style={{ padding: '5px 8px', background: '#08090d', border: '1px solid #334155', borderRadius: '6px', color: '#10b981', fontSize: '12px', fontWeight: 600 }}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button
                        type="button"
                        onClick={() => handleDownloadResume(app)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.35)', color: '#22d3ee', padding: '5px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                      >
                        <Download size={13} /> {app.resume_filename || 'Resume'}
                      </button>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button
                        type="button"
                        onClick={() => { setSelectedApp(app); setNotesDraft(app.admin_notes || ''); }}
                        style={{ background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', padding: '5px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Application Inspector */}
      {selectedApp && (
        <div style={{ background: '#0f172a', border: '1px solid #10b981', borderRadius: '10px', padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '17px', color: '#f8fafc' }}>{selectedApp.full_name} — {selectedApp.position_title}</h3>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                {selectedApp.email} {selectedApp.phone ? `· ${selectedApp.phone}` : ''} {selectedApp.location ? `· ${selectedApp.location}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedApp(null)}
              style={{ background: 'transparent', border: '1px solid #334155', color: '#94a3b8', padding: '4px 10px', borderRadius: '6px', cursor: 'pointer' }}
            >
              Close
            </button>
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '12px', fontSize: '12px' }}>
            {selectedApp.linkedin_url && (
              <a href={selectedApp.linkedin_url} target="_blank" rel="noreferrer" style={{ color: '#22d3ee', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                LinkedIn <ExternalLink size={12} />
              </a>
            )}
            {selectedApp.portfolio_url && (
              <a href={selectedApp.portfolio_url} target="_blank" rel="noreferrer" style={{ color: '#22d3ee', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                Portfolio <ExternalLink size={12} />
              </a>
            )}
            {selectedApp.education && (
              <span style={{ color: '#cbd5e1' }}>Education: {selectedApp.education}</span>
            )}
          </div>
          {Array.isArray(selectedApp.skills) && selectedApp.skills.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
              {selectedApp.skills.map((sk, idx) => (
                <span key={idx} style={{ fontSize: '11px', color: '#22d3ee', background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.25)', padding: '2px 8px', borderRadius: '3px' }}>
                  {sk}
                </span>
              ))}
            </div>
          )}
          {Array.isArray(selectedApp.employment_history) && selectedApp.employment_history.length > 0 && (
            <div style={{ background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', padding: '12px', marginBottom: '12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#10b981', marginBottom: '8px' }}>Parsed Employment History</div>
              <div style={{ display: 'grid', gap: '8px' }}>
                {selectedApp.employment_history.map((h, i) => (
                  <div key={i} style={{ fontSize: '12px', color: '#cbd5e1', borderBottom: '1px solid #1e293b', paddingBottom: '6px' }}>
                    <strong style={{ color: '#f8fafc' }}>{h.role}</strong> {h.company ? `at ${h.company}` : ''} {h.duration ? `(${h.duration})` : ''}
                    {h.summary ? <div style={{ color: '#94a3b8', marginTop: '2px' }}>{h.summary}</div> : null}
                  </div>
                ))}
              </div>
            </div>
          )}
          {selectedApp.cover_letter && (
            <div style={{ background: '#08090d', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', fontSize: '13px', color: '#cbd5e1', marginBottom: '14px', whiteSpace: 'pre-line' }}>
              {selectedApp.cover_letter}
            </div>
          )}
          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Reviewer Notes</label>
              <textarea
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '6px', color: '#f8fafc', fontSize: '13px', boxSizing: 'border-box' }}
              />
            </div>
            <button
              type="button"
              onClick={() => handleUpdateApplication(selectedApp.id, { admin_notes: notesDraft })}
              style={{ background: '#10b981', color: '#060813', border: 'none', padding: '9px 16px', borderRadius: '6px', fontWeight: 700, cursor: 'pointer' }}
            >
              Save Notes
            </button>
          </div>
        </div>
      )}

      {/* Open Positions Toggle List */}
      <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', padding: '18px' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '15px', color: '#f8fafc' }}>Managed Career Positions ({positions.length})</h3>
        <div style={{ display: 'grid', gap: '8px' }}>
          {positions.map((pos) => (
            <div key={pos.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '8px' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>{pos.title}</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>{pos.dept} · {pos.location} · {pos.type}</div>
              </div>
              <button
                type="button"
                onClick={() => handleTogglePosition(pos)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '999px',
                  border: 'none',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: pos.is_active ? 'rgba(16,185,129,0.18)' : 'rgba(100,116,139,0.2)',
                  color: pos.is_active ? '#10b981' : '#94a3b8'
                }}
              >
                {pos.is_active ? 'Open' : 'Closed'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
