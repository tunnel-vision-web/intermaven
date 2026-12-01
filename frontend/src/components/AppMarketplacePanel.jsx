import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api, useAuth, useToast } from '../App';
import { PERSONAS } from '../data/personasCatalog';
import {
  Search,
  Sparkles,
  CheckCircle2,
  Plus,
  ExternalLink,
  Store,
  X,
  Info,
  RefreshCw,
} from 'lucide-react';

const BUSINESS_PERSONAS = PERSONAS.filter((p) => p.portal === 'business');

export default function AppMarketplacePanel({ onLaunchApp, onSelectionChange }) {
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

  const [apps, setApps] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPersona, setSelectedPersona] = useState('all');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [suggestedOnly, setSuggestedOnly] = useState(false);
  const [activePersonaLabel, setActivePersonaLabel] = useState('Your Path');
  const [suggestedCount, setSuggestedCount] = useState(0);
  const [selectingSuggested, setSelectingSuggested] = useState(false);

  // Maven AI Stack Recommender
  const [aiGoal, setAiGoal] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  // App Detail Modal
  const [detailApp, setDetailApp] = useState(null);
  const [togglingId, setTogglingId] = useState('');

  const fetchApps = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/marketplace/apps', {
        params: {
          q: searchQuery.trim() || undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          persona: selectedPersona !== 'all' ? selectedPersona : undefined,
          selected_only: selectedOnly || undefined,
          suggested_only: suggestedOnly || undefined,
        },
      });
      setApps(res.data?.apps || []);
      if (res.data?.categories?.length) {
        setCategories(res.data.categories);
      }
      if (res.data?.active_persona_label) {
        setActivePersonaLabel(res.data.active_persona_label);
      }
      if (Array.isArray(res.data?.suggested_ids)) {
        setSuggestedCount(res.data.suggested_ids.length);
      }
      if (typeof onSelectionChange === 'function' && res.data?.installed_ids) {
        onSelectionChange(res.data.installed_ids);
      }
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to load App Marketplace', 'error');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, selectedPersona, selectedOnly, suggestedOnly, addToast, onSelectionChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchApps();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchApps]);

  const handleToggleSelect = async (app, forceState = null) => {
    setTogglingId(app.id);
    try {
      const res = await api.post(`/api/marketplace/apps/${app.id}/select`, {
        selected: forceState === null ? !app.installed : forceState,
      });
      const nowInstalled = Boolean(res.data?.installed);
      setApps((prev) =>
        prev.map((a) => (a.id === app.id ? { ...a, installed: nowInstalled } : a))
      );
      if (aiResult?.recommendations) {
        setAiResult((prev) => ({
          ...prev,
          recommendations: prev.recommendations.map((r) =>
            r.id === app.id ? { ...r, installed: nowInstalled } : r
          ),
        }));
      }
      if (detailApp?.id === app.id) {
        setDetailApp((prev) => (prev ? { ...prev, installed: nowInstalled } : null));
      }
      if (typeof onSelectionChange === 'function' && res.data?.installed_ids) {
        onSelectionChange(res.data.installed_ids);
      }
      addToast(
        nowInstalled ? `${app.name} added to your workspace.` : `${app.name} removed from your workspace.`,
        nowInstalled ? 'success' : 'info'
      );
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not update app selection', 'error');
    } finally {
      setTogglingId('');
    }
  };

  const handleSelectAllSuggested = async () => {
    setSelectingSuggested(true);
    try {
      const res = await api.post('/api/marketplace/apps/select-suggested', null, {
        params: selectedPersona !== 'all' ? { persona: selectedPersona } : {},
      });
      const added = new Set(res.data?.added_suggested_ids || []);
      setApps((prev) => prev.map((a) => (added.has(a.id) ? { ...a, installed: true } : a)));
      if (typeof onSelectionChange === 'function' && res.data?.installed_ids) {
        onSelectionChange(res.data.installed_ids);
      }
      addToast(`Selected all suggested apps for ${res.data?.active_persona_label || activePersonaLabel}.`, 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not select suggested apps', 'error');
    } finally {
      setSelectingSuggested(false);
    }
  };

  const handleAiRecommend = async (e) => {
    e.preventDefault();
    if (!aiGoal.trim()) {
      addToast('Describe your goal first so Maven AI can recommend apps.', 'error');
      return;
    }
    setAiLoading(true);
    try {
      const res = await api.post('/api/marketplace/ai-recommend', {
        goal: aiGoal.trim(),
        persona: selectedPersona !== 'all' ? selectedPersona : (user?.persona || 'founder'),
      });
      setAiResult(res.data);
      addToast('Maven AI stack recommendation ready!', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'AI recommendation failed', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="smart-crm-studio-root">
      {/* Header */}
      <div className="reachout-step-card">
        <div className="reachout-step-header">
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Store size={16} color="#22d3ee" />
              Intermaven App Marketplace
            </h3>
            <p className="reachout-muted">
              Search, select, and launch modular Business, Agency, CRM, Commerce, and AI tools tailored to your workspace.
            </p>
          </div>
          <button type="button" className="reachout-btn-ghost" onClick={fetchApps}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {/* Maven AI Stack Recommender */}
        <form onSubmit={handleAiRecommend} className="reachout-intel-bar">
          <div className="reachout-intel-header">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <Sparkles size={14} color="#a78bfa" />
              Maven AI App Stack Recommender
            </strong>
            <span className="reachout-muted-sm">
              Tell Maven what you want to achieve and get an AI-curated app stack
            </span>
          </div>
          <div className="marketplace-ai-row">
            <input
              type="text"
              placeholder="e.g. Launch a new agency, send client contracts, and run email reachout..."
              value={aiGoal}
              onChange={(e) => setAiGoal(e.target.value)}
            />
            <button type="submit" className="reachout-btn-purple" disabled={aiLoading}>
              <Sparkles size={13} /> {aiLoading ? 'Analyzing...' : 'Ask Maven AI'}
            </button>
          </div>

          {aiResult && (
            <div className="marketplace-ai-results">
              <div className="marketplace-ai-summary">
                <span>{aiResult.stack_summary}</span>
                <button type="button" className="reachout-btn-ghost" onClick={() => setAiResult(null)}>
                  <X size={12} /> Clear
                </button>
              </div>
              <div className="marketplace-ai-grid">
                {(aiResult.recommendations || []).map((rec) => (
                  <div key={rec.id} className="marketplace-ai-card">
                    <div className="marketplace-card-top">
                      <strong>{rec.name}</strong>
                      <span className="reachout-tag-email">{rec.category}</span>
                    </div>
                    <div className="reachout-muted-sm">{rec.reason}</div>
                    <div className="marketplace-first-step">Next: {rec.first_step}</div>
                    <div className="reachout-row-btns" style={{ marginTop: 6 }}>
                      <button
                        type="button"
                        className={rec.installed ? 'reachout-btn-emerald' : 'reachout-btn-secondary'}
                        onClick={() => handleToggleSelect(rec)}
                        disabled={togglingId === rec.id}
                      >
                        {rec.installed ? <><CheckCircle2 size={12} /> Selected</> : <><Plus size={12} /> Select</>}
                      </button>
                      {typeof onLaunchApp === 'function' && (
                        <button
                          type="button"
                          className="reachout-btn-primary"
                          onClick={() => onLaunchApp(rec.panel_id)}
                        >
                          <ExternalLink size={12} /> Open
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Search & Filter Controls */}
        <div className="marketplace-filters-bar">
          <div className="reachout-search-row" style={{ flex: 1, minWidth: 200 }}>
            <Search size={14} color="#94a3b8" />
            <input
              type="text"
              placeholder="Search apps by name, feature, or workflow..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            value={selectedPersona}
            onChange={(e) => setSelectedPersona(e.target.value)}
            style={{ width: 'auto', minWidth: 160 }}
          >
            <option value="all">All Personas</option>
            {BUSINESS_PERSONAS.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
          <button
            type="button"
            className={suggestedOnly ? 'reachout-btn-purple' : 'reachout-btn-ghost'}
            onClick={() => setSuggestedOnly((v) => !v)}
            title="Show apps suggested for your individual persona path post-AI assessment"
          >
            <Sparkles size={13} /> Suggested for {activePersonaLabel} ({suggestedCount})
          </button>
          {suggestedCount > 0 && (
            <button
              type="button"
              className="reachout-btn-secondary"
              onClick={handleSelectAllSuggested}
              disabled={selectingSuggested}
            >
              <CheckCircle2 size={13} /> {selectingSuggested ? 'Adding...' : 'Select All Suggested'}
            </button>
          )}
          <button
            type="button"
            className={selectedOnly ? 'reachout-btn-primary' : 'reachout-btn-ghost'}
            onClick={() => setSelectedOnly((v) => !v)}
          >
            <CheckCircle2 size={13} /> {selectedOnly ? 'Showing Selected' : 'All Apps'}
          </button>
        </div>

        {/* Category Pills */}
        <div className="crm-tabs-bar" style={{ borderBottom: 'none', paddingBottom: 0 }}>
          <button
            type="button"
            className={`crm-studio-tab ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`crm-studio-tab ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* App Cards Grid */}
      {loading ? (
        <div className="reachout-step-card">
          <div className="reachout-empty-cell">Loading App Marketplace...</div>
        </div>
      ) : apps.length === 0 ? (
        <div className="reachout-step-card">
          <div className="reachout-empty-cell">No apps matched your search or filters.</div>
        </div>
      ) : (
        <div className="marketplace-grid">
          {apps.map((app) => (
            <div key={app.id} className="marketplace-app-card" style={{ borderTop: `2px solid ${app.accent || '#22d3ee'}` }}>
              <div className="marketplace-card-top">
                <div>
                  <strong className="marketplace-app-title">{app.name}</strong>
                  <div className="reachout-muted-sm">{app.category}</div>
                </div>
                <span className="reachout-tag-email">
                  {app.credits_per_use > 0 ? `${app.credits_per_use} cr` : app.badge}
                </span>
              </div>

              {app.suggested_for_persona && (
                <div className="marketplace-suggested-badge">
                  <Sparkles size={11} /> Suggested for {app.suggested_persona_label || activePersonaLabel}
                </div>
              )}

              <p className="reachout-muted" style={{ flex: 1 }}>{app.tagline}</p>

              <ul className="marketplace-features">
                {(app.features || []).slice(0, 3).map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>

              <div className="marketplace-card-actions">
                <button
                  type="button"
                  className={app.installed ? 'reachout-btn-emerald' : 'reachout-btn-secondary'}
                  onClick={() => handleToggleSelect(app)}
                  disabled={togglingId === app.id}
                >
                  {app.installed ? <><CheckCircle2 size={12} /> Selected</> : <><Plus size={12} /> Select App</>}
                </button>
                <div className="reachout-row-btns">
                  <button
                    type="button"
                    className="reachout-btn-ghost"
                    onClick={() => setDetailApp(app)}
                    title="App Details"
                  >
                    <Info size={12} />
                  </button>
                  {typeof onLaunchApp === 'function' && (
                    <button
                      type="button"
                      className="reachout-btn-primary"
                      onClick={() => onLaunchApp(app.panel_id)}
                    >
                      Open <ExternalLink size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* App Detail Modal */}
      {detailApp && (
        <div className="marketplace-modal-backdrop" onClick={() => setDetailApp(null)}>
          <div className="marketplace-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="reachout-step-header">
              <div>
                <h3>{detailApp.name}</h3>
                <span className="reachout-tag-email">{detailApp.category}</span>
              </div>
              <button type="button" className="reachout-btn-ghost" onClick={() => setDetailApp(null)}>
                <X size={14} />
              </button>
            </div>
            <p className="reachout-muted">{detailApp.description}</p>
            <div>
              <strong style={{ fontSize: 12 }}>Key Capabilities</strong>
              <ul className="marketplace-features" style={{ marginTop: 6 }}>
                {(detailApp.features || []).map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
            <div className="reachout-step-footer">
              <button
                type="button"
                className={detailApp.installed ? 'reachout-btn-emerald' : 'reachout-btn-secondary'}
                onClick={() => handleToggleSelect(detailApp)}
                disabled={togglingId === detailApp.id}
              >
                {detailApp.installed ? <><CheckCircle2 size={13} /> Selected in Workspace</> : <><Plus size={13} /> Select App</>}
              </button>
              {typeof onLaunchApp === 'function' && (
                <button
                  type="button"
                  className="reachout-btn-primary"
                  onClick={() => {
                    const pid = detailApp.panel_id;
                    setDetailApp(null);
                    onLaunchApp(pid);
                  }}
                >
                  Launch {detailApp.name} <ExternalLink size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
