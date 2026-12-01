import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Sparkles, CreditCard, ShieldCheck, ArrowUpRight, Sliders, CheckCircle2 } from 'lucide-react';
import { useRegion } from '../../RegionContext';
import { useCms, CmsText } from '../../cms/CmsContext';

const NETWORK_PLATFORMS = [
  {
    name: 'TuneMavens',
    url: 'https://tunemavens.com',
    role: 'Music Distribution, Rights & Label Operations',
    desc: '181+ DSP distribution tracking, DDEX 3.8 release readiness, Split Cascade royalty ledgers, hosted EPKs, and live-synced Smart CRM.',
  },
  {
    name: 'TuneStream',
    url: 'https://tunestream.co',
    role: 'Streaming & Audience Discovery',
    desc: 'Direct-to-listener streaming and creator discovery connected directly to your unified artist profile and promotional campaigns.',
  },
  {
    name: 'SyncMavens',
    url: 'https://syncmavens.com',
    role: 'Sync Licensing & Commercial Placements',
    desc: 'Connecting independent catalogs with film, TV, advertising agencies, and global brand supervisors for high-yield sync opportunities.',
  },
];

// Expanded AboutPage with full-container layout, network ecosystem, no-subscription model & tech highlights
const AboutPage = () => {
  const { contactPhone, isWestern } = useRegion() || {};
  const phoneLabel = useCms('about.phone_label', isWestern ? 'PHONE' : 'WHATSAPP');
  const phone = useCms('footer.contact.phone', contactPhone || '+254 700 000 000');
  const businessHours = useCms('about.business_hours', isWestern ? 'Mon–Fri, 9am–5pm ET' : 'Mon–Fri, 9am–5pm EAT');
  const basedIn = useCms('about.based_in', isWestern ? 'Atlanta, USA · Nairobi, Kenya' : 'Nairobi, Kenya');

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitted(false);

    if (!formName.trim() || !formEmail.trim() || !formMessage.trim()) {
      setFormError('Please fill in your name, email address, and message.');
      return;
    }

    setSubmitting(true);
    try {
      const API_URL =
        process.env.REACT_APP_BACKEND_URL ||
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
          ? 'http://localhost:8005'
          : '');
      const res = await fetch(`${API_URL}/api/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName.trim(),
          email: formEmail.trim(),
          message: formMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || 'Unable to send your message. Please try again.');
      }
      setSubmitted(true);
      setFormName('');
      setFormEmail('');
      setFormMessage('');
    } catch (err) {
      setFormError(err.message || 'Unable to send your message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="about-page cn">
      <div className="about-content">
        {/* Intro */}
        <section className="about-intro">
          <div className="sl2">About Intermaven</div>
          <CmsText
            keyName="about.description"
            fallback="Intermaven is the complete creative and business operating system for musicians, creators, and entrepreneurs. We combine state-of-the-art AI tools, Smart CRM & Reachout, professional EPK & brand builders, invoicing, and a connected music ecosystem in one easy-to-use platform."
            as="p"
            className="about-lead"
          />
        </section>

        {/* Our Story */}
        <section className="about-section">
          <CmsText
            keyName="about.story_title"
            fallback="Our Story"
            as="h2"
            className="about-heading"
          />
          <div className="about-story-grid">
            <CmsText
              keyName="about.story_body_1"
              fallback="We built Intermaven because creators and entrepreneurs deserve world-class tools designed for how they actually work — from mobile-first workflows and native M-Pesa & global card payments to direct access to international markets."
              as="p"
              className="about-body"
            />
            <CmsText
              keyName="about.story_body_2"
              fallback="What started as an EPK builder in 2024 has grown into a full operating system used by independent artists, DJs, labels, managers, and SMEs across Africa and the diaspora — all powered by one account and one shared credit wallet."
              as="p"
              className="about-body"
            />
          </div>
        </section>

        {/* Core Pillars: No Subscriptions + Best-in-Breed Tech + Easy to Use */}
        <section className="about-section">
          <div className="sl2">Why Intermaven</div>
          <h2 className="about-heading">Built Different: Zero Subscriptions, Best-in-Breed Tech</h2>
          <div className="about-pillars-grid">
            <div className="about-pillar-card">
              <div className="about-pillar-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
                <CreditCard size={22} />
              </div>
              <h3>No-Subscription Model</h3>
              <p>
                No monthly lock-ins, no wasted seats, and no surprise renewals. Start free with Beta credits and top up only when you need more — pay-as-you-go via M-Pesa, Pesapal, Stripe, or card, with credits that work across our entire network.
              </p>
            </div>

            <div className="about-pillar-card">
              <div className="about-pillar-icon" style={{ background: 'rgba(124, 111, 247, 0.14)', color: '#c084fc' }}>
                <Sparkles size={22} />
              </div>
              <h3>State-of-the-Art, Best-in-Breed Tech</h3>
              <p>
                Powered by leading-edge AI models, multi-provider intelligent routing, real-time MongoDB synchronization, DDEX 3.8 release readiness, and OIDC/PKCE single sign-on — delivering agency-grade output in seconds.
              </p>
            </div>

            <div className="about-pillar-card">
              <div className="about-pillar-icon" style={{ background: 'rgba(34, 211, 238, 0.12)', color: '#22d3ee' }}>
                <Sliders size={22} />
              </div>
              <h3>Effortless, Easy-to-Use Solutions</h3>
              <p>
                Complex workflows distilled into guided 3-step wizards, one-click persona playbooks, and instant copy-or-schedule exports. Whether you are launching a brand kit, pitching sync supervisors, or running email outreach, there is zero learning curve.
              </p>
            </div>
          </div>
        </section>

        {/* Connected Network: TuneMavens, TuneStream, SyncMavens */}
        <section className="about-section">
          <div className="sl2">Our Connected Network</div>
          <h2 className="about-heading">One Login &amp; Shared Credit Wallet Across Four Platforms</h2>
          <p className="about-network-sub">
            Intermaven is part of a tightly integrated creative and business network alongside <strong>TuneMavens</strong>, <strong>TuneStream</strong>, and <strong>SyncMavens</strong>. Sign in once with unified SSO and spend your credits seamlessly wherever your work takes you.
          </p>

          <div className="about-network-grid">
            {NETWORK_PLATFORMS.map((platform) => (
              <a
                key={platform.name}
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="about-network-card"
              >
                <div className="about-network-card-top">
                  <span className="about-network-name">{platform.name}</span>
                  <ArrowUpRight size={16} className="about-network-arrow" />
                </div>
                <div className="about-network-role">{platform.role}</div>
                <p className="about-network-desc">{platform.desc}</p>
              </a>
            ))}
          </div>

          <div className="about-sso-banner">
            <div className="about-sso-banner-icon">
              <Layers size={20} />
            </div>
            <div style={{ flex: 1 }}>
              <strong>Unified Identity &amp; Credit System:</strong> Your account, active persona, Smart CRM contacts, and credit balance stay synchronized across Intermaven, TuneMavens, TuneStream, and SyncMavens automatically.
            </div>
            <Link to="/pricing" className="about-sso-link">
              View Credits &amp; Pricing →
            </Link>
          </div>
        </section>

        {/* Contact Section */}
        <section className="about-section contact-section">
          <h2 className="about-heading">Send Us a Message</h2>
          <p className="about-contact-sub">
            Have questions, feedback, or partnership ideas? We&apos;d love to hear from you.
          </p>

          <div className="about-contact-grid">
            {/* Form */}
            <form className="contact-form" onSubmit={handleContactSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>Full Name</label>
                <input
                  type="text"
                  placeholder="Aisha Okoro"
                  className="about-input"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>Email Address</label>
                <input
                  type="email"
                  placeholder="you@artist.com"
                  className="about-input"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>Message</label>
                <textarea
                  placeholder="Tell us how we can help..."
                  rows="5"
                  className="about-input"
                  style={{ resize: 'vertical' }}
                  value={formMessage}
                  onChange={(e) => setFormMessage(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>
              {formError && (
                <div style={{ color: '#f87171', fontSize: '13px' }}>{formError}</div>
              )}
              {submitted && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#10b981', fontSize: '13.5px', fontWeight: 600 }}>
                  <CheckCircle2 size={16} /> Message received! Our team will get back to you shortly.
                </div>
              )}
              <button
                type="submit"
                className="about-submit-btn"
                disabled={submitting}
                style={{ opacity: submitting ? 0.7 : 1 }}
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>

            {/* Contact info cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="about-info-card">
                <CmsText keyName="about.email_label" fallback="EMAIL US" className="about-info-label" as="div" />
                <CmsText keyName="about.email" fallback="hello@intermaven.io" className="about-info-val" as="div" />
              </div>
              <div className="about-info-card">
                <div className="about-info-label">{phoneLabel}</div>
                <div className="about-info-val">{phone}</div>
                <div className="about-info-sub">{businessHours}</div>
              </div>
              <div className="about-info-card">
                <div className="about-info-label">BASED IN</div>
                <div className="about-info-val">{basedIn}</div>
              </div>
              <div className="about-info-card">
                <div className="about-info-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={14} color="#10b981" /> NETWORK ACCESS
                </div>
                <div className="about-info-sub" style={{ marginTop: '4px' }}>
                  One account across Intermaven, TuneMavens, TuneStream &amp; SyncMavens
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AboutPage;