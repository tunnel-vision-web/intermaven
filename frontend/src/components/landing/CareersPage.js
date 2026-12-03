import React, { useState, useEffect, useMemo, useRef } from 'react';
import Navbar from './Navbar';
import Footer from './Footer';
import {
  Briefcase, MapPin, Clock, Search, Upload, FileText, X, CheckCircle2,
  ChevronDown, ChevronUp, Sparkles, Shield, Globe, Cpu, ArrowRight, RotateCcw, Plus, Trash2
} from 'lucide-react';
import { useAuth, useToast, api } from '../../App';
import '../../styles/landing.css';

const FALLBACK_JOBS = [
  {
    id: 'sr-frontend-react-ts',
    title: 'Senior Frontend Software Engineer (React / TypeScript)',
    dept: 'Engineering',
    location: 'Atlanta, GA / Remote (US)',
    location_type: 'Remote',
    type: 'Full-time',
    level: 'Senior (5+ yrs)',
    comp: '$135k - $165k + Equity',
    tags: ['React 18', 'TypeScript', 'Design Systems', 'Web Performance', 'REST/GraphQL'],
    desc: "Lead the architecture and delivery of Intermaven's B2B creative and business operating system, building high-throughput dashboards, multi-step AI wizards, and responsive mobile-first interfaces.",
    responsibilities: [
      'Architect modular React 18 / TypeScript UI components and shared design-system primitives across Intermaven and partner portals.',
      'Optimize bundle size, Core Web Vitals, and state synchronization for real-time CRM, POS, and AI studio workflows.',
      'Partner closely with Product Design and Backend Engineering to ship intuitive, accessible (WCAG AA) user experiences.',
      'Mentor mid-level engineers through code reviews, RFCs, and automated end-to-end testing.'
    ],
    requirements: [
      '5+ years of production experience building complex SPAs with React, modern JavaScript/TypeScript, and CSS architecture.',
      'Proven track record shipping B2B SaaS dashboards, data-dense tables, or multi-step workflow builders.',
      'Deep understanding of browser rendering, accessibility, client-side caching, and REST API integration.',
      'Experience with automated testing (Playwright/Cypress/Jest) and CI/CD pipelines.'
    ]
  },
  {
    id: 'staff-ai-ml-llm-engineer',
    title: 'Staff AI & Machine Learning Systems Engineer (LLM Orchestration)',
    dept: 'AI & Research',
    location: 'Nairobi, Kenya / Remote (East Africa & US)',
    location_type: 'Remote',
    type: 'Full-time',
    level: 'Staff (6+ yrs)',
    comp: '$110k - $155k / KSh Competitive + Equity',
    tags: ['Python', 'LLM Routing', 'RAG', 'Structured Outputs', 'Eval Pipelines'],
    desc: "Design and scale Intermaven's multi-provider AI orchestration layer powering Brand Kit AI, Pitch Deck AI, Social AI Studio, and Maven AI across East Africa and US markets.",
    responsibilities: [
      'Build resilient multi-model routing, fallback, token-metering, and latency optimization pipelines across leading LLM providers.',
      'Develop automated evaluation harnesses, prompt versioning, and structured JSON schema enforcement for business-critical outputs.',
      'Collaborate with Product to localize AI tone, Swahili/English bilingual generation, and regional market intelligence.'
    ],
    requirements: [
      '6+ years in software/ML engineering with 2+ years shipping production LLM applications.',
      'Strong Python (FastAPI, async I/O) and experience with vector search, structured extraction, and cost/latency observability.',
      'Hands-on experience building systematic LLM evals, guardrails, and credit-based metering.'
    ]
  },
  {
    id: 'sr-backend-fintech-python',
    title: 'Senior Backend & Payments Infrastructure Engineer (Python / FastAPI / FinTech)',
    dept: 'Engineering',
    location: 'Nairobi, Kenya / Hybrid',
    location_type: 'Hybrid',
    type: 'Full-time',
    level: 'Senior (4+ yrs)',
    comp: 'KSh 420k - 620k/mo + Equity',
    tags: ['Python', 'FastAPI', 'MongoDB', 'M-Pesa Daraja', 'Stripe'],
    desc: "Own the reliability, security, and ledger integrity of Intermaven's FastAPI microservices, M-Pesa STK Push integrations, US card rails, and OIDC/PKCE single sign-on.",
    responsibilities: [
      'Design idempotent payment webhooks, double-entry credit ledgers, and multi-currency FX conversion pipelines (East Africa & USD).',
      'Maintain high-availability FastAPI services backed by MongoDB with clean modular routing and strict schema validation.',
      'Implement security hardening, audit logging, rate limiting, and automated pytest regression suites.'
    ],
    requirements: [
      '4+ years of backend engineering experience in Python (FastAPI/Django) and MongoDB or PostgreSQL.',
      'Direct experience integrating payment gateways such as Safaricom Daraja (M-Pesa STK Push), Pesapal, or Stripe.',
      'Strong grasp of distributed transactions, webhook idempotency, JWT/OAuth2/OIDC authentication, and API security.'
    ]
  },
  {
    id: 'product-designer-saas',
    title: 'Senior Product Designer — Design Systems & B2B SaaS',
    dept: 'Design',
    location: 'Remote (East Africa / US)',
    location_type: 'Remote',
    type: 'Full-time',
    level: 'Mid-Senior (3+ yrs)',
    comp: '$85k - $120k / KSh Competitive + Equity',
    tags: ['Figma', 'Design Systems', 'B2B SaaS', 'Mobile-First', 'User Research'],
    desc: "Shape the end-to-end visual language and interaction patterns for Intermaven's AI tools, Smart CRM, and POS interfaces used by founders, merchants, and agencies.",
    responsibilities: [
      "Own and evolve Intermaven's dark-mode-first component library, typography, and responsive mobile/desktop patterns.",
      'Conduct user interviews with East African SMEs, retail merchants, and US founders to simplify complex AI and CRM workflows.',
      'Deliver high-fidelity Figma prototypes and partner with Frontend Engineers through implementation QA.'
    ],
    requirements: [
      '3+ years designing shipped B2B SaaS, FinTech, or AI productivity products.',
      'Mastery of Figma, tokenized design systems, and responsive mobile-web ergonomics.',
      'Portfolio demonstrating clear problem framing, iteration, and measurable usability improvements.'
    ]
  },
  {
    id: 'devrel-solutions-architect',
    title: 'Developer Relations & Partner Solutions Architect',
    dept: 'Developer Relations',
    location: 'Nairobi, Kenya / Hybrid',
    location_type: 'Hybrid',
    type: 'Full-time',
    level: 'Mid-Senior (3+ yrs)',
    comp: 'KSh 320k - 480k/mo + Equity',
    tags: ['API Docs', 'OIDC/SSO', 'SDKs', 'Technical Writing', 'Partner Onboarding'],
    desc: 'Serve as the technical bridge between Intermaven and B2B agencies, enterprise teams, and ecosystem partners integrating our APIs, SSO, and CRM webhooks.',
    responsibilities: [
      'Author crisp API documentation, quickstart guides, sample apps, and integration playbooks for partner developers.',
      'Lead technical onboarding calls, hackathons, and developer workshops across Nairobi, Kampala, Kigali, and virtual US cohorts.',
      'Feed developer friction points directly back to Engineering and Product.'
    ],
    requirements: [
      '3+ years in Developer Relations, Solutions Architecture, or Full-Stack Engineering.',
      'Fluency in REST APIs, webhooks, OAuth2/OIDC, JavaScript, and Python.',
      'Exceptional technical writing, public speaking, and community-building track record.'
    ]
  },
  {
    id: 'ai-product-management-intern',
    title: 'AI Product Management Intern (Prompt Engineering & Growth)',
    dept: 'Product',
    location: 'Nairobi, Kenya / Remote (East Africa)',
    location_type: 'Remote',
    type: 'Internship (6 Months)',
    level: 'Entry / Intern',
    comp: 'KSh 65k - 90k/mo Stipend',
    tags: ['Product Discovery', 'Prompt Design', 'SQL/Analytics', 'User Testing'],
    desc: 'Work directly with Product and AI Engineering to research customer workflows, prototype prompt-engineering improvements, and measure funnel activation across Intermaven.',
    responsibilities: [
      'Shadow customer discovery calls with founders, merchants, and agencies to identify high-impact workflow bottlenecks.',
      'Draft PRDs, test prompt variations for Brand Kit AI and Social AI, and track adoption metrics.',
      'Coordinate beta QA cycles and synthesize user feedback into actionable sprint tickets.'
    ],
    requirements: [
      'Final-year student or recent graduate in Computer Science, Business IT, Design, or a related field.',
      'Hands-on curiosity with AI tools, structured prompting, and SaaS product metrics.',
      'Strong written communication and analytical thinking.'
    ]
  }
];

const R = '3px';
const PAGE_SIZE = 3;

function CareersPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [jobs, setJobs] = useState(FALLBACK_JOBS);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedJobId, setExpandedJobId] = useState(FALLBACK_JOBS[0].id);

  // Application Modal State
  const [applyingJob, setApplyingJob] = useState(null);
  const [appForm, setAppForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    location: '',
    years_experience: '',
    linkedin_url: '',
    portfolio_url: '',
    education: '',
    cover_letter: ''
  });
  const [skills, setSkills] = useState([]);
  const [employmentHistory, setEmploymentHistory] = useState([]);
  const [resumeFile, setResumeFile] = useState(null);
  const [parsingResume, setParsingResume] = useState(false);
  const [parseStatus, setParseStatus] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedApp, setSubmittedApp] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    api.get('/api/careers/positions')
      .then((res) => {
        if (active && Array.isArray(res.data?.positions) && res.data.positions.length > 0) {
          setJobs(res.data.positions);
          setExpandedJobId(res.data.positions[0].id);
        }
      })
      .catch(() => { /* keep FALLBACK_JOBS */ })
      .finally(() => { if (active) setLoadingJobs(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (user) {
      setAppForm((prev) => ({
        ...prev,
        full_name: prev.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || ''
      }));
    }
  }, [user]);

  const departments = useMemo(() => {
    const set = new Set(jobs.map((j) => j.dept).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (deptFilter !== 'All' && job.dept !== deptFilter) return false;
      if (locationFilter !== 'All' && (job.location_type || '').toLowerCase() !== locationFilter.toLowerCase()) return false;
      if (typeFilter !== 'All' && !(job.type || '').toLowerCase().includes(typeFilter.toLowerCase())) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.dept.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.desc.toLowerCase().includes(q) ||
        (job.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (job.requirements || []).some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [jobs, searchQuery, deptFilter, locationFilter, typeFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, deptFilter, locationFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedJobs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, safePage]);

  const resetFilters = () => {
    setSearchQuery('');
    setDeptFilter('All');
    setLocationFilter('All');
    setTypeFilter('All');
    setCurrentPage(1);
  };

  const openApplyModal = (job) => {
    setApplyingJob(job);
    setSubmittedApp(null);
    setSubmitError('');
    setResumeFile(null);
    setParseStatus('');
    setEmploymentHistory([]);
    setSkills([]);
  };

  const validateAndParseResume = async (file) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'doc', 'docx'].includes(ext)) {
      setSubmitError('Please upload a PDF, DOC, or DOCX resume file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSubmitError('Resume file must be 10 MB or smaller.');
      return;
    }
    setSubmitError('');
    setResumeFile(file);
    setParsingResume(true);
    setParseStatus('Analyzing resume and extracting employment history...');

    try {
      const fd = new FormData();
      fd.append('resume', file);
      const res = await api.post('/api/careers/parse-resume', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const parsed = res.data?.parsed;
      if (parsed) {
        setAppForm((prev) => ({
          ...prev,
          full_name: parsed.full_name || prev.full_name,
          email: parsed.email || prev.email,
          phone: parsed.phone || prev.phone,
          location: parsed.location || prev.location,
          years_experience: parsed.years_experience || prev.years_experience,
          linkedin_url: parsed.linkedin_url || prev.linkedin_url,
          portfolio_url: parsed.portfolio_url || prev.portfolio_url,
          education: parsed.education || prev.education
        }));
        if (Array.isArray(parsed.skills) && parsed.skills.length > 0) {
          setSkills(parsed.skills);
        }
        if (Array.isArray(parsed.employment_history) && parsed.employment_history.length > 0) {
          setEmploymentHistory(parsed.employment_history);
        }
        setParseStatus('Resume parsed — details & employment history auto-filled below.');
      } else {
        setParseStatus('Resume attached.');
      }
    } catch {
      setParseStatus('Resume attached (auto-fill unavailable; please verify fields below).');
    } finally {
      setParsingResume(false);
    }
  };

  const addHistoryRow = () => {
    setEmploymentHistory((prev) => [...prev, { role: '', company: '', duration: '', summary: '' }]);
  };

  const updateHistoryRow = (idx, field, val) => {
    setEmploymentHistory((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const removeHistoryRow = (idx) => {
    setEmploymentHistory((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!appForm.full_name.trim() || !appForm.email.trim()) {
      setSubmitError('Please enter your full name and email address.');
      return;
    }
    if (!resumeFile) {
      setSubmitError('Please attach your resume (PDF, DOC, or DOCX).');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('position_id', applyingJob.id);
      fd.append('position_title', applyingJob.title);
      fd.append('full_name', appForm.full_name.trim());
      fd.append('email', appForm.email.trim());
      fd.append('phone', appForm.phone.trim());
      fd.append('location', appForm.location.trim());
      fd.append('years_experience', appForm.years_experience.trim());
      fd.append('linkedin_url', appForm.linkedin_url.trim());
      fd.append('portfolio_url', appForm.portfolio_url.trim());
      fd.append('education', appForm.education.trim());
      fd.append('cover_letter', appForm.cover_letter.trim());
      fd.append('skills_json', JSON.stringify(skills));
      fd.append('employment_history_json', JSON.stringify(employmentHistory.filter((h) => h.role || h.company)));
      fd.append('resume', resumeFile);

      const res = await api.post('/api/careers/apply', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setSubmittedApp(res.data?.application || { id: 'SUBMITTED', position_title: applyingJob.title });
      addToast('Application Submitted', `Your application for ${applyingJob.title} has been received.`, 'success');
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Unable to submit your application. Please try again.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    background: '#08090d',
    border: '1px solid #1e2937',
    borderRadius: R,
    color: '#fff',
    fontSize: '14px',
    boxSizing: 'border-box',
    outline: 'none'
  };

  return (
    <div className="landing-wrapper">
      <Navbar currentPage="careers" />

      <div className="ph" style={{ marginTop: 'calc(var(--bh) + var(--nh))' }}>
        <div className="phi" style={{ background: 'var(--bg2)' }} />
        <div className="pho" />
        <div className="phc">
          <div className="bc">Careers at Intermaven</div>
          <h1 className="pht">Build the Operating System for Modern Business</h1>
          <p className="phs">
            Join our distributed engineering, AI research, and product teams across East Africa and the United States.
          </p>
        </div>
      </div>

      <div style={{ padding: '40px 0 80px' }}>
        <div className="cn">
          {/* Tech-Forward Culture & Benefits Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
              marginBottom: '32px'
            }}
          >
            {[
              { icon: Globe, color: '#22d3ee', title: 'East Africa & US Hubs', desc: 'Remote-first across Nairobi, Kampala, Kigali, and US timezones with hybrid studio hubs.' },
              { icon: Cpu, color: '#a855f7', title: 'AI-Native Engineering', desc: 'Ship production LLM orchestration, real-time FinTech ledgers, and modern React systems.' },
              { icon: Sparkles, color: '#10b981', title: 'High Ownership & Equity', desc: 'Competitive base compensation, equity grants, learning stipends, and flexible PTO.' },
              { icon: Shield, color: '#f59e0b', title: 'Transparent Growth', desc: 'Clear engineering & product ladders, direct user impact, and fast shipping cycles.' }
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={i}
                  style={{
                    background: '#0f1117',
                    border: '1px solid #1e2937',
                    borderRadius: R,
                    padding: '20px'
                  }}
                >
                  <div style={{ display: 'inline-flex', padding: '8px', borderRadius: R, background: 'rgba(255,255,255,0.04)', marginBottom: '10px' }}>
                    <Icon size={18} color={item.color} />
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc', marginBottom: '6px' }}>{item.title}</div>
                  <div style={{ fontSize: '13px', color: '#94a3b8', lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              );
            })}
          </div>

          {/* Search & Filter Bar */}
          <div
            data-testid="careers-filter-bar"
            style={{
              background: '#0f1117',
              border: '1px solid #1e2937',
              borderRadius: R,
              padding: '20px',
              marginBottom: '28px'
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ position: 'relative', flex: '1 1 280px' }}>
                <Search size={16} color="#64748b" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by role, skill (React, Python, FastAPI, Figma), or location..."
                  data-testid="careers-search-input"
                  style={{ ...inputStyle, padding: '11px 14px 11px 40px' }}
                />
              </div>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                data-testid="careers-location-filter"
                style={{
                  padding: '11px 14px',
                  background: '#08090d',
                  border: '1px solid #1e2937',
                  borderRadius: R,
                  color: '#e2e8f0',
                  fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                <option value="All">All Work Modes</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                data-testid="careers-type-filter"
                style={{
                  padding: '11px 14px',
                  background: '#08090d',
                  border: '1px solid #1e2937',
                  borderRadius: R,
                  color: '#e2e8f0',
                  fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                <option value="All">All Employment Types</option>
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
              </select>

              {(searchQuery || deptFilter !== 'All' || locationFilter !== 'All' || typeFilter !== 'All') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid #334155',
                    borderRadius: R,
                    color: '#cbd5e1',
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {departments.map((dept) => {
                  const active = deptFilter === dept;
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => setDeptFilter(dept)}
                      style={{
                        padding: '7px 14px',
                        borderRadius: R,
                        border: active ? '1px solid #10b981' : '1px solid #1e2937',
                        background: active ? '#10b981' : '#08090d',
                        color: active ? '#060813' : '#94a3b8',
                        fontSize: '12px',
                        fontWeight: active ? 700 : 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                    >
                      {dept}
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: '13px', color: '#94a3b8' }}>
                Showing <strong style={{ color: '#f8fafc' }}>{filteredJobs.length}</strong> open {filteredJobs.length === 1 ? 'position' : 'positions'}
              </div>
            </div>
          </div>

          {/* Open Positions — Full Container Width */}
          {loadingJobs && jobs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>Loading open positions...</div>
          ) : filteredJobs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px', background: '#0f1117', border: '1px solid #1e2937', borderRadius: R }}>
              <p style={{ color: '#94a3b8', fontSize: '15px', marginBottom: '14px' }}>No open roles match your current search or filters.</p>
              <button
                type="button"
                onClick={resetFilters}
                style={{ background: '#10b981', color: '#060813', border: 'none', padding: '10px 18px', borderRadius: R, fontWeight: 700, cursor: 'pointer' }}
              >
                Show All Open Roles
              </button>
            </div>
          ) : (
            <>
            <div style={{ display: 'grid', gap: '18px' }} data-testid="careers-positions-list">
              {paginatedJobs.map((job) => {
                const isExpanded = expandedJobId === job.id;
                return (
                  <div
                    key={job.id}
                    data-testid={`career-card-${job.id}`}
                    style={{
                      background: '#0f1117',
                      border: isExpanded ? '1px solid #10b981' : '1px solid #1e2937',
                      borderRadius: R,
                      padding: '26px 28px',
                      transition: 'border-color 0.2s'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                      <div style={{ flex: '1 1 540px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#22d3ee', background: 'rgba(34,211,238,0.1)', padding: '3px 10px', borderRadius: R }}>
                            {job.dept}
                          </span>
                          {job.level && (
                            <span style={{ fontSize: '11px', fontWeight: 600, color: '#c084fc', background: 'rgba(192,132,252,0.1)', padding: '3px 10px', borderRadius: R }}>
                              {job.level}
                            </span>
                          )}
                          {job.comp && (
                            <span style={{ fontSize: '11px', fontWeight: 600, color: '#10b981', background: 'rgba(16,185,129,0.1)', padding: '3px 10px', borderRadius: R }}>
                              {job.comp}
                            </span>
                          )}
                        </div>

                        <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#f8fafc', margin: '0 0 8px' }}>{job.title}</h3>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', fontSize: '13px', color: '#94a3b8', marginBottom: '12px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Briefcase size={14} color="#64748b" /> {job.dept}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <MapPin size={14} color="#64748b" /> {job.location}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Clock size={14} color="#64748b" /> {job.type}
                          </span>
                        </div>

                        <p style={{ color: '#cbd5e1', fontSize: '14px', lineHeight: 1.65, margin: '0 0 14px' }}>{job.desc}</p>

                        {Array.isArray(job.tags) && job.tags.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {job.tags.map((tag, idx) => (
                              <span
                                key={idx}
                                style={{
                                  fontSize: '11px',
                                  color: '#94a3b8',
                                  background: '#08090d',
                                  border: '1px solid #1e2937',
                                  padding: '3px 9px',
                                  borderRadius: R
                                }}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end', minWidth: '170px' }}>
                        <button
                          type="button"
                          onClick={() => openApplyModal(job)}
                          data-testid={`apply-btn-${job.id}`}
                          style={{
                            background: '#10b981',
                            color: '#060813',
                            border: 'none',
                            padding: '11px 20px',
                            borderRadius: R,
                            fontWeight: 700,
                            cursor: 'pointer',
                            fontSize: '13px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            width: '100%',
                            justifyContent: 'center'
                          }}
                        >
                          Apply Now <ArrowRight size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                          style={{
                            background: 'transparent',
                            color: '#94a3b8',
                            border: '1px solid #1e2937',
                            padding: '8px 14px',
                            borderRadius: R,
                            fontWeight: 600,
                            cursor: 'pointer',
                            fontSize: '12px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            width: '100%',
                            justifyContent: 'center'
                          }}
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          {isExpanded ? 'Hide Details' : 'Requirements & Role'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div
                        style={{
                          marginTop: '20px',
                          paddingTop: '20px',
                          borderTop: '1px solid #1e2937',
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                          gap: '24px'
                        }}
                      >
                        <div>
                          <h4 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#22d3ee', marginBottom: '10px' }}>
                            Key Responsibilities
                          </h4>
                          <ul style={{ margin: 0, paddingLeft: '18px', color: '#cbd5e1', fontSize: '13.5px', lineHeight: 1.65, display: 'grid', gap: '6px' }}>
                            {(job.responsibilities || []).map((r, i) => <li key={i}>{r}</li>)}
                          </ul>
                        </div>
                        <div>
                          <h4 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#10b981', marginBottom: '10px' }}>
                            Requirements &amp; Qualifications
                          </h4>
                          <ul style={{ margin: 0, paddingLeft: '18px', color: '#cbd5e1', fontSize: '13.5px', lineHeight: 1.65, display: 'grid', gap: '6px' }}>
                            {(job.requirements || []).map((r, i) => <li key={i}>{r}</li>)}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {filteredJobs.length > 0 && (
              <div
                data-testid="careers-pagination"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  marginTop: '28px',
                  padding: '16px 20px',
                  background: '#0f1117',
                  border: '1px solid #1e2937',
                  borderRadius: R
                }}
              >
                <div style={{ fontSize: '13px', color: '#94a3b8' }}>
                  Showing{' '}
                  <strong style={{ color: '#f8fafc' }}>
                    {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredJobs.length)}
                  </strong>{' '}
                  of <strong style={{ color: '#f8fafc' }}>{filteredJobs.length}</strong> positions
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => { setCurrentPage((p) => Math.max(1, p - 1)); window.scrollTo({ top: 320, behavior: 'smooth' }); }}
                    data-testid="careers-prev-page"
                    style={{
                      padding: '8px 14px',
                      borderRadius: R,
                      border: '1px solid #1e2937',
                      background: '#08090d',
                      color: safePage <= 1 ? '#475569' : '#e2e8f0',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: safePage <= 1 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    ← Previous
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                    const isCurrent = pageNum === safePage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => { setCurrentPage(pageNum); window.scrollTo({ top: 320, behavior: 'smooth' }); }}
                        data-testid={`careers-page-${pageNum}`}
                        style={{
                          minWidth: '36px',
                          padding: '8px 12px',
                          borderRadius: R,
                          border: isCurrent ? '1px solid #10b981' : '1px solid #1e2937',
                          background: isCurrent ? '#10b981' : '#08090d',
                          color: isCurrent ? '#060813' : '#94a3b8',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => { setCurrentPage((p) => Math.min(totalPages, p + 1)); window.scrollTo({ top: 320, behavior: 'smooth' }); }}
                    data-testid="careers-next-page"
                    style={{
                      padding: '8px 14px',
                      borderRadius: R,
                      border: '1px solid #1e2937',
                      background: '#08090d',
                      color: safePage >= totalPages ? '#475569' : '#e2e8f0',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: safePage >= totalPages ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
            </>
          )}
        </div>
      </div>

      {/* Application Modal with Intelligent Resume Parsing */}
      {applyingJob && (
        <div
          data-testid="career-apply-modal"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.82)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => !submitting && setApplyingJob(null)}
        >
          <div
            style={{
              background: '#0f1117',
              border: '1px solid #1e2937',
              borderRadius: R,
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '28px',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => !submitting && setApplyingJob(null)}
              aria-label="Close application modal"
              style={{
                position: 'absolute',
                top: '18px',
                right: '18px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid #334155',
                borderRadius: R,
                color: '#cbd5e1',
                width: '34px',
                height: '34px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>

            {submittedApp ? (
              <div style={{ textAlign: 'center', padding: '24px 8px' }} data-testid="career-apply-success">
                <CheckCircle2 size={48} color="#10b981" style={{ margin: '0 auto 14px' }} />
                <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', margin: '0 0 8px' }}>
                  Application Received
                </h2>
                <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: 1.6, margin: '0 0 18px' }}>
                  Thank you for applying for <strong style={{ color: '#f8fafc' }}>{applyingJob.title}</strong>. Our hiring team has received your resume and will review your profile shortly.
                </p>
                <div style={{ display: 'inline-block', background: '#08090d', border: '1px solid #1e2937', borderRadius: R, padding: '10px 18px', fontSize: '13px', color: '#22d3ee', marginBottom: '22px' }}>
                  Reference ID: <strong>{submittedApp.id}</strong>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setApplyingJob(null)}
                    style={{
                      background: '#10b981',
                      color: '#060813',
                      border: 'none',
                      padding: '10px 24px',
                      borderRadius: R,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Back to Open Roles
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: '18px', paddingRight: '36px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#10b981', letterSpacing: '0.05em' }}>
                    {applyingJob.dept} · {applyingJob.location}
                  </div>
                  <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#f8fafc', margin: '4px 0 0' }}>
                    Apply: {applyingJob.title}
                  </h2>
                </div>

                {submitError && (
                  <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', padding: '10px 14px', borderRadius: R, fontSize: '13px', marginBottom: '16px' }}>
                    {submitError}
                  </div>
                )}

                <form onSubmit={handleApplySubmit} style={{ display: 'grid', gap: '14px' }}>
                  {/* Resume Upload Dropzone First so Smart Auto-Fill populates everything below */}
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                      Upload Resume / CV * (PDF, DOC, DOCX — auto-fills your details &amp; employment history)
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      style={{ display: 'none' }}
                      data-testid="career-resume-input"
                      onChange={(e) => validateAndParseResume(e.target.files?.[0])}
                    />
                    {resumeFile ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: 'rgba(16,185,129,0.08)',
                          border: '1px solid rgba(16,185,129,0.4)',
                          borderRadius: R,
                          padding: '12px 14px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <FileText size={20} color="#10b981" />
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>{resumeFile.name}</div>
                            <div style={{ fontSize: '11px', color: parsingResume ? '#22d3ee' : '#10b981' }}>
                              {(resumeFile.size / 1024).toFixed(1)} KB {parseStatus ? `· ${parseStatus}` : ''}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setResumeFile(null); setParseStatus(''); }}
                          style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px', borderRadius: R }}
                          aria-label="Remove resume"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragActive(false);
                          validateAndParseResume(e.dataTransfer.files?.[0]);
                        }}
                        style={{
                          border: `2px dashed ${dragActive ? '#10b981' : '#334155'}`,
                          background: dragActive ? 'rgba(16,185,129,0.06)' : '#08090d',
                          borderRadius: R,
                          padding: '20px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                      >
                        <Upload size={22} color="#10b981" style={{ margin: '0 auto 8px' }} />
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0' }}>
                          Click to upload or drag &amp; drop your resume
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                          PDF, DOC, DOCX up to 10 MB · Automatically extracts contact &amp; work history
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={appForm.full_name}
                        onChange={(e) => setAppForm({ ...appForm, full_name: e.target.value })}
                        placeholder="Jane Doe"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={appForm.email}
                        onChange={(e) => setAppForm({ ...appForm, email: e.target.value })}
                        placeholder="jane@example.com"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        Phone / WhatsApp
                      </label>
                      <input
                        type="text"
                        value={appForm.phone}
                        onChange={(e) => setAppForm({ ...appForm, phone: e.target.value })}
                        placeholder="+254 722 000 000"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        City / Country
                      </label>
                      <input
                        type="text"
                        value={appForm.location}
                        onChange={(e) => setAppForm({ ...appForm, location: e.target.value })}
                        placeholder="Nairobi, Kenya"
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        Years Experience
                      </label>
                      <input
                        type="text"
                        value={appForm.years_experience}
                        onChange={(e) => setAppForm({ ...appForm, years_experience: e.target.value })}
                        placeholder="e.g. 5 years"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        LinkedIn / GitHub URL
                      </label>
                      <input
                        type="url"
                        value={appForm.linkedin_url}
                        onChange={(e) => setAppForm({ ...appForm, linkedin_url: e.target.value })}
                        placeholder="https://linkedin.com/in/..."
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        Portfolio / Website
                      </label>
                      <input
                        type="url"
                        value={appForm.portfolio_url}
                        onChange={(e) => setAppForm({ ...appForm, portfolio_url: e.target.value })}
                        placeholder="https://..."
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  {/* Parsed / Editable Employment History */}
                  <div style={{ background: '#08090d', border: '1px solid #1e2937', borderRadius: R, padding: '14px' }} data-testid="employment-history-section">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0' }}>
                        Employment History ({employmentHistory.length})
                      </label>
                      <button
                        type="button"
                        onClick={addHistoryRow}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#10b981', padding: '4px 10px', borderRadius: R, fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
                      >
                        <Plus size={12} /> Add Role
                      </button>
                    </div>
                    {employmentHistory.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Upload your resume above to auto-populate your work history, or click &ldquo;+ Add Role&rdquo;.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: '10px' }}>
                        {employmentHistory.map((item, idx) => (
                          <div key={idx} style={{ background: '#0f1117', border: '1px solid #1e2937', borderRadius: R, padding: '10px', display: 'grid', gap: '8px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 140px 28px', gap: '8px', alignItems: 'center' }}>
                              <input
                                type="text"
                                value={item.role}
                                onChange={(e) => updateHistoryRow(idx, 'role', e.target.value)}
                                placeholder="Job Title"
                                style={{ ...inputStyle, padding: '7px 10px', fontSize: '12px' }}
                              />
                              <input
                                type="text"
                                value={item.company}
                                onChange={(e) => updateHistoryRow(idx, 'company', e.target.value)}
                                placeholder="Company"
                                style={{ ...inputStyle, padding: '7px 10px', fontSize: '12px' }}
                              />
                              <input
                                type="text"
                                value={item.duration}
                                onChange={(e) => updateHistoryRow(idx, 'duration', e.target.value)}
                                placeholder="2021 - Present"
                                style={{ ...inputStyle, padding: '7px 10px', fontSize: '12px' }}
                              />
                              <button
                                type="button"
                                onClick={() => removeHistoryRow(idx)}
                                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px', borderRadius: R }}
                                aria-label="Remove role"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={item.summary}
                              onChange={(e) => updateHistoryRow(idx, 'summary', e.target.value)}
                              placeholder="Key achievements / responsibilities"
                              style={{ ...inputStyle, padding: '7px 10px', fontSize: '12px' }}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {skills.length > 0 && (
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                        Detected Skills
                      </label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {skills.map((sk, i) => (
                          <span key={i} style={{ fontSize: '11px', color: '#22d3ee', background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.25)', padding: '3px 8px', borderRadius: R }}>
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                      Education
                    </label>
                    <input
                      type="text"
                      value={appForm.education}
                      onChange={(e) => setAppForm({ ...appForm, education: e.target.value })}
                      placeholder="B.Sc. Computer Science — University of Nairobi"
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
                      Cover Note / Why Intermaven?
                    </label>
                    <textarea
                      rows={3}
                      value={appForm.cover_letter}
                      onChange={(e) => setAppForm({ ...appForm, cover_letter: e.target.value })}
                      placeholder="Tell us about a system or product you shipped and why this role excites you..."
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setApplyingJob(null)}
                      style={{ background: 'transparent', border: '1px solid #334155', color: '#cbd5e1', padding: '10px 18px', borderRadius: R, fontWeight: 600, cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || parsingResume}
                      data-testid="career-submit-btn"
                      style={{ background: '#10b981', color: '#060813', border: 'none', padding: '10px 22px', borderRadius: R, fontWeight: 700, cursor: submitting ? 'wait' : 'pointer' }}
                    >
                      {submitting ? 'Submitting...' : 'Submit Application'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default CareersPage;
