import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Upload, CheckCircle2, AlertTriangle, FileText, X, ChevronRight, 
  ShieldAlert, ArrowLeft, LifeBuoy, Send, MessageSquare, LifeBuoy as SupportIcon
} from 'lucide-react';
import { useAuth, useToast, api } from '../../App';
import AppHelpAiControls from '../AppHelpAiControls';
import FlatIcon from '../FlatIcon';
import { HELP_ARTICLES, getHelpArticleBySlug } from '../../data/helpArticles';

const HelpPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
  const selectedArticleSlug = new URLSearchParams(location.search).get('article');
  const highlightedArticle = selectedArticleSlug ? getHelpArticleBySlug(selectedArticleSlug) : null;

  const [activeTab, setActiveTab] = useState('kb'); // 'kb' or 'support'
  const [activeKbSection, setActiveKbSection] = useState('all'); // 'all', 'ecosystem', or category.slug
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Ticket Tracker State
  const [userTickets, setUserTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [trackerEmail, setTrackerEmail] = useState('');
  const [trackerPhone, setTrackerPhone] = useState('');
  const [isTrackerLoaded, setIsTrackerLoaded] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    category: 'general',
    description: '',
    preferred_channel: 'email'
  });
  const [attachments, setAttachments] = useState([]);
  const [ticketResult, setTicketResult] = useState(null);

  // Auto-fill form and load tickets if user is logged in
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        email: user.email || '',
        phone: user.phone || ''
      }));
      setTrackerEmail(user.email || '');
      setTrackerPhone(user.phone || '');
      loadTickets(user.email, user.phone);
    }
  }, [user]);

  const loadTickets = async (email, phone) => {
    const queryEmail = email || trackerEmail;
    const queryPhone = phone || trackerPhone;
    if (!queryEmail && !queryPhone) {
      return;
    }
    setLoading(true);
    try {
      const response = await api.get('/api/support/tickets', {
        params: {
          email: queryEmail || undefined,
          phone: queryPhone || undefined
        }
      });
      setUserTickets(response.data.tickets || []);
      setIsTrackerLoaded(true);
      
      // If a ticket is currently selected, refresh its details
      if (selectedTicket) {
        const updatedSelected = response.data.tickets.find(
          t => t.ticket_id === selectedTicket.ticket_id
        );
        if (updatedSelected) {
          setSelectedTicket(updatedSelected);
        }
      }
    } catch (err) {
      console.error('Failed to load tickets:', err);
      addToast('Error', 'Failed to retrieve your tickets. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length + attachments.length > 3) {
      addToast('Limit Exceeded', 'You can upload a maximum of 3 photos.', 'error');
      return;
    }

    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        addToast('Invalid File', 'Only image files (JPG, PNG, WEBP) are supported.', 'error');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        addToast('File Too Large', 'File size must be under 5MB.', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            data: reader.result,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmitTicket = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.subject || !formData.description) {
      addToast('Incomplete Form', 'Please fill in all required fields.', 'error');
      return;
    }

    if (formData.preferred_channel === 'email' && !formData.email) {
      addToast('Email Required', 'Please enter your email address.', 'error');
      return;
    }
    if (formData.preferred_channel !== 'email' && !formData.phone) {
      addToast('Phone Required', 'Please enter your phone number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        subject: formData.subject,
        message: formData.description,
        category: formData.category,
        preferred_channel: formData.preferred_channel,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        user_id: user?.id || undefined,
        client_name: formData.name,
        attachments: attachments.map(a => a.data)
      };

      const response = await api.post('/api/support/tickets', payload);
      
      if (response.data.success) {
        setTicketResult({
          ticketId: response.data.ticket_id,
          aiResponse: response.data.ai_response
        });
        addToast('Success', 'Your support ticket has been logged.', 'success');
        
        // Reset form except contact details
        setFormData(prev => ({
          ...prev,
          subject: '',
          description: '',
        }));
        setAttachments([]);

        // Reload tickets to update tracker
        loadTickets(formData.email, formData.phone);
      } else {
        addToast('Error', 'Failed to create support ticket.', 'error');
      }
    } catch (err) {
      console.error('Failed to submit ticket:', err);
      addToast('Error', err.response?.data?.detail || 'Failed to submit ticket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicket) return;

    setSendingReply(true);
    try {
      const payload = {
        ticket_id: selectedTicket.ticket_id,
        message: replyText.trim(),
        sender: 'user'
      };

      await api.post(`/api/support/tickets/${selectedTicket.ticket_id}/reply`, payload);
      setReplyText('');
      addToast('Reply Sent', 'Your message has been added to the ticket.', 'success');
      loadTickets();
    } catch (err) {
      console.error('Failed to reply:', err);
      addToast('Error', 'Failed to send reply. Please try again.', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleResolveTicket = async (ticketId) => {
    try {
      await api.post(`/api/support/tickets/${ticketId}/resolve`);
      addToast('Ticket Resolved', 'Thank you! The ticket is marked resolved and archived.', 'success');
      loadTickets();
    } catch (err) {
      console.error('Failed to resolve ticket:', err);
      addToast('Error', 'Failed to resolve ticket.', 'error');
    }
  };

  // Static articles configuration
  const categories = [
    { title: "AI Tools", desc: "Brand Kit, Pitch Decks, Social AI, Maven AI", icon: "🤖", slug: "ai-tools" },
    { title: "Smart CRM", desc: "Email Reachout, WhatsApp, Leads, Attribution", icon: "📊", slug: "smart-crm" },
    { title: "POS & Operations", desc: "POS Checkout, Inventory, Hosting & Domains", icon: "🏪", slug: "pos-operations" },
    { title: "File Management", desc: "Upload, Organize, Share, Team Folders", icon: "📁", slug: "file-management" },
    { title: "Billing & Plans", desc: "Beta Credits, M-Pesa, Cards, Subscriptions", icon: "💳", slug: "billing-plans" },
    { title: "Music Portal", desc: "TuneMavens, Releases, EPKs, Sync Licensing", icon: "🎵", slug: "music-portal" },
  ];

  const helpArticles = [
    {
      slug: "how-to-create-brand-kit",
      title: "Step-by-Step: Creating Your First Brand Kit",
      description: "Build a 6-dimension brand name scorecard, taglines, tone of voice, and live hex palette for your startup, retail shop, or agency clients.",
      category: "AI Tools",
      readTime: "6 min"
    },
    {
      slug: "social-ai-content-calendar",
      title: "Building a Content Calendar with Social AI",
      description: "Generate multi-platform campaigns, brand artwork, and scheduled posts for SMEs, retail promotions, and corporate launches.",
      category: "AI Tools",
      readTime: "7 min"
    },
    {
      slug: "pitch-deck-guide",
      title: "Crafting a Winning Pitch Deck with Pitch Deck AI",
      description: "Turn your business model, traction metrics, and funding ask into an investor-ready deck for VCs and corporate sponsors.",
      category: "AI Tools",
      readTime: "5 min"
    },
    {
      slug: "introducing-ayo-ai-assistant",
      title: "Meet Maven AI: Your Business & Growth Copilot",
      description: "Use Maven AI across Intermaven to draft outreach, refine brand positioning, and speed up daily operations.",
      category: "AI Tools",
      readTime: "5 min"
    },
    {
      slug: "smart-crm-whatsapp-automation",
      title: "Smart CRM Campaigns: How to Automate Email & WhatsApp Follow-ups",
      description: "Segment leads, launch 5-step email reachouts, and trigger instant WhatsApp follow-ups to convert prospects faster.",
      category: "Smart CRM",
      readTime: "8 min"
    },
    {
      slug: "smart-crm-reachout",
      title: "Smart CRM & 5-Step Email Reachout Wizard",
      description: "Import email-only target groups, tailor outreach to business personas, and track 90-day funnel attribution.",
      category: "Smart CRM",
      readTime: "6 min"
    },
    {
      slug: "pos-quick-start",
      title: "Getting Started with Intermaven POS & Inventory",
      description: "Configure SKUs, process M-Pesa and card checkouts, and sync customer receipts directly into Smart CRM.",
      category: "POS & Operations",
      readTime: "4 min"
    },
    {
      slug: "hosting-manager-guide",
      title: "Managing Domains, SSL & Deployments in Hosting Manager",
      description: "Connect custom business domains, monitor SSL certificates, and track uptime for your web properties.",
      category: "POS & Operations",
      readTime: "3 min"
    },
    {
      slug: "file-management-best-practices",
      title: "File Management Best Practices in Intermaven",
      description: "Organize pitch decks, product catalogs, client deliverables, and brand kits in secure shared workspace folders.",
      category: "File Management",
      readTime: "4 min"
    },
    {
      slug: "understanding-credits-system",
      title: "Understanding the Credit System: A Complete Guide",
      description: "Learn how your 150 Free Beta Credits power AI tools, CRM campaigns, and team workflows with zero risk.",
      category: "Billing & Plans",
      readTime: "5 min"
    },
    {
      slug: "mobile-payments-mpesa-guide",
      title: "M-Pesa Payments: Complete Setup Guide",
      description: "Link M-Pesa mobile money or Visa/Mastercard in Billing for seamless East Africa and US payments.",
      category: "Billing & Plans",
      readTime: "4 min"
    },
    // Music Portal articles (only displayed when Music Portal tab is selected)
    {
      slug: "music-bio-best-practices",
      title: "Writing Compelling Music Bios: Tips from the Pros",
      description: "Craft press-ready artist and producer bios that capture your sound, story, and career milestones.",
      category: "Music Portal",
      readTime: "8 min"
    },
    {
      slug: "epk-builder-101-professional-kits",
      title: "EPK Builder 101: Create Professional Electronic Press Kits in Minutes",
      description: "Publish a shareable Electronic Press Kit with press photos, streaming embeds, and booking contacts.",
      category: "Music Portal",
      readTime: "5 min"
    },
    {
      slug: "sync-licensing-masterclass",
      title: "Sync Licensing Masterclass: Getting Your Music in Film & TV",
      description: "Prepare one-stop master and publishing clearances and pitch catalog tracks to music supervisors.",
      category: "Music Portal",
      readTime: "12 min"
    },
    {
      slug: "distribution-tracker-guide",
      title: "How to Launch a Global Release with Distribution Tracker",
      description: "Submit tracks, auto-generate ISRC/UPC codes, inspect DDEX manifests, and monitor 150+ DSPs in real time.",
      category: "Music Portal",
      readTime: "5 min"
    },
    {
      slug: "tunemavens-new-tools",
      title: "tunemavens.com: New Tools for DJs, Labels & Producers",
      description: "Explore TuneMavens workflows for catalog distribution, DJ pools, split sheets, and direct payouts.",
      category: "Music Portal",
      readTime: "7 min"
    }
  ];

  const selectKbSection = (slug) => {
    setActiveKbSection(slug);
  };

  return (
    <div className="help-page cn" style={{ padding: '40px 0 60px' }}>
      
      {/* Dynamic Tab Switcher */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        marginBottom: '40px',
        borderBottom: '1px solid #1e293b',
        paddingBottom: '16px'
      }}>
        <div style={{
          display: 'flex',
          background: '#0f172a',
          padding: '6px',
          borderRadius: '3px',
          border: '1px solid #1e293b'
        }}>
          <button
            onClick={() => setActiveTab('kb')}
            style={{
              padding: '10px 24px',
              borderRadius: '3px',
              border: 'none',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
              background: activeTab === 'kb' ? '#10b981' : 'transparent',
              color: activeTab === 'kb' ? '#0f172a' : '#94a3b8',
              transition: 'all 0.2s'
            }}
          >
            Knowledge Base
          </button>
          <button
            onClick={() => setActiveTab('support')}
            style={{
              padding: '10px 24px',
              borderRadius: '3px',
              border: 'none',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
              background: activeTab === 'support' ? '#10b981' : 'transparent',
              color: activeTab === 'support' ? '#0f172a' : '#94a3b8',
              transition: 'all 0.2s'
            }}
          >
            Support Desk
          </button>
        </div>
      </div>

      {activeTab === 'kb' ? (
        // ================= KNOWLEDGE BASE TAB =================
        <div>
          <div className="help-header" style={{ marginBottom: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
            <p style={{ color: '#94a3b8', fontSize: '15px', maxWidth: '620px', margin: 0 }}>
              Guides and playbooks for Founders, Merchants, Agencies, Brands &amp; Investors — plus Music Portal docs. Use Get Help or Ask Maven AI anytime.
            </p>
            <AppHelpAiControls appId={highlightedArticle?.appId || 'overview'} persona={user?.persona || 'founder'} />
          </div>

          {highlightedArticle && (
            <div style={{ background: 'rgba(13,17,23,0.9)', border: '1px solid rgba(34,211,238,0.35)', borderRadius: '14px', padding: '24px', marginBottom: '32px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                <FlatIcon name={highlightedArticle.appId} size={36} />
                <div>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#22d3ee', fontWeight: 700 }}>
                    {highlightedArticle.category} · {highlightedArticle.readTime}
                  </div>
                  <h2 style={{ margin: '2px 0 0', fontSize: '20px', color: '#f8fafc' }}>{highlightedArticle.title}</h2>
                </div>
              </div>
              <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '12px' }}>{highlightedArticle.summary}</p>
              <div style={{ whiteSpace: 'pre-line', lineHeight: 1.65, color: '#cbd5e1', fontSize: '14px', background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '10px' }}>
                {highlightedArticle.content}
              </div>
            </div>
          )}

          {/* Section Tabbed Menu */}
          <div
            data-testid="help-section-tabs"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '28px',
              padding: '8px',
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '8px'
            }}
          >
            {[
              { slug: 'all', label: 'All Sections', icon: '📚' },
              { slug: 'ecosystem', label: 'Ecosystem Guides', icon: '✨' },
              ...categories.map((c) => ({ slug: c.slug, label: c.title, icon: c.icon }))
            ].map((tab) => {
              const isActive = activeKbSection === tab.slug;
              return (
                <button
                  key={tab.slug}
                  type="button"
                  onClick={() => selectKbSection(tab.slug)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '4px',
                    border: isActive ? '1px solid #10b981' : '1px solid transparent',
                    background: isActive ? '#10b981' : 'transparent',
                    color: isActive ? '#0f172a' : '#94a3b8',
                    fontSize: '13px',
                    fontWeight: isActive ? 700 : 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Ecosystem App Guides (visible on All or Ecosystem Guides tab; business-focused unless Music Portal is selected) */}
          {(activeKbSection === 'all' || activeKbSection === 'ecosystem') && (
            <div style={{ marginBottom: '36px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '16px', color: '#f0f0f5', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>✨</span>
                <span>Ecosystem App Guides</span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                {HELP_ARTICLES.filter((art) => art.portal !== 'music').map((art) => (
                  <div
                    key={art.slug}
                    style={{
                      background: selectedArticleSlug === art.slug ? 'rgba(34,211,238,0.12)' : '#0f172a',
                      border: selectedArticleSlug === art.slug ? '1px solid #22d3ee' : '1px solid #1e2937',
                      borderRadius: '8px',
                      padding: '18px',
                      minHeight: '148px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '12px',
                      transition: 'border-color 0.2s, background-color 0.2s'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                        <FlatIcon name={art.appId} size={30} />
                        <div>
                          <div style={{ fontSize: '11px', color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{art.category}</div>
                          <Link
                            to={`/help/article/${art.slug}`}
                            style={{ textDecoration: 'none', fontSize: '14px', fontWeight: 700, color: '#f8fafc', marginTop: '4px', lineHeight: 1.4, display: 'block' }}
                          >
                            {art.title}
                          </Link>
                        </div>
                      </div>
                      {art.summary && (
                        <p style={{ color: '#94a3b8', fontSize: '13px', lineHeight: 1.5, margin: '10px 0 0' }}>
                          {art.summary}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748b', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                      <span>{art.readTime || '5 min read'}</span>
                      <Link
                        to={`/help/article/${art.slug}`}
                        style={{ color: '#10b981', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        Read full article →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="help-content">
            {activeKbSection === 'all' && (
              <>
                <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '20px' }}>Help Topics</h2>
                <div
                  className="help-categories"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                    gap: '16px',
                    marginBottom: '40px'
                  }}
                >
                  {categories.map((cat, index) => (
                    <div
                      key={index}
                      className="category-card"
                      onClick={() => selectKbSection(cat.slug)}
                      style={{
                        background: '#1e2937',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        padding: '20px',
                        display: 'flex',
                        gap: '16px',
                        alignItems: 'flex-start',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s, transform 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#10b981';
                        e.currentTarget.style.transform = 'translateY(-2px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#334155';
                        e.currentTarget.style.transform = 'none';
                      }}
                    >
                      <div style={{ fontSize: '28px', lineHeight: 1 }}>{cat.icon}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '16px', marginBottom: '4px' }}>{cat.title}</div>
                        <div style={{ color: '#94a3b8', fontSize: '14px' }}>{cat.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="help-articles-sections" style={{ display: 'grid', gap: '32px', marginBottom: '48px' }}>
              {categories
                .filter((cat) =>
                  activeKbSection === 'all'
                    ? cat.slug !== 'music-portal'
                    : activeKbSection === cat.slug
                )
                .map((cat, idx) => {
                  const articlesInCat = helpArticles.filter((a) => a.category === cat.title);
                  return (
                    <div key={cat.slug || idx} id={cat.slug} style={{ scrollMarginTop: '100px' }}>
                      <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', color: '#f0f0f5' }}>
                        <span>{cat.icon}</span>
                        <span>{cat.title}</span>
                      </h3>
                      {articlesInCat.length === 0 ? (
                        <p style={{ color: '#64748b', fontSize: '14px', fontStyle: 'italic' }}>No articles under this category yet.</p>
                      ) : (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                            gap: '16px'
                          }}
                        >
                          {articlesInCat.map((art, aIdx) => (
                            <div
                              key={aIdx}
                              style={{
                                background: '#0f172a',
                                border: '1px solid #1e2937',
                                borderRadius: '8px',
                                padding: '18px',
                                minHeight: '148px',
                                color: 'inherit',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: '12px',
                                transition: 'border-color 0.2s, background-color 0.2s'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = '#10b981';
                                e.currentTarget.style.backgroundColor = '#1e2937';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = '#1e2937';
                                e.currentTarget.style.backgroundColor = '#0f172a';
                              }}
                            >
                              <div>
                                <Link
                                  to={`/help/article/${art.slug}`}
                                  style={{ textDecoration: 'none', fontWeight: 700, fontSize: '14px', color: '#e2e8f0', lineHeight: '1.45', display: 'block' }}
                                >
                                  {art.title}
                                </Link>
                                {art.description && (
                                  <p style={{ color: '#94a3b8', fontSize: '13px', lineHeight: 1.5, margin: '8px 0 0' }}>
                                    {art.description}
                                  </p>
                                )}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748b', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                <span>{cat.title} · {art.readTime} read</span>
                                <Link
                                  to={`/help/article/${art.slug}`}
                                  style={{ color: '#10b981', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                >
                                  Read full article →
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <div style={{ 
              background: '#1e2937', 
              border: '1px solid #334155', 
              borderRadius: '3px', 
              padding: '28px',
              maxWidth: '720px'
            }}>
              <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '12px' }}>Still need help?</h3>
              <p style={{ color: '#94a3b8', marginBottom: '16px' }}>
                Submit a support ticket and chat with our AI assistant or service agents.
              </p>
              <button 
                onClick={() => setActiveTab('support')}
                style={{
                  background: '#10b981',
                  color: '#0f172a',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '3px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-block'
                }}
              >
                Go to Support Desk →
              </button>
            </div>
          </div>
        </div>
      ) : (
        // ================= SUPPORT DESK TAB (DASHBOARD) =================
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px' }}>
          
          <div style={{ display: 'flex', gap: '32px', flexWrap: 'wrap', alignItems: 'stretch' }}>
            
            {/* Sidebar: Track Tickets List */}
            <div style={{
              flex: '1 1 300px',
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '3px',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '750px',
              overflow: 'hidden'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#fff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <LifeBuoy size={18} color="#10b981" />
                <span>Your Tickets</span>
              </h3>

              {!isTrackerLoaded ? (
                <div style={{ display: 'grid', gap: '12px' }}>
                  <p style={{ fontSize: '13px', color: '#94a3b8' }}>
                    Enter your email or phone to load and track your active support tickets.
                  </p>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Email Address</label>
                    <input 
                      type="email" 
                      value={trackerEmail}
                      onChange={(e) => setTrackerEmail(e.target.value)}
                      placeholder="e.g. creative@intermaven.com"
                      style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                    />
                  </div>
                  <div style={{ textAlign: 'center', margin: '4px 0', fontSize: '11px', color: '#64748b' }}>— OR —</div>
                  <div style={{ marginBottom: '12px' }}>
                    <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>Phone Number</label>
                    <input 
                      type="tel" 
                      value={trackerPhone}
                      onChange={(e) => setTrackerPhone(e.target.value)}
                      placeholder="e.g. +254712345678"
                      style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                    />
                  </div>
                  <button
                    onClick={() => loadTickets()}
                    disabled={loading}
                    style={{
                      background: '#10b981', color: '#0f172a', border: 'none', padding: '10px', borderRadius: '3px', fontWeight: 600, cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px'
                    }}
                  >
                    {loading ? 'Searching...' : 'Load Ticket History'}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <button 
                      onClick={() => setSelectedTicket(null)}
                      style={{ background: 'transparent', border: 'none', color: '#10b981', fontWeight: 600, fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <SupportIcon size={12} /> Submit New Ticket
                    </button>
                    <button 
                      onClick={() => loadTickets()}
                      style={{ background: 'transparent', border: 'none', color: '#64748b', fontSize: '12px', cursor: 'pointer' }}
                    >
                      Refresh
                    </button>
                  </div>

                  <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gap: '10px', paddingRight: '4px' }}>
                    {userTickets.length === 0 ? (
                      <p style={{ color: '#64748b', fontSize: '13px', fontStyle: 'italic', textAlign: 'center', margin: '20px 0' }}>No tickets found.</p>
                    ) : (
                      userTickets.map((t) => (
                        <div 
                          key={t.ticket_id}
                          onClick={() => setSelectedTicket(t)}
                          style={{
                            background: selectedTicket?.ticket_id === t.ticket_id ? '#1e293b' : '#08090d',
                            border: '1px solid',
                            borderColor: selectedTicket?.ticket_id === t.ticket_id ? '#10b981' : '#1e293b',
                            borderRadius: '3px',
                            padding: '12px',
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '11px' }}>
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#94a3b8' }}>{t.ticket_id}</span>
                            <span style={{ 
                              color: t.status === 'resolved' ? '#10b981' : t.status === 'in_progress' ? '#3b82f6' : '#ef4444',
                              fontWeight: 700, textTransform: 'uppercase', fontSize: '10px'
                            }}>
                              {t.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div style={{ fontWeight: 600, fontSize: '13px', color: '#fff', marginBottom: '4px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                            {t.subject}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
                            <span>{t.category}</span>
                            <span>{t.created_at ? new Date(t.created_at).toLocaleDateString() : ''}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    onClick={() => {
                      setIsTrackerLoaded(false);
                      setSelectedTicket(null);
                    }}
                    style={{
                      background: 'transparent', border: '1px solid #1e293b', color: '#94a3b8', padding: '8px', borderRadius: '3px', fontSize: '12px', cursor: 'pointer', marginTop: '16px'
                    }}
                  >
                    Change Email/Phone
                  </button>
                </div>
              )}
            </div>

            {/* Main Area: Submission Form or Selected Ticket Conversation */}
            <div style={{
              flex: '2 2 500px',
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '3px',
              padding: '32px',
              minHeight: '600px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}>
              {selectedTicket ? (
                // ================= TICKET CONVERSATION VIEW =================
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', flex: 1 }}>
                  <div>
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #1e293b', paddingBottom: '16px', marginBottom: '20px' }}>
                      <div>
                        <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#10b981', letterSpacing: '0.05em' }}>
                          Category: {selectedTicket.category}
                        </span>
                        <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#fff', marginTop: '4px' }}>
                          {selectedTicket.subject}
                        </h2>
                        <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                          <span>ID: {selectedTicket.ticket_id}</span>
                          <span>•</span>
                          <span>Opened: {new Date(selectedTicket.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      
                      {selectedTicket.status !== 'resolved' && (
                        <button
                          onClick={() => handleResolveTicket(selectedTicket.ticket_id)}
                          style={{
                            background: '#ef4444', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '3px', fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                          }}
                        >
                          Mark as Resolved
                        </button>
                      )}
                    </div>

                    {/* Messages list */}
                    <div style={{ display: 'grid', gap: '16px', marginBottom: '24px', maxHeight: '420px', overflowY: 'auto', paddingRight: '8px' }}>
                      {selectedTicket.messages.map((m, idx) => {
                        const isUser = m.sender === 'user';
                        const isAi = m.sender === 'ai';
                        const displayName = isUser ? (selectedTicket.client_name || 'You') : isAi ? 'Maven (AI Support Helper)' : 'Intermaven Agent';
                        
                        return (
                          <div 
                            key={idx}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: isUser ? 'flex-end' : 'flex-start',
                              width: '100%'
                            }}
                          >
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px', fontSize: '11px', color: '#64748b' }}>
                              <span>{displayName}</span>
                              {m.sender === 'admin' && <span style={{ background: '#ef4444', color: '#fff', padding: '1px 4px', borderRadius: '3px', fontSize: '8px', fontWeight: 700 }}>Admin</span>}
                              {isAi && <span style={{ background: '#10b981', color: '#0f172a', padding: '1px 4px', borderRadius: '3px', fontSize: '8px', fontWeight: 700 }}>AI Helper</span>}
                            </div>
                            
                            <div style={{
                              background: isUser ? '#10b981' : isAi ? '#1e293b' : '#334155',
                              color: isUser ? '#0f172a' : '#fff',
                              border: isAi ? '1px solid #334155' : 'none',
                              borderRadius: '3px',
                              padding: '12px 16px',
                              maxWidth: '80%',
                              fontSize: '14px',
                              lineHeight: 1.5,
                              whiteSpace: 'pre-wrap'
                            }}>
                              {m.message}
                            </div>
                            <span style={{ fontSize: '9px', color: '#64748b', marginTop: '4px' }}>
                              {m.timestamp ? new Date(m.timestamp).toLocaleTimeString() : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reply Input */}
                  {selectedTicket.status !== 'resolved' ? (
                    <form onSubmit={handleSendReply} style={{ borderTop: '1px solid #1e293b', paddingTop: '16px', display: 'flex', gap: '12px' }}>
                      <input 
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Type a follow-up message..."
                        style={{
                          flex: 1, padding: '12px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none'
                        }}
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyText.trim()}
                        style={{
                          background: replyText.trim() ? '#10b981' : '#334155',
                          color: replyText.trim() ? '#0f172a' : '#64748b',
                          border: 'none',
                          padding: '12px 20px',
                          borderRadius: '3px',
                          fontWeight: 600,
                          cursor: replyText.trim() ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <Send size={14} /> Send
                      </button>
                    </form>
                  ) : (
                    <div style={{ borderTop: '1px solid #1e293b', paddingTop: '16px', textAlign: 'center', color: '#64748b', fontSize: '13px', fontStyle: 'italic' }}>
                      This ticket is resolved. Conversations are archived and posted on the community forum.
                    </div>
                  )}
                </div>
              ) : ticketResult ? (
                // ================= TICKET CREATED SUCCESS VIEW =================
                <div style={{ textAlign: 'center', padding: '40px 0', display: 'grid', gap: '20px' }}>
                  <div style={{
                    width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto'
                  }}>
                    <CheckCircle2 size={36} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#fff' }}>Support Ticket Created!</h2>
                    <p style={{ fontSize: '14px', color: '#94a3b8', marginTop: '6px' }}>
                      Your ticket reference is: <strong style={{ fontFamily: 'monospace', color: '#fff' }}>{ticketResult.ticketId}</strong>
                    </p>
                  </div>

                  <div style={{
                    background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', padding: '20px', textAlign: 'left'
                  }}>
                    <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#10b981', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <SupportIcon size={14} />
                      Maven (AI Support Helper) says:
                    </h4>
                    <p style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: 0 }}>
                      {ticketResult.aiResponse}
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '12px' }}>
                    <button
                      onClick={() => setTicketResult(null)}
                      style={{
                        background: '#10b981', color: '#0f172a', border: 'none', padding: '10px 20px', borderRadius: '3px', fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      Submit Another Ticket
                    </button>
                    <button
                      onClick={() => {
                        // find the ticket in local list and select it
                        const matched = userTickets.find(t => t.ticket_id === ticketResult.ticketId);
                        if (matched) {
                          setSelectedTicket(matched);
                        } else {
                          // refresh list
                          loadTickets().then(() => {
                            const refMatched = userTickets.find(t => t.ticket_id === ticketResult.ticketId);
                            if (refMatched) setSelectedTicket(refMatched);
                          });
                        }
                        setTicketResult(null);
                      }}
                      style={{
                        background: 'transparent', border: '1px solid #1e293b', color: '#cbd5e1', padding: '10px 20px', borderRadius: '3px', fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      View Ticket Thread
                    </button>
                  </div>
                </div>
              ) : (
                // ================= TICKET SUBMISSION FORM =================
                <form onSubmit={handleSubmitTicket} style={{ display: 'grid', gap: '18px' }}>
                  <div>
                    <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#fff', textAlign: 'center' }}>Submit a Support Ticket</h2>
                    <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', textAlign: 'center' }}>
                      Fill out your concern and our support agents and AI helper will assist you shortly.
                    </p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Your Name *</label>
                      <input 
                        type="text" 
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Fatuma Mwangi"
                        style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Preferred Contact Channel</label>
                      <select
                        value={formData.preferred_channel}
                        onChange={(e) => setFormData({ ...formData, preferred_channel: e.target.value })}
                        style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                      >
                        <option value="email">Email</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="sms">SMS</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Email Address *</label>
                      <input 
                        type="email" 
                        required={formData.preferred_channel === 'email'}
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="e.g. user@intermaven.com"
                        style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Phone Number *</label>
                      <input 
                        type="tel" 
                        required={formData.preferred_channel !== 'email'}
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="e.g. +254712345678"
                        style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Issue Category *</label>
                      <select
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                      >
                        <option value="general">General Support / Others</option>
                        <option value="billing">Billing & Subscriptions</option>
                        <option value="technical">Technical Bug / Issue</option>
                        <option value="ai-tools">AI Tools Help</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Subject *</label>
                      <input 
                        type="text" 
                        required
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        placeholder="e.g. Invoice credit missing or EPK error"
                        style={{ width: '100%', padding: '10px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>Describe the Issue *</label>
                    <textarea 
                      required
                      rows={4}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Explain details of the workmanship error, payment details, or error messages..."
                      style={{ width: '100%', padding: '12px', background: '#08090d', border: '1px solid #1e293b', borderRadius: '3px', color: '#fff', fontSize: '14px', outline: 'none', resize: 'vertical' }}
                    />
                  </div>

                  {/* Photo Attachments */}
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <label style={{ display: 'block', fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Attach Photo Evidence (Max 3)</label>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <label style={{
                        display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', border: '1px dashed #334155', borderRadius: '3px', cursor: 'pointer', color: '#94a3b8', fontSize: '12px', fontWeight: 600
                      }}>
                        <Upload size={14} />
                        Select Images
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={handleFileChange}
                          style={{ display: 'none' }}
                        />
                      </label>
                      <span style={{ fontSize: '10px', color: '#64748b' }}>Provide photos to support your inquiry. Under 5MB each.</span>
                    </div>

                    {attachments.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginTop: '8px' }}>
                        {attachments.map((item, idx) => (
                          <div key={idx} style={{ position: 'relative', display: 'flex', gap: '8px', background: '#08090d', border: '1px solid #1e293b', padding: '8px', borderRadius: '3px', alignItems: 'center' }}>
                            <img src={item.data} alt="preview" style={{ width: '36px', height: '36px', borderRadius: '3px', objectFit: 'cover' }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: '10px', color: '#fff', margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{item.name}</p>
                              <p style={{ fontSize: '8px', color: '#64748b', margin: 0 }}>{item.size}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeAttachment(idx)}
                              style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      background: '#10b981', color: '#0f172a', border: 'none', padding: '12px', borderRadius: '3px', fontWeight: 700, cursor: 'pointer', width: '100%', marginTop: '12px'
                    }}
                  >
                    {submitting ? 'Submitting Ticket...' : 'Submit Support Request'}
                  </button>
                </form>
              )}
            </div>

          </div>
          
        </div>
      )}

    </div>
  );
};

export default HelpPage;