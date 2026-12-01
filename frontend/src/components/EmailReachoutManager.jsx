import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api, useAuth, useToast } from '../App';
import { PERSONAS } from '../data/personasCatalog';
import {
  Users,
  Sparkles,
  Edit3,
  Send,
  BarChart2,
  Eye,
  RefreshCw,
  Save,
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Code,
  Columns,
  Image as ImageIcon,
  Link as LinkIcon,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Search,
  Award,
  ExternalLink,
  Mail,
} from 'lucide-react';

const STEPS = [
  { id: 1, key: 'audience', label: 'Audience', icon: Users },
  { id: 2, key: 'theme', label: 'Theme', icon: Sparkles },
  { id: 3, key: 'compose', label: 'Compose', icon: Edit3 },
  { id: 4, key: 'launch', label: 'Launch', icon: Send },
  { id: 5, key: 'tracking', label: 'Tracking', icon: BarChart2 },
];

// Intermaven-specific Business & Agency Personas (no music-only personas)
const INTERMAVEN_PERSONAS = PERSONAS.filter((p) => p.portal === 'business').map((p) => ({
  persona: p.key,
  label: `${p.label} — ${p.subtitle}`,
  shortLabel: p.shortLabel,
  cta_label: `Activate ${p.shortLabel} Workspace`,
  cta_url: `/for/${p.key}`,
  tagline: p.tagline,
  default_subject: `{{name}}, scale your ${p.shortLabel} workflow with Intermaven AI`,
  default_body: `<p>Hi {{name}},</p><p>${p.tagline}</p><p>Start with your personalized Business Discovery Wizard, Brand Kit AI, and Smart CRM in one unified workspace.</p>`,
}));

// Key Intermaven Product & Service Categories with intelligent pre-crafted messages
const PRODUCT_SERVICE_CATEGORIES = [
  {
    id: 'ai_brand_growth',
    label: 'AI Brand & Growth Suite',
    items: [
      {
        id: 'brandkit',
        name: 'Brand Kit AI',
        cta_label: 'Generate Your Brand Kit',
        cta_url: '/brandkit',
        subject: '{{name}}, build your complete brand identity in 10 minutes',
        body: '<p>Hi {{name}},</p><p>Launch a cohesive brand identity with <strong>Brand Kit AI</strong> — generate your logo direction, color palette, typography, and brand voice in minutes.</p>',
      },
      {
        id: 'social',
        name: 'Social AI Studio',
        cta_label: 'Automate Social Campaigns',
        cta_url: '/social',
        subject: '{{name}}, automate your multi-channel social calendar with AI',
        body: '<p>Hi {{name}},</p><p>Keep every client and brand channel active with <strong>Social AI Studio</strong> — draft high-converting captions, hooks, and campaign schedules from one place.</p>',
      },
      {
        id: 'pressrelease',
        name: 'Press Release AI',
        cta_label: 'Draft a Press Release',
        cta_url: '/pressrelease',
        subject: '{{name}}, publish media-ready announcements in minutes',
        body: '<p>Hi {{name}},</p><p>Turn product launches and company milestones into journalist-ready press releases with <strong>Press Release AI</strong>.</p>',
      },
    ],
  },
  {
    id: 'crm_client_ops',
    label: 'CRM, Outreach & Client Ops',
    items: [
      {
        id: 'crm',
        name: 'Smart CRM & Reachout',
        cta_label: 'Open Smart CRM',
        cta_url: '/crm',
        subject: '{{name}}, convert more leads with tracked Smart CRM reachout',
        body: '<p>Hi {{name}},</p><p>Segment email-only target groups, launch personalized reachout campaigns, and track every click, onboarding, and conversion in <strong>Smart CRM</strong>.</p>',
      },
      {
        id: 'contracts',
        name: 'Contract Builder',
        cta_label: 'Create Smart Contracts',
        cta_url: '/contracts',
        subject: '{{name}}, streamline client agreements with Contract Builder',
        body: '<p>Hi {{name}},</p><p>Generate clear, customizable service agreements, NDAs, and client scopes in seconds with <strong>Intermaven Contract Builder</strong>.</p>',
      },
      {
        id: 'invoices',
        name: 'Invoicing & Billing',
        cta_label: 'Send Branded Invoices',
        cta_url: '/invoices',
        subject: '{{name}}, get paid faster with automated invoicing',
        body: '<p>Hi {{name}},</p><p>Send professional branded invoices, track payment status, and keep client billing organized inside <strong>Intermaven Invoices</strong>.</p>',
      },
    ],
  },
  {
    id: 'commerce_funding',
    label: 'Commerce, POS & Capital',
    items: [
      {
        id: 'pos',
        name: 'Intermaven POS & Inventory',
        cta_label: 'Explore Intermaven POS',
        cta_url: '/pos',
        subject: '{{name}}, unify in-person & online sales with Intermaven POS',
        body: '<p>Hi {{name}},</p><p>Accept mobile money and card payments, manage inventory in real time, and sync customer receipts directly into Smart CRM with <strong>Intermaven POS</strong>.</p>',
      },
      {
        id: 'grants',
        name: 'Grant & Capital Finder',
        cta_label: 'Discover Funding Matches',
        cta_url: '/grants',
        subject: '{{name}}, unlock curated grants & growth capital for your business',
        body: '<p>Hi {{name}},</p><p>Browse vetted SME grants, accelerator programs, and capital opportunities matched to your sector with <strong>Grant Finder</strong>.</p>',
      },
    ],
  },
  {
    id: 'web_infrastructure',
    label: 'Web Hosting & Planning',
    items: [
      {
        id: 'hosting',
        name: 'Hosting & Domain Manager',
        cta_label: 'Manage Hosting & Domains',
        cta_url: '/hosting',
        subject: '{{name}}, deploy fast, secure web hosting on Intermaven',
        body: '<p>Hi {{name}},</p><p>Manage domains, SSL certificates, and high-uptime web hosting from one clean dashboard with <strong>Hosting Manager</strong>.</p>',
      },
      {
        id: 'calendar',
        name: 'Content & Campaign Calendar',
        cta_label: 'Open Content Calendar',
        cta_url: '/calendar',
        subject: '{{name}}, plan your quarterly launches in one visual calendar',
        body: '<p>Hi {{name}},</p><p>Coordinate email reachout, social posts, and team milestones with the <strong>Intermaven Content Calendar</strong>.</p>',
      },
    ],
  },
];

const DEFAULT_PLAYBOOKS = INTERMAVEN_PERSONAS;

function ReachoutStepIndicator({ currentStep, onStepClick, onSaveSession, onPreview, onRefresh, savingSession, previewing }) {
  return (
    <div className="reachout-stepper-bar">
      <div className="reachout-stepper-tiles">
        {STEPS.map((st, idx) => {
          const Icon = st.icon;
          const active = currentStep === st.id;
          const done = currentStep > st.id;
          return (
            <React.Fragment key={st.id}>
              <button
                type="button"
                onClick={() => onStepClick(st.id)}
                className={`reachout-step-tile ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              >
                <span className="reachout-step-num">{done ? <CheckCircle2 size={13} /> : <Icon size={13} />}</span>
                <span className="reachout-step-label">{st.id}. {st.label}</span>
              </button>
              {idx < STEPS.length - 1 && <div className={`reachout-step-connector ${done ? 'done' : ''}`} />}
            </React.Fragment>
          );
        })}
      </div>
      <div className="reachout-stepper-actions">
        <button type="button" className="reachout-btn-ghost" onClick={onSaveSession} disabled={savingSession}>
          <Save size={13} /> {savingSession ? 'Saved' : 'Save Session'}
        </button>
        <button type="button" className="reachout-btn-ghost" onClick={onPreview} disabled={previewing}>
          <Eye size={13} /> {previewing ? 'Rendering...' : 'Preview'}
        </button>
        <button type="button" className="reachout-btn-ghost" onClick={onRefresh}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>
    </div>
  );
}

export default function EmailReachoutManager({ initialStep = 1, onCampaignsLoaded }) {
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

  const isAdmin = Boolean(
    user?.role === 'admin' || user?.is_admin === true || (user?.roles || []).includes('admin')
  );
  const scope = user?.ref_code || user?.email || user?.id || 'default';
  const draftKey = `tm_reachout_wizard_draft_${scope}`;

  const [wizardStep, setWizardStep] = useState(initialStep);
  const [savedDraftBanner, setSavedDraftBanner] = useState(null);
  const [savingSession, setSavingSession] = useState(false);

  // Step 1: Audience & Target Groups
  const [affiliateRefCode, setAffiliateRefCode] = useState(user?.ref_code || (isAdmin ? 'TM-ADMIN' : ''));
  const [affiliatesList, setAffiliatesList] = useState([]);
  const [targetGroups, setTargetGroups] = useState([]);
  const [campGroupId, setCampGroupId] = useState('');
  const [showNewGroupForm, setShowNewGroupForm] = useState(false);
  const [newGroupForm, setNewGroupForm] = useState({ name: '', description: '', initialName: '', initialEmail: '' });
  const [showImportForm, setShowImportForm] = useState(false);
  const [importForm, setImportForm] = useState({ name: '', format_hint: 'auto', mode: 'new', content: '' });
  const [inlineEntry, setInlineEntry] = useState({ name: '', email: '' });
  const [managingGroupId, setManagingGroupId] = useState('');

  // Step 2: Goal & Theme
  const [campPromoType, setCampPromoType] = useState('persona_intro');
  const [campPersona, setCampPersona] = useState('founder');
  const [playbooks] = useState(INTERMAVEN_PERSONAS);
  const [includeEpkCta, setIncludeEpkCta] = useState(true);
  const [includeCatalogCta, setIncludeCatalogCta] = useState(true);
  const [eventsList, setEventsList] = useState([]);
  const [campEventId, setCampEventId] = useState('');
  const [campProductCategory, setCampProductCategory] = useState(PRODUCT_SERVICE_CATEGORIES[0].id);
  const [campProductId, setCampProductId] = useState(PRODUCT_SERVICE_CATEGORIES[0].items[0].id);
  const [campProductName, setCampProductName] = useState(PRODUCT_SERVICE_CATEGORIES[0].items[0].name);
  const [campCtaLabel, setCampCtaLabel] = useState(INTERMAVEN_PERSONAS[0].cta_label);
  const [campCtaUrl, setCampCtaUrl] = useState(INTERMAVEN_PERSONAS[0].cta_url);

  // Step 3: Compose
  const [campTitle, setCampTitle] = useState('');
  const [campSubject, setCampSubject] = useState(DEFAULT_PLAYBOOKS[0].default_subject);
  const [campBody, setCampBody] = useState(DEFAULT_PLAYBOOKS[0].default_body);
  const [editorMode, setEditorMode] = useState('visual'); // 'visual' | 'html' | 'split'
  const [bodyRevision, setBodyRevision] = useState(0);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [recommending, setRecommending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const visualEditorRef = useRef(null);

  // Step 4: Preview & Launch
  const [previewData, setPreviewData] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  // Step 5: Tracking & Intelligence
  const [campaigns, setCampaigns] = useState([]);
  const [trackingSearch, setTrackingSearch] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [trackingDetail, setTrackingDetail] = useState(null);
  const [loadingTracking, setLoadingTracking] = useState(false);
  const [retryingId, setRetryingId] = useState('');
  const [intelligence, setIntelligence] = useState(null);
  const [activityFeed, setActivityFeed] = useState({ summary: {}, activities: [] });

  useEffect(() => {
    setWizardStep(initialStep);
  }, [initialStep]);

  // Check for saved draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.campSubject || parsed.campBody || parsed.campGroupId)) {
          setSavedDraftBanner(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [draftKey]);

  // Critical React Hydration Rule: visualEditorRef only mounts when wizardStep === 3
  useEffect(() => {
    if (wizardStep === 3 && (editorMode === 'visual' || editorMode === 'split') && visualEditorRef.current) {
      if (visualEditorRef.current.innerHTML !== campBody) {
        visualEditorRef.current.innerHTML = campBody || '';
      }
    }
  }, [bodyRevision, editorMode, wizardStep]); // eslint-disable-line react-hooks/exhaustive-deps

  const getLiveEditorBody = useCallback(() => {
    if (wizardStep === 3 && (editorMode === 'visual' || editorMode === 'split') && visualEditorRef.current) {
      return visualEditorRef.current.innerHTML;
    }
    return campBody;
  }, [wizardStep, editorMode, campBody]);

  const buildDraftSnapshot = useCallback((stepOverride) => {
    const liveBody = getLiveEditorBody();
    return {
      wizardStep: stepOverride ?? wizardStep,
      affiliateRefCode,
      campGroupId,
      campPromoType,
      campPersona,
      includeEpkCta,
      includeCatalogCta,
      campEventId,
      campProductName,
      campCtaLabel,
      campCtaUrl,
      campTitle,
      campSubject,
      campBody: liveBody,
      editorMode,
      savedAt: new Date().toISOString(),
    };
  }, [
    wizardStep, affiliateRefCode, campGroupId, campPromoType, campPersona,
    includeEpkCta, includeCatalogCta, campEventId, campProductName,
    campCtaLabel, campCtaUrl, campTitle, campSubject, editorMode, getLiveEditorBody,
  ]);

  const saveSessionToStorage = useCallback((stepOverride, showFeedback = false) => {
    try {
      const snap = buildDraftSnapshot(stepOverride);
      localStorage.setItem(draftKey, JSON.stringify(snap));
      if (showFeedback) {
        setSavingSession(true);
        addToast('Reachout session saved.', 'success');
        setTimeout(() => setSavingSession(false), 1200);
      }
    } catch {
      // ignore
    }
  }, [buildDraftSnapshot, draftKey, addToast]);

  const goToStep = useCallback((nextStep) => {
    const liveBody = getLiveEditorBody();
    if (liveBody !== campBody) {
      setCampBody(liveBody);
    }
    setWizardStep(nextStep);
    saveSessionToStorage(nextStep, false);
  }, [getLiveEditorBody, campBody, saveSessionToStorage]);

  const handleResumeDraft = () => {
    if (!savedDraftBanner) return;
    const d = savedDraftBanner;
    if (d.affiliateRefCode !== undefined) setAffiliateRefCode(d.affiliateRefCode);
    if (d.campGroupId !== undefined) setCampGroupId(d.campGroupId);
    if (d.campPromoType) setCampPromoType(d.campPromoType);
    if (d.campPersona) setCampPersona(d.campPersona);
    if (typeof d.includeEpkCta === 'boolean') setIncludeEpkCta(d.includeEpkCta);
    if (typeof d.includeCatalogCta === 'boolean') setIncludeCatalogCta(d.includeCatalogCta);
    if (d.campEventId !== undefined) setCampEventId(d.campEventId);
    if (d.campProductName !== undefined) setCampProductName(d.campProductName);
    if (d.campCtaLabel !== undefined) setCampCtaLabel(d.campCtaLabel);
    if (d.campCtaUrl !== undefined) setCampCtaUrl(d.campCtaUrl);
    if (d.campTitle !== undefined) setCampTitle(d.campTitle);
    if (d.campSubject !== undefined) setCampSubject(d.campSubject);
    if (d.campBody !== undefined) {
      setCampBody(d.campBody);
      setBodyRevision((r) => r + 1);
    }
    if (d.editorMode) setEditorMode(d.editorMode);
    setWizardStep(d.wizardStep || 1);
    setSavedDraftBanner(null);
    addToast('Resumed saved Reachout session.', 'success');
  };

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setSavedDraftBanner(null);
  };

  const loadAllData = useCallback(async () => {
    try {
      const [tgRes, campRes, evRes, imgRes, intelRes, actRes] = await Promise.all([
        api.get('/api/crm/target-groups').catch(() => ({ data: { target_groups: [] } })),
        api.get('/api/crm/campaigns').catch(() => ({ data: { campaigns: [] } })),
        api.get('/api/events').catch(() => ({ data: { events: [] } })),
        api.get('/api/crm/uploaded-images').catch(() => ({ data: { images: [] } })),
        api.get('/api/crm/intelligence', { params: { persona: campPersona } }).catch(() => ({ data: null })),
        api.get('/api/crm/reachout/activity', { params: { limit: 40 } }).catch(() => ({ data: { summary: {}, activities: [] } })),
      ]);
      const groups = tgRes.data?.target_groups || tgRes.data?.groups || [];
      setTargetGroups(groups);
      if (!campGroupId && groups.length > 0) {
        setCampGroupId(groups[0].id);
      }
      const camps = campRes.data?.campaigns || [];
      setCampaigns(camps);
      if (typeof onCampaignsLoaded === 'function') onCampaignsLoaded(camps);
      const evs = evRes.data?.events || evRes.data || [];
      if (Array.isArray(evs)) {
        setEventsList(evs);
        if (!campEventId && evs.length > 0) setCampEventId(evs[0].id);
      }
      setUploadedImages(imgRes.data?.images || []);
      setIntelligence(intelRes.data || null);
      setActivityFeed(actRes.data || { summary: {}, activities: [] });

      if (isAdmin) {
        api.get('/api/affiliates/admin/list').then((r) => {
          setAffiliatesList(r.data?.affiliates || []);
        }).catch(() => {});
      }
    } catch {
      // ignore
    }
  }, [campPersona, campGroupId, campEventId, isAdmin, onCampaignsLoaded]);

  useEffect(() => {
    loadAllData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedGroup = targetGroups.find((g) => g.id === campGroupId) || null;
  const selectedEvent = eventsList.find((e) => e.id === campEventId) || null;
  const selectedPlaybook = playbooks.find((p) => p.persona === campPersona) || playbooks[0];

  const handleRenderPreview = useCallback(async () => {
    const liveBody = getLiveEditorBody();
    setPreviewing(true);
    try {
      const res = await api.post('/api/crm/campaigns/preview', {
        target_group_id: campGroupId || null,
        affiliate_ref_code: affiliateRefCode || null,
        promotion_type: campPromoType,
        target_persona: campPersona,
        include_epk_cta: includeEpkCta,
        include_catalog_cta: includeCatalogCta,
        event_id: campPromoType === 'event' ? campEventId : null,
        event_doc: campPromoType === 'event' ? selectedEvent : null,
        product_name: campProductName || null,
        cta_label: campCtaLabel,
        cta_url: campCtaUrl,
        subject: campSubject || 'TuneMavens Reachout',
        body: liveBody || '<p>Hello {{name}},</p>',
      });
      setPreviewData(res.data);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to render email preview', 'error');
    } finally {
      setPreviewing(false);
    }
  }, [
    getLiveEditorBody, campGroupId, affiliateRefCode, campPromoType, campPersona,
    includeEpkCta, includeCatalogCta, campEventId, selectedEvent, campProductName,
    campCtaLabel, campCtaUrl, campSubject, addToast,
  ]);

  useEffect(() => {
    if (wizardStep === 4) {
      handleRenderPreview();
    }
  }, [wizardStep]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCampaignTracking = useCallback(async (cid) => {
    if (!cid) return;
    setSelectedCampaignId(cid);
    setLoadingTracking(true);
    try {
      const res = await api.get(`/api/crm/campaigns/${cid}/tracking`);
      setTrackingDetail(res.data);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not load campaign tracking', 'error');
    } finally {
      setLoadingTracking(false);
    }
  }, [addToast]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupForm.name.trim()) return;
    const entries = newGroupForm.initialEmail.trim()
      ? [{ name: newGroupForm.initialName.trim() || newGroupForm.initialEmail.split('@')[0], email: newGroupForm.initialEmail.trim() }]
      : [];
    try {
      const res = await api.post('/api/crm/target-groups', {
        name: newGroupForm.name.trim(),
        description: newGroupForm.description.trim(),
        affiliate_ref_code: affiliateRefCode || undefined,
        entries,
      });
      const created = res.data;
      setNewGroupForm({ name: '', description: '', initialName: '', initialEmail: '' });
      setShowNewGroupForm(false);
      await loadAllData();
      if (created?.id) setCampGroupId(created.id);
      addToast('Email-only Target Group created.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to create Target Group', 'error');
    }
  };

  const handleImportGroup = async (e) => {
    e.preventDefault();
    if (!importForm.content.trim()) return;
    try {
      const res = await api.post('/api/crm/target-groups/import', {
        name: importForm.name.trim() || 'Imported Email Audience',
        content: importForm.content,
        format_hint: importForm.format_hint,
        mode: importForm.mode,
        target_group_id: importForm.mode === 'append' ? campGroupId : undefined,
        affiliate_ref_code: affiliateRefCode || undefined,
      });
      const grp = res.data?.group || res.data;
      setShowImportForm(false);
      setImportForm({ name: '', format_hint: 'auto', mode: 'new', content: '' });
      await loadAllData();
      if (grp?.id) setCampGroupId(grp.id);
      addToast(`Imported ${res.data?.imported_count ?? grp?.member_count ?? 0} email contacts (phone columns stripped).`, 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Import failed', 'error');
    }
  };

  const handleAddInlineEntry = async (groupId) => {
    if (!inlineEntry.email.trim()) return;
    try {
      await api.post(`/api/crm/target-groups/${groupId}/entries`, {
        name: inlineEntry.name.trim() || inlineEntry.email.split('@')[0],
        email: inlineEntry.email.trim(),
      });
      setInlineEntry({ name: '', email: '' });
      await loadAllData();
      addToast('Contact added to Target Group.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not add contact', 'error');
    }
  };

  const handleRemoveEntry = async (groupId, entryId) => {
    try {
      await api.delete(`/api/crm/target-groups/${groupId}/entries/${entryId}`);
      await loadAllData();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not remove contact', 'error');
    }
  };

  const handleDeleteGroup = async (groupId) => {
    try {
      await api.delete(`/api/crm/target-groups/${groupId}`);
      if (campGroupId === groupId) setCampGroupId('');
      await loadAllData();
      addToast('Target Group deleted.', 'info');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not delete Target Group', 'error');
    }
  };

  const handleSmartOptimize = async () => {
    setRecommending(true);
    try {
      const res = await api.post('/api/crm/smart-recommend', {
        promotion_type: campPromoType,
        persona: campPersona,
        event_id: campPromoType === 'event' ? campEventId : null,
        product_name: campProductName || null,
      });
      const rec = res.data?.recommendation || res.data;
      if (rec) {
        if (rec.subject) setCampSubject(rec.subject);
        if (rec.body) {
          setCampBody(rec.body);
          setBodyRevision((r) => r + 1);
        }
        if (rec.cta_label) setCampCtaLabel(rec.cta_label);
        if (rec.cta_url) setCampCtaUrl(rec.cta_url);
        addToast('Smart CRM learned weights applied!', 'success');
      }
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not optimize copy', 'error');
    } finally {
      setRecommending(false);
    }
  };

  const execEditorCmd = (cmd, value = null) => {
    if (visualEditorRef.current) {
      visualEditorRef.current.focus();
      document.execCommand(cmd, false, value);
      setCampBody(visualEditorRef.current.innerHTML);
    }
  };

  const insertHtmlSnippet = (snippet) => {
    if (editorMode === 'visual' || editorMode === 'split') {
      execEditorCmd('insertHTML', snippet);
    } else {
      setCampBody((prev) => `${prev}\n${snippet}`);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/api/crm/upload-image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await loadAllData();
      if (res.data?.url) {
        insertHtmlSnippet(`<p><img src="${res.data.url}" alt="${file.name}" style="max-width:100%;border-radius:3px;" /></p>`);
      }
      addToast('Image uploaded and inserted.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Image upload failed', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDispatchCampaign = async () => {
    const liveBody = getLiveEditorBody();
    setCampBody(liveBody);
    const title = campTitle.trim() || `${campPromoType.toUpperCase()} — ${selectedGroup?.name || campPersona}`;
    if (!campSubject.trim() || !liveBody.trim()) {
      addToast('Subject and email body are required.', 'error');
      return;
    }
    setDispatching(true);
    try {
      const res = await api.post('/api/crm/campaigns', {
        title,
        name: title,
        subject: campSubject.trim(),
        body: liveBody,
        target_group_id: campGroupId || null,
        affiliate_ref_code: affiliateRefCode || null,
        promotion_type: campPromoType,
        target_persona: campPersona,
        include_epk_cta: includeEpkCta,
        include_catalog_cta: includeCatalogCta,
        event_id: campPromoType === 'event' ? campEventId : null,
        event_doc: campPromoType === 'event' ? selectedEvent : null,
        product_name: campProductName || null,
        cta_label: campCtaLabel,
        cta_url: campCtaUrl,
        channels: ['email'],
        dispatch_now: true,
      });
      const d = res.data;
      if (d.not_configured_count > 0 && d.sent_count === 0) {
        addToast('Email provider not configured (RESEND_API_KEY missing). Saved for 1-click Retry in Tracking.', 'error');
      } else if (d.failed_count > 0 && d.sent_count === 0) {
        addToast('Email dispatch failed. Check provider settings and use Retry in Tracking.', 'error');
      } else {
        addToast(`Dispatched to ${d.sent_count ?? d.recipient_count} recipient(s)!`, 'success');
      }
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      setSavedDraftBanner(null);
      await loadAllData();
      if (d.campaign_id) {
        await loadCampaignTracking(d.campaign_id);
      }
      setWizardStep(5);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Dispatch failed', 'error');
    } finally {
      setDispatching(false);
    }
  };

  const handleRetryCampaign = async (cid) => {
    setRetryingId(cid);
    try {
      const res = await api.post(`/api/crm/campaigns/${cid}/dispatch`, {});
      const d = res.data;
      if (d.not_configured_count > 0 && d.sent_count === 0) {
        addToast('Still not_configured: RESEND_API_KEY is missing on backend.', 'error');
      } else if (d.failed_count > 0 && d.sent_count === 0) {
        addToast('Retry failed. Check backend logs.', 'error');
      } else {
        addToast(`Retried campaign: ${d.sent_count ?? d.recipient_count} sent.`, 'success');
      }
      await loadAllData();
      if (selectedCampaignId === cid) {
        await loadCampaignTracking(cid);
      }
    } catch (err) {
      addToast(err.response?.data?.detail || 'Retry failed', 'error');
    } finally {
      setRetryingId('');
    }
  };

  const handleDeleteCampaign = async (cid) => {
    try {
      await api.delete(`/api/crm/campaigns/${cid}`);
      if (selectedCampaignId === cid) {
        setSelectedCampaignId('');
        setTrackingDetail(null);
      }
      await loadAllData();
      addToast('Campaign deleted.', 'info');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Delete failed', 'error');
    }
  };

  const handleSegmentWarmLeads = async () => {
    const warm = intelligence?.warm_unconverted_leads || [];
    if (!warm.length) return;
    try {
      const res = await api.post('/api/crm/target-groups', {
        name: `Warm Unconverted (${new Date().toLocaleDateString()})`,
        description: 'Auto-segmented clickers who have not yet onboarded or purchased',
        affiliate_ref_code: affiliateRefCode || undefined,
        entries: warm.map((w) => ({ name: w.name || w.email, email: w.email })),
      });
      await loadAllData();
      if (res.data?.id) setCampGroupId(res.data.id);
      addToast(`Segmented ${warm.length} warm unconverted lead(s) into a new Target Group.`, 'success');
      goToStep(1);
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not segment warm leads', 'error');
    }
  };

  const filteredCampaigns = campaigns.filter((c) => {
    if (!trackingSearch.trim()) return true;
    const q = trackingSearch.toLowerCase();
    return (
      (c.title || c.name || '').toLowerCase().includes(q) ||
      (c.subject || '').toLowerCase().includes(q) ||
      (c.affiliate_ref_code || '').toLowerCase().includes(q)
    );
  });

  const statusBadgeStyle = (st) => {
    const val = (st || '').toLowerCase();
    if (val === 'not_configured' || val === 'failed') {
      return { background: 'rgba(239,68,68,0.16)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.4)' };
    }
    if (val === 'dispatched' || val === 'sent' || val === 'delivered' || val === 'simulated') {
      return { background: 'rgba(16,185,129,0.16)', color: '#10b981', border: '1px solid rgba(16,185,129,0.4)' };
    }
    return { background: 'rgba(245,158,11,0.16)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.4)' };
  };

  return (
    <div className="reachout-wizard-root">
      {savedDraftBanner && (
        <div className="reachout-draft-banner">
          <div>
            <strong>Saved Session Found</strong> — Step {savedDraftBanner.wizardStep || 1}:{' '}
            {savedDraftBanner.campSubject || 'Untitled Draft'}{' '}
            <span className="reachout-muted">
              ({new Date(savedDraftBanner.savedAt).toLocaleString()})
            </span>
          </div>
          <div className="reachout-draft-actions">
            <button type="button" className="reachout-btn-primary" onClick={handleResumeDraft}>
              <RotateCcw size={13} /> Resume Session
            </button>
            <button type="button" className="reachout-btn-ghost" onClick={handleDiscardDraft}>
              Discard
            </button>
          </div>
        </div>
      )}

      <ReachoutStepIndicator
        currentStep={wizardStep}
        onStepClick={goToStep}
        onSaveSession={() => saveSessionToStorage(wizardStep, true)}
        onPreview={() => {
          handleRenderPreview();
          goToStep(4);
        }}
        onRefresh={loadAllData}
        savingSession={savingSession}
        previewing={previewing}
      />

      {/* STEP 1: AUDIENCE */}
      {wizardStep === 1 && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Step 1 — Email-Only Target Audience</h3>
              <p className="reachout-muted">
                Target Groups strictly enforce email-only contacts (Name + Email). Phone/SMS/WhatsApp fields are rejected.
              </p>
            </div>
            <div className="reachout-header-actions">
              <button type="button" className="reachout-btn-secondary" onClick={() => setShowImportForm((v) => !v)}>
                <Upload size={14} /> Import CSV / JSON
              </button>
              <button type="button" className="reachout-btn-primary" onClick={() => setShowNewGroupForm((v) => !v)}>
                <Plus size={14} /> New Target Group
              </button>
            </div>
          </div>

          <div className="reachout-affiliate-row">
            <label>Initiating Affiliate Account</label>
            {isAdmin ? (
              <select value={affiliateRefCode} onChange={(e) => setAffiliateRefCode(e.target.value)}>
                <option value="TM-ADMIN">TM-ADMIN (Platform Administration)</option>
                {affiliatesList.map((af) => (
                  <option key={af.ref_code || af.id} value={af.ref_code}>
                    {af.ref_code} — {af.name || af.email}
                  </option>
                ))}
              </select>
            ) : (
              <input type="text" value={affiliateRefCode || 'Your Affiliate Ref'} readOnly />
            )}
          </div>

          {showNewGroupForm && (
            <form onSubmit={handleCreateGroup} className="reachout-inline-box">
              <h4>Create Email-Only Target Group</h4>
              <div className="crm-form-row-2">
                <input
                  type="text"
                  placeholder="Group Name (e.g. Lagos Sync Supervisors)"
                  value={newGroupForm.name}
                  onChange={(e) => setNewGroupForm({ ...newGroupForm, name: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Description (optional)"
                  value={newGroupForm.description}
                  onChange={(e) => setNewGroupForm({ ...newGroupForm, description: e.target.value })}
                />
              </div>
              <div className="crm-form-row-2" style={{ marginTop: 8 }}>
                <input
                  type="text"
                  placeholder="First Contact Name (optional)"
                  value={newGroupForm.initialName}
                  onChange={(e) => setNewGroupForm({ ...newGroupForm, initialName: e.target.value })}
                />
                <input
                  type="email"
                  placeholder="First Contact Email (optional)"
                  value={newGroupForm.initialEmail}
                  onChange={(e) => setNewGroupForm({ ...newGroupForm, initialEmail: e.target.value })}
                />
              </div>
              <div className="reachout-inline-actions">
                <button type="submit" className="reachout-btn-primary">Create Group</button>
                <button type="button" className="reachout-btn-ghost" onClick={() => setShowNewGroupForm(false)}>Cancel</button>
              </div>
            </form>
          )}

          {showImportForm && (
            <form onSubmit={handleImportGroup} className="reachout-inline-box">
              <h4>Bulk Import CSV / TSV / TXT / JSON (Auto-strips Phone Columns)</h4>
              <div className="reachout-inline-form-3">
                <input
                  type="text"
                  placeholder="New Group Name"
                  value={importForm.name}
                  onChange={(e) => setImportForm({ ...importForm, name: e.target.value })}
                />
                <select value={importForm.format_hint} onChange={(e) => setImportForm({ ...importForm, format_hint: e.target.value })}>
                  <option value="auto">Auto-detect format</option>
                  <option value="csv">CSV</option>
                  <option value="tsv">TSV</option>
                  <option value="json">JSON</option>
                </select>
                <select value={importForm.mode} onChange={(e) => setImportForm({ ...importForm, mode: e.target.value })}>
                  <option value="new">Create New Group</option>
                  <option value="append">Append to Selected Group</option>
                </select>
              </div>
              <textarea
                rows={4}
                placeholder={'name,email\nAmara Okafor,amara@example.com\nKofi Mensah,kofi@example.com'}
                value={importForm.content}
                onChange={(e) => setImportForm({ ...importForm, content: e.target.value })}
                required
              />
              <div className="reachout-inline-actions">
                <button type="submit" className="reachout-btn-primary">Import Email Contacts</button>
                <button type="button" className="reachout-btn-ghost" onClick={() => setShowImportForm(false)}>Cancel</button>
              </div>
            </form>
          )}

          <div className="dashboard-table-responsive">
            <table className="reachout-table">
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Target Group</th>
                  <th>Policy</th>
                  <th>Members</th>
                  <th>Affiliate Ref</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {targetGroups.map((grp) => {
                  const isSelected = campGroupId === grp.id;
                  const isManaging = managingGroupId === grp.id;
                  return (
                    <React.Fragment key={grp.id}>
                      <tr className={isSelected ? 'selected-row' : ''} onClick={() => setCampGroupId(grp.id)}>
                        <td>
                          <input
                            type="radio"
                            name="selectedTargetGroup"
                            checked={isSelected}
                            onChange={() => setCampGroupId(grp.id)}
                          />
                        </td>
                        <td>
                          <strong>{grp.name}</strong>
                          {grp.is_system_group && <span className="reachout-tag-sys">SYSTEM</span>}
                          {grp.description && <div className="reachout-muted-sm">{grp.description}</div>}
                        </td>
                        <td><span className="reachout-tag-email">email_only</span></td>
                        <td>{grp.member_count ?? (grp.entries || []).length}</td>
                        <td><code>{grp.affiliate_ref_code || 'TM-ADMIN'}</code></td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="reachout-row-btns">
                            <button
                              type="button"
                              className="reachout-btn-ghost"
                              onClick={() => setManagingGroupId(isManaging ? '' : grp.id)}
                            >
                              {isManaging ? 'Hide' : 'Contacts'}
                            </button>
                            {!grp.is_system_group && (
                              <button
                                type="button"
                                className="reachout-btn-danger"
                                onClick={() => handleDeleteGroup(grp.id)}
                                title="Delete custom group"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isManaging && (
                        <tr>
                          <td colSpan={6} className="reachout-inline-manage-cell">
                            <div className="reachout-inline-contacts">
                              <div className="reachout-inline-form-3">
                                <input
                                  type="text"
                                  placeholder="Contact Name"
                                  value={inlineEntry.name}
                                  onChange={(e) => setInlineEntry({ ...inlineEntry, name: e.target.value })}
                                />
                                <input
                                  type="email"
                                  placeholder="Email Address"
                                  value={inlineEntry.email}
                                  onChange={(e) => setInlineEntry({ ...inlineEntry, email: e.target.value })}
                                />
                                <button
                                  type="button"
                                  className="reachout-btn-primary"
                                  onClick={() => handleAddInlineEntry(grp.id)}
                                >
                                  <Plus size={13} /> Add Email
                                </button>
                              </div>
                              <div className="reachout-entry-chips">
                                {(grp.entries || []).slice(0, 30).map((ent) => (
                                  <span key={ent.id || ent.email} className="reachout-entry-chip">
                                    {ent.name} ({ent.email})
                                    {!grp.is_system_group && ent.id && (
                                      <button type="button" onClick={() => handleRemoveEntry(grp.id, ent.id)}>×</button>
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {targetGroups.length === 0 && (
                  <tr>
                    <td colSpan={6} className="reachout-empty-cell">No target groups found. Create or import one above.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="reachout-step-footer">
            <div className="reachout-footer-summary">
              Selected: <strong>{selectedGroup ? `${selectedGroup.name} (${selectedGroup.member_count ?? 0} recipients)` : 'None'}</strong>
            </div>
            <button type="button" className="reachout-btn-primary" onClick={() => goToStep(2)}>
              Next: Goal & Theme <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: GOAL & THEME */}
      {wizardStep === 2 && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Step 2 — Campaign Goal & Persona Theme</h3>
              <p className="reachout-muted">Choose your reachout objective, persona voice, and dynamic CTA buttons.</p>
            </div>
          </div>

          <div className="reachout-promo-grid">
            {[
              { id: 'persona_intro', title: 'Business Persona Onboarding', desc: 'Tailor workspace activation & AI tools to Founders, Merchants, Agencies, Corporate, or Investors' },
              { id: 'product_service', title: 'Products & Services Showcase', desc: 'Select a product category & service to auto-load intelligent, high-converting messaging' },
              { id: 'event', title: 'Webinars, Demos & Briefings', desc: 'Promote live product demos, workshops, or partner briefings with tracked RSVP CTAs' },
            ].map((pt) => (
              <button
                key={pt.id}
                type="button"
                className={`reachout-promo-card ${campPromoType === pt.id ? 'active' : ''}`}
                onClick={() => {
                  setCampPromoType(pt.id);
                  if (pt.id === 'product_service') {
                    const cat = PRODUCT_SERVICE_CATEGORIES.find((c) => c.id === campProductCategory) || PRODUCT_SERVICE_CATEGORIES[0];
                    const item = cat.items.find((x) => x.id === campProductId) || cat.items[0];
                    setCampProductName(item.name);
                    setCampCtaLabel(item.cta_label);
                    setCampCtaUrl(item.cta_url);
                    setCampSubject(item.subject);
                    setCampBody(item.body);
                    setBodyRevision((r) => r + 1);
                  } else if (pt.id === 'persona_intro' && selectedPlaybook) {
                    setCampCtaLabel(selectedPlaybook.cta_label);
                    setCampCtaUrl(selectedPlaybook.cta_url);
                    setCampSubject(selectedPlaybook.default_subject);
                    setCampBody(selectedPlaybook.default_body);
                    setBodyRevision((r) => r + 1);
                  }
                }}
              >
                <strong>{pt.title}</strong>
                <span>{pt.desc}</span>
              </button>
            ))}
          </div>

          <div className="crm-form-row-2" style={{ marginTop: 14 }}>
            <div className="reachout-field">
              <label>Target Intermaven Persona</label>
              <select
                value={campPersona}
                onChange={(e) => {
                  const p = e.target.value;
                  setCampPersona(p);
                  const pb = playbooks.find((x) => x.persona === p);
                  if (pb) {
                    setCampCtaLabel(pb.cta_label);
                    setCampCtaUrl(pb.cta_url);
                    if (campPromoType === 'persona_intro') {
                      setCampSubject(pb.default_subject);
                      setCampBody(pb.default_body);
                      setBodyRevision((r) => r + 1);
                    }
                  }
                }}
              >
                {playbooks.map((pb) => (
                  <option key={pb.persona} value={pb.persona}>{pb.label}</option>
                ))}
              </select>
            </div>
            <div className="reachout-field">
              <label>Primary CTA Label</label>
              <input type="text" value={campCtaLabel} onChange={(e) => setCampCtaLabel(e.target.value)} />
            </div>
          </div>

          {campPromoType === 'persona_intro' && (
            <div className="reachout-inline-box" style={{ marginTop: 12 }}>
              <div className="reachout-toggles-row">
                <label className="reachout-checkbox">
                  <input type="checkbox" checked={includeEpkCta} onChange={(e) => setIncludeEpkCta(e.target.checked)} />
                  Include "Launch Business Discovery Wizard" CTA
                </label>
                <label className="reachout-checkbox">
                  <input type="checkbox" checked={includeCatalogCta} onChange={(e) => setIncludeCatalogCta(e.target.checked)} />
                  Include "Explore Brand Kit & Smart CRM" CTA
                </label>
              </div>
              {selectedPlaybook && (
                <div className="reachout-hook-row">
                  <span className="reachout-muted-sm">Intelligent Persona Hook:</span>
                  <button
                    type="button"
                    className="reachout-btn-ghost"
                    onClick={() => {
                      setCampSubject(selectedPlaybook.default_subject);
                      setCampBody(selectedPlaybook.default_body);
                      setBodyRevision((r) => r + 1);
                      addToast(`Applied ${selectedPlaybook.shortLabel || selectedPlaybook.label} messaging.`, 'info');
                    }}
                  >
                    Apply {selectedPlaybook.shortLabel || selectedPlaybook.label} Message
                  </button>
                </div>
              )}
            </div>
          )}

          {campPromoType === 'event' && (
            <div className="reachout-inline-box" style={{ marginTop: 12 }}>
              <div className="reachout-field">
                <label>Select Demo, Workshop or Briefing</label>
                <select value={campEventId} onChange={(e) => setCampEventId(e.target.value)}>
                  {eventsList.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.payment_mode === 'free_rsvp' ? 'Free RSVP' : 'Paid Pass'})
                    </option>
                  ))}
                </select>
              </div>
              {selectedEvent && (
                <div className="reachout-event-preview-strip">
                  {selectedEvent.image_url && <img src={selectedEvent.image_url} alt={selectedEvent.title} />}
                  <div>
                    <strong>{selectedEvent.title}</strong>
                    <div className="reachout-muted-sm">
                      {selectedEvent.date_display || selectedEvent.date} • {selectedEvent.venue}
                    </div>
                    <span className="reachout-tag-email">
                      {selectedEvent.payment_mode === 'free_rsvp'
                        ? 'Free RSVP (Ticket CTA hidden)'
                        : 'Paid Pass + RSVP'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {campPromoType === 'product_service' && (
            <div className="reachout-inline-box" style={{ marginTop: 12 }}>
              <div className="crm-form-row-2">
                <div className="reachout-field">
                  <label>Product / Service Category</label>
                  <select
                    value={campProductCategory}
                    onChange={(e) => {
                      const catId = e.target.value;
                      setCampProductCategory(catId);
                      const cat = PRODUCT_SERVICE_CATEGORIES.find((c) => c.id === catId) || PRODUCT_SERVICE_CATEGORIES[0];
                      const first = cat.items[0];
                      setCampProductId(first.id);
                      setCampProductName(first.name);
                      setCampCtaLabel(first.cta_label);
                      setCampCtaUrl(first.cta_url);
                      setCampSubject(first.subject);
                      setCampBody(first.body);
                      setBodyRevision((r) => r + 1);
                    }}
                  >
                    {PRODUCT_SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.label}</option>
                    ))}
                  </select>
                </div>
                <div className="reachout-field">
                  <label>Key Product / Service</label>
                  <select
                    value={campProductId}
                    onChange={(e) => {
                      const itemId = e.target.value;
                      setCampProductId(itemId);
                      const cat = PRODUCT_SERVICE_CATEGORIES.find((c) => c.id === campProductCategory) || PRODUCT_SERVICE_CATEGORIES[0];
                      const item = cat.items.find((x) => x.id === itemId);
                      if (item) {
                        setCampProductName(item.name);
                        setCampCtaLabel(item.cta_label);
                        setCampCtaUrl(item.cta_url);
                        setCampSubject(item.subject);
                        setCampBody(item.body);
                        setBodyRevision((r) => r + 1);
                      }
                    }}
                  >
                    {(PRODUCT_SERVICE_CATEGORIES.find((c) => c.id === campProductCategory)?.items || []).map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="crm-form-row-2">
                <div className="reachout-field">
                  <label>Selected Product / Service Title</label>
                  <input
                    type="text"
                    value={campProductName}
                    onChange={(e) => setCampProductName(e.target.value)}
                  />
                </div>
                <div className="reachout-field">
                  <label>Destination URL</label>
                  <input
                    type="text"
                    value={campCtaUrl}
                    onChange={(e) => setCampCtaUrl(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="reachout-step-footer">
            <button type="button" className="reachout-btn-ghost" onClick={() => goToStep(1)}>
              <ArrowLeft size={14} /> Back to Audience
            </button>
            <button type="button" className="reachout-btn-primary" onClick={() => goToStep(3)}>
              Next: Compose Email <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: COMPOSE */}
      {wizardStep === 3 && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Step 3 — Compose Rich Email</h3>
              <p className="reachout-muted">Use tokens like {'{{name}}'} and {'{{role}}'} for per-recipient personalization.</p>
            </div>
            <button type="button" className="reachout-btn-purple" onClick={handleSmartOptimize} disabled={recommending}>
              <Sparkles size={14} /> {recommending ? 'Optimizing...' : 'Smart Auto-Optimize Copy (Learned Weights)'}
            </button>
          </div>

          <div className="crm-form-row-2">
            <div className="reachout-field">
              <label>Campaign Title (internal)</label>
              <input
                type="text"
                placeholder="e.g. Q4 Creator EPK Outreach"
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
              />
            </div>
            <div className="reachout-field">
              <label>Email Subject Line</label>
              <input
                type="text"
                placeholder="Subject line..."
                value={campSubject}
                onChange={(e) => setCampSubject(e.target.value)}
              />
            </div>
          </div>

          <div className="reachout-editor-toolbar">
            <div className="reachout-editor-modes">
              <button type="button" className={editorMode === 'visual' ? 'active' : ''} onClick={() => setEditorMode('visual')}>
                <Edit3 size={13} /> Visual
              </button>
              <button type="button" className={editorMode === 'html' ? 'active' : ''} onClick={() => setEditorMode('html')}>
                <Code size={13} /> HTML
              </button>
              <button type="button" className={editorMode === 'split' ? 'active' : ''} onClick={() => setEditorMode('split')}>
                <Columns size={13} /> Split
              </button>
            </div>
            <div className="reachout-format-btns">
              <button type="button" onClick={() => execEditorCmd('bold')}><strong>B</strong></button>
              <button type="button" onClick={() => execEditorCmd('italic')}><em>I</em></button>
              <button type="button" onClick={() => execEditorCmd('underline')}><u>U</u></button>
              <button type="button" onClick={() => execEditorCmd('formatBlock', 'h2')}>H2</button>
              <button type="button" onClick={() => execEditorCmd('insertUnorderedList')}>List</button>
              <button
                type="button"
                onClick={() => {
                  const url = window.prompt('Enter link URL:', 'https://intermaven.io');
                  if (url) execEditorCmd('createLink', url);
                }}
              >
                <LinkIcon size={13} /> Link
              </button>
              <button
                type="button"
                onClick={() => insertHtmlSnippet(`<p><a href="${campCtaUrl || '/dashboard'}" style="display:inline-block;padding:10px 18px;background:#22d3ee;color:#04070f;font-weight:700;text-decoration:none;border-radius:3px;">${campCtaLabel || 'Explore Now'}</a></p>`)}
              >
                + CTA Button
              </button>
              <label className="reachout-upload-btn">
                <ImageIcon size={13} /> {uploadingImage ? 'Uploading...' : 'Upload Image'}
                <input type="file" accept="image/*" onChange={handleImageUpload} hidden />
              </label>
            </div>
          </div>

          <div className={editorMode === 'split' ? 'reachout-editor-split' : ''}>
            {(editorMode === 'visual' || editorMode === 'split') && (
              <div
                ref={visualEditorRef}
                contentEditable
                suppressContentEditableWarning
                className="reachout-visual-editor"
                onInput={(e) => setCampBody(e.currentTarget.innerHTML)}
              />
            )}
            {(editorMode === 'html' || editorMode === 'split') && (
              <textarea
                className="reachout-html-editor"
                rows={12}
                value={campBody}
                onChange={(e) => {
                  setCampBody(e.target.value);
                  setBodyRevision((r) => r + 1);
                }}
              />
            )}
          </div>

          {uploadedImages.length > 0 && (
            <div className="reachout-image-tray">
              <span className="reachout-muted-sm">Uploaded Images (click to insert):</span>
              <div className="reachout-image-thumbs">
                {uploadedImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    className="reachout-thumb-btn"
                    onClick={() => insertHtmlSnippet(`<p><img src="${img.url}" alt="${img.filename}" style="max-width:100%;border-radius:3px;" /></p>`)}
                  >
                    <img src={img.url} alt={img.filename} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="reachout-step-footer">
            <button type="button" className="reachout-btn-ghost" onClick={() => goToStep(2)}>
              <ArrowLeft size={14} /> Back to Theme
            </button>
            <button type="button" className="reachout-btn-primary" onClick={() => goToStep(4)}>
              Next: Preview & Launch <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: PREVIEW & LAUNCH */}
      {wizardStep === 4 && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Step 4 — Pre-Flight Checklist & Live Email Preview</h3>
              <p className="reachout-muted">Verify rendering, CTA buttons, and compliance footer before dispatching.</p>
            </div>
            <button type="button" className="reachout-btn-secondary" onClick={handleRenderPreview} disabled={previewing}>
              <RefreshCw size={14} /> {previewing ? 'Rendering...' : 'Refresh Live Preview'}
            </button>
          </div>

          <div className="reachout-checklist-grid">
            <div className="reachout-check-item"><CheckCircle2 size={14} color="#10b981" /> Account: <strong>{affiliateRefCode || 'TM-ADMIN'}</strong></div>
            <div className="reachout-check-item"><CheckCircle2 size={14} color="#10b981" /> Group: <strong>{selectedGroup?.name || 'None'}</strong></div>
            <div className="reachout-check-item"><CheckCircle2 size={14} color="#10b981" /> Recipients: <strong>{selectedGroup?.member_count ?? 0}</strong></div>
            <div className="reachout-check-item"><CheckCircle2 size={14} color="#10b981" /> Theme: <strong>{campPromoType} ({campPersona})</strong></div>
            <div className="reachout-check-item">
              {campSubject.trim() && campBody.trim() ? <CheckCircle2 size={14} color="#10b981" /> : <AlertTriangle size={14} color="#f59e0b" />}
              Subject & Body: <strong>{campSubject.trim() ? 'Ready' : 'Missing Subject'}</strong>
            </div>
          </div>

          <div className="reachout-preview-frame-wrap">
            {previewData?.html ? (
              <iframe
                title="Live Reachout Email Preview"
                srcDoc={previewData.html}
                className="reachout-preview-iframe"
              />
            ) : (
              <div className="reachout-empty-cell">Rendering live email preview...</div>
            )}
          </div>

          <div className="reachout-step-footer">
            <button type="button" className="reachout-btn-ghost" onClick={() => goToStep(3)}>
              <ArrowLeft size={14} /> Back to Compose
            </button>
            <button
              type="button"
              className="reachout-btn-emerald"
              onClick={handleDispatchCampaign}
              disabled={dispatching}
            >
              <Send size={14} /> {dispatching ? 'Dispatching...' : 'Dispatch Reachout Campaign Now'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: CAMPAIGN TRACKING */}
      {wizardStep === 5 && (
        <div className="reachout-step-card">
          <div className="reachout-step-header">
            <div>
              <h3>Step 5 — Campaign Tracking & Adaptive Intelligence</h3>
              <p className="reachout-muted">Monitor delivery status, 1-click retry, per-recipient funnel engagement, and affiliate attribution.</p>
            </div>
            <button type="button" className="reachout-btn-primary" onClick={() => goToStep(1)}>
              <Plus size={14} /> New Reachout Campaign
            </button>
          </div>

          {/* Adaptive Learning Engine Bar */}
          {intelligence?.metrics && (
            <div className="reachout-intel-bar">
              <div className="reachout-intel-header">
                <strong><Award size={14} /> Smart CRM Adaptive Learning Engine</strong>
                {(intelligence.warm_unconverted_leads?.length || 0) > 0 && (
                  <button type="button" className="reachout-btn-purple" onClick={handleSegmentWarmLeads}>
                    Segment {intelligence.warm_unconverted_leads.length} Warm Unconverted Clickers into Follow-Up Group
                  </button>
                )}
              </div>
              <div className="crm-kpi-grid">
                <div className="reachout-kpi-card"><span>{intelligence.metrics.click_through_rate_pct}%</span><small>CTR</small></div>
                <div className="reachout-kpi-card"><span>{intelligence.metrics.click_to_onboard_rate_pct}%</span><small>Click-to-Onboard</small></div>
                <div className="reachout-kpi-card"><span>{intelligence.metrics.epks_activated}</span><small>EPKs Activated</small></div>
                <div className="reachout-kpi-card"><span>{intelligence.metrics.catalog_items_ingested}</span><small>Catalogue Ingested</small></div>
                <div className="reachout-kpi-card"><span>{intelligence.metrics.warm_unconverted_leads_count}</span><small>Warm Unconverted</small></div>
              </div>
              {intelligence.recommendations?.length > 0 && (
                <div className="reachout-intel-recs">
                  {intelligence.recommendations.map((rec, i) => (
                    <div key={i} className="reachout-muted-sm">• {rec}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dispatched Campaigns Table */}
          <div className="reachout-search-row">
            <Search size={14} />
            <input
              type="text"
              placeholder="Filter campaigns by title, subject, or affiliate ref..."
              value={trackingSearch}
              onChange={(e) => setTrackingSearch(e.target.value)}
            />
          </div>

          <div className="dashboard-table-responsive">
            <table className="reachout-table">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Affiliate Ref</th>
                  <th>Sent</th>
                  <th>Clicks (CTR)</th>
                  <th>RSVPs / Onboarded</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCampaigns.map((c) => (
                  <tr key={c.id} className={selectedCampaignId === c.id ? 'selected-row' : ''}>
                    <td>
                      <strong>{c.title || c.name}</strong>
                      <div className="reachout-muted-sm">{c.subject}</div>
                    </td>
                    <td><code>{c.affiliate_ref_code || 'TM-ADMIN'}</code></td>
                    <td>{c.stats?.sent ?? c.recipient_count ?? 0}</td>
                    <td>{c.stats?.clicked ?? 0} ({c.tracking_rates?.ctr_pct ?? 0}%)</td>
                    <td>{c.stats?.rsvps ?? 0} / {c.stats?.onboarded ?? 0}</td>
                    <td>
                      <span className="reachout-status-badge" style={statusBadgeStyle(c.status)}>
                        {c.status}
                      </span>
                    </td>
                    <td>
                      <div className="reachout-row-btns">
                        <button type="button" className="reachout-btn-secondary" onClick={() => loadCampaignTracking(c.id)}>
                          <BarChart2 size={13} /> Inspect
                        </button>
                        <button
                          type="button"
                          className="reachout-btn-amber"
                          onClick={() => handleRetryCampaign(c.id)}
                          disabled={retryingId === c.id}
                        >
                          <RefreshCw size={13} /> {retryingId === c.id ? '...' : 'Retry'}
                        </button>
                        <button type="button" className="reachout-btn-danger" onClick={() => handleDeleteCampaign(c.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCampaigns.length === 0 && (
                  <tr>
                    <td colSpan={7} className="reachout-empty-cell">No campaigns dispatched yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Campaign Drill-Down */}
          {loadingTracking && <div className="reachout-muted" style={{ padding: 12 }}>Loading campaign telemetry...</div>}
          {trackingDetail && !loadingTracking && (
            <div className="reachout-drilldown">
              <h4>Campaign Drill-Down: {trackingDetail.campaign?.title || trackingDetail.campaign?.name}</h4>
              <div className="crm-kpi-grid">
                <div className="reachout-kpi-card"><span>{trackingDetail.summary?.delivered ?? 0}</span><small>Delivered</small></div>
                <div className="reachout-kpi-card"><span>{trackingDetail.summary?.clicks ?? 0}</span><small>Link Clicks</small></div>
                <div className="reachout-kpi-card"><span>{trackingDetail.summary?.rsvps ?? 0}</span><small>Event RSVPs</small></div>
                <div className="reachout-kpi-card"><span>{trackingDetail.summary?.onboardings ?? 0}</span><small>Onboarded</small></div>
                <div className="reachout-kpi-card"><span>${trackingDetail.summary?.total_spend_usd ?? 0}</span><small>Attributed Spend</small></div>
                <div className="reachout-kpi-card"><span>${trackingDetail.summary?.total_commission_usd ?? 0}</span><small>Commissions</small></div>
              </div>

              <div className="dashboard-table-responsive" style={{ marginTop: 12 }}>
                <table className="reachout-table">
                  <thead>
                    <tr>
                      <th>Recipient</th>
                      <th>Email</th>
                      <th>Channel</th>
                      <th>Clicks</th>
                      <th>RSVP</th>
                      <th>Onboarded</th>
                      <th>Spend</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(trackingDetail.recipients || []).map((r) => (
                      <tr key={r.send_id}>
                        <td>{r.name}</td>
                        <td>{r.email}</td>
                        <td><Mail size={12} /> {r.channel}</td>
                        <td>{r.clicks}</td>
                        <td>{r.rsvped ? 'Yes' : '—'}</td>
                        <td>{r.onboarded ? 'Yes' : '—'}</td>
                        <td>${r.spend_usd}</td>
                        <td>
                          <span className="reachout-status-badge" style={statusBadgeStyle(r.status)}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Global Affiliate Attribution Stream */}
          <div className="reachout-drilldown" style={{ marginTop: 16 }}>
            <h4>Global Affiliate Attribution Stream</h4>
            <div className="crm-kpi-grid">
              <div className="reachout-kpi-card"><span>{activityFeed.summary?.clicks ?? 0}</span><small>Clicks</small></div>
              <div className="reachout-kpi-card"><span>{activityFeed.summary?.rsvps ?? 0}</span><small>RSVPs</small></div>
              <div className="reachout-kpi-card"><span>{activityFeed.summary?.onboardings ?? 0}</span><small>Onboardings</small></div>
              <div className="reachout-kpi-card"><span>{activityFeed.summary?.purchases ?? 0}</span><small>Purchases</small></div>
              <div className="reachout-kpi-card"><span>${activityFeed.summary?.total_commission_usd ?? 0}</span><small>Commissions</small></div>
            </div>
            {(activityFeed.activities || []).length > 0 && (
              <div className="dashboard-table-responsive" style={{ marginTop: 10 }}>
                <table className="reachout-table">
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Actor</th>
                      <th>Affiliate Ref</th>
                      <th>Amount</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityFeed.activities.slice(0, 15).map((act, idx) => (
                      <tr key={act.id || idx}>
                        <td><span className="reachout-tag-email">{act.action_type}</span></td>
                        <td>{act.actor_name || act.actor_email || 'Guest'}</td>
                        <td><code>{act.affiliate_ref_code || 'TM-ADMIN'}</code></td>
                        <td>{act.amount_usd ? `$${act.amount_usd}` : '—'}</td>
                        <td className="reachout-muted-sm">
                          <Clock size={11} /> {act.created_at ? new Date(act.created_at).toLocaleString() : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
