import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import LandingLayout from './LandingLayout';
import PageHeader from './PageHeader';
import SEO from '../SEO';
import FlatIcon from '../FlatIcon';
import { PERSONAS } from '../../data/personasCatalog';

export default function PerfectForPage({ onOpenAuth, onOpenSignIn }) {
  const [sideFilter, setSideFilter] = useState('business');
  const [previewModal, setPreviewModal] = useState(null);

  const businessPersonas = PERSONAS.filter((p) => p.side === 'business');
  const creativePersonas = PERSONAS.filter((p) => p.side === 'creative');
  const orderedAll = [...businessPersonas, ...creativePersonas];

  const filtered =
    sideFilter === 'business'
      ? businessPersonas
      : sideFilter === 'creative'
        ? creativePersonas
        : orderedAll;

  return (
    <LandingLayout onOpenAuth={onOpenAuth} onOpenSignIn={onOpenSignIn}>
      <SEO
        title="Perfect For — Intermaven Business & Enterprise Personas"
        description="Explore tailored workspaces, AI tools, Smart CRM, POS, and guided onboarding for Founders & SMEs, Retailers & Merchants, Agencies, Corporate Brands, and Investors."
        canonical="https://intermaven.io/for"
      />
      <PageHeader
        pageKey="about"
        portal="business"
        breadcrumb="Intermaven › Perfect For"
        title="Built for Founders, Merchants, Agencies & Enterprise"
        subtitle="Intermaven equips modern businesses with AI branding, Smart CRM & Reachout, POS, invoicing, and investor-ready tools — with zero subscriptions."
      />

      <section style={{ padding: '40px 0 72px' }}>
        <div className="cn" style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <p style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto', fontSize: '15.5px', color: 'var(--mu)', lineHeight: 1.7 }}>
            Select your Intermaven seat below to preview the exact AI tools, Smart CRM workflows, and guided onboarding built for your business — with unified Single Sign-On and shared credits across <strong style={{ color: 'var(--tx)' }}>Intermaven</strong>, <strong style={{ color: 'var(--tx)' }}>TuneMavens</strong>, <strong style={{ color: 'var(--tx)' }}>TuneStream</strong>, and <strong style={{ color: 'var(--tx)' }}>SyncMavens</strong>.
          </p>

          {/* Styled Segmented Filter Tabs */}
          <div className="pf-tabs-wrap">
            <div className="pf-tabs" role="tablist" aria-label="Persona categories">
              {[
                { id: 'business', label: `Intermaven Business (${businessPersonas.length})` },
                { id: 'all', label: `All Ecosystem Seats (${orderedAll.length})` },
                { id: 'creative', label: `TuneMavens Creative (${creativePersonas.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={sideFilter === tab.id}
                  className={`pf-tab${sideFilter === tab.id ? ' on' : ''}`}
                  onClick={() => setSideFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* TuneMavens-style Persona Grid */}
          <div className="pf-grid-page">
            {filtered.map((p) => {
              const uniqueApps = Array.from(new Set(p.recommendedApps || []));
              return (
                <div
                  key={p.key}
                  className="pf-card-page"
                  style={{ '--pf-accent': p.accent }}
                >
                  <span
                    className="pf-card-side-badge"
                    style={{ color: p.accent, borderColor: `${p.accent}44`, background: `${p.accent}18` }}
                  >
                    {p.side === 'creative' ? 'Creative · TuneMavens' : 'Business · Intermaven'}
                  </span>

                  <div className="pf-card-icon-wrap" style={{ background: `${p.accent}1a`, borderColor: `${p.accent}44` }}>
                    <FlatIcon name={p.icon} size={28} color={p.accent} />
                  </div>

                  <h3 className="pf-card-title">{p.label}</h3>
                  <p className="pf-card-sub" style={{ color: p.accent }}>{p.subtitle}</p>
                  <p className="pf-card-desc">{p.tagline}</p>

                  {/* Interactive Workflow & Stack Preview Box */}
                  <div
                    className="pf-card-preview-box"
                    onClick={() => setPreviewModal(p)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPreviewModal(p); }}
                  >
                    <div className="pf-card-preview-apps">
                      {uniqueApps.slice(0, 5).map((appId, idx) => (
                        <span key={`${appId}-${idx}`} className="pf-card-app-chip" title={appId}>
                          <FlatIcon name={appId} size={18} />
                        </span>
                      ))}
                    </div>
                    <div className="pf-card-preview-steps">
                      {(p.onboardingSteps || []).slice(0, 2).map((step, i) => (
                        <div key={i} className="pf-card-preview-step">
                          <CheckCircle2 size={13} color={p.accent} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{step.title}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pf-card-preview-footer">
                      Click to preview {p.shortLabel} workflow &amp; stack
                    </div>
                  </div>

                  <Link
                    to={`/for/${p.key}`}
                    className="pf-card-btn"
                    style={{ borderColor: p.accent, color: p.accent }}
                  >
                    Explore {p.shortLabel} →
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Persona Workflow Preview Modal */}
      {previewModal && (
        <div className="pf-preview-backdrop" onClick={() => setPreviewModal(null)}>
          <div className="pf-preview-modal" onClick={(e) => e.stopPropagation()} style={{ '--pf-accent': previewModal.accent }}>
            <button
              type="button"
              className="pf-preview-close"
              onClick={() => setPreviewModal(null)}
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div className="pf-card-icon-wrap" style={{ width: '44px', height: '44px', marginBottom: 0, background: `${previewModal.accent}1a`, borderColor: `${previewModal.accent}44` }}>
                <FlatIcon name={previewModal.icon} size={22} color={previewModal.accent} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '20px', color: 'var(--tx)' }}>{previewModal.label} Workspace</h3>
                <div style={{ fontSize: '13px', color: previewModal.accent, fontWeight: 600 }}>{previewModal.subtitle}</div>
              </div>
            </div>
            <p style={{ color: 'var(--mu)', fontSize: '14px', lineHeight: 1.65, marginBottom: '20px' }}>
              {previewModal.tagline}
            </p>

            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--mu)', marginBottom: '10px' }}>
                Guided Onboarding Steps
              </div>
              <div style={{ display: 'grid', gap: '10px' }}>
                {(previewModal.onboardingSteps || []).map((step, i) => (
                  <div key={i} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '3px', padding: '12px 14px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--tx)', marginBottom: '2px' }}>
                      {i + 1}. {step.title}
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--mu)' }}>{step.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
              <Link
                to={`/for/${previewModal.key}`}
                className="pf-card-btn"
                style={{ borderColor: previewModal.accent, color: previewModal.accent, width: 'auto', padding: '10px 20px' }}
                onClick={() => setPreviewModal(null)}
              >
                Open Full {previewModal.shortLabel} Page →
              </Link>
            </div>
          </div>
        </div>
      )}
    </LandingLayout>
  );
}
