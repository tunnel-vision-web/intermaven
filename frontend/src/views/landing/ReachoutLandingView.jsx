import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { api, useToast } from '../../App';
import { CheckCircle2, Calendar, Sparkles, Mail, ShieldCheck, ArrowRight } from 'lucide-react';

export default function ReachoutLandingView() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const toast = useToast() || {};
  const addToast = (msg, type = 'info') => {
    if (typeof toast.addToast === 'function') toast.addToast(msg, type);
  };

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const [rsvpForm, setRsvpForm] = useState({ name: '', email: '' });
  const [rsvpConfirmed, setRsvpConfirmed] = useState(false);
  const [onboardConfirmed, setOnboardConfirmed] = useState(false);

  const [prefs, setPrefs] = useState({
    event_invites: true,
    persona_onboarding_updates: true,
    product_service_announcements: true,
    weekly_digest: false,
    frequency: 'important_only',
    unsubscribed_all: false,
  });
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    let active = true;
    const resolve = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/crm/reachout/resolve/${token}`, {
          params: {
            email: searchParams.get('email') || undefined,
            name: searchParams.get('name') || undefined,
            role: searchParams.get('role') || undefined,
            event_id: searchParams.get('event_id') || undefined,
            promo: searchParams.get('promo') || undefined,
          },
        });
        if (!active) return;
        setData(res.data);
        setRsvpForm({
          name: res.data?.recipient?.name || '',
          email: res.data?.recipient?.email || '',
        });
        setRsvpConfirmed(Boolean(res.data?.rsvped));
        setOnboardConfirmed(Boolean(res.data?.onboarded));

        if (res.data?.recipient?.email) {
          api.get('/api/crm/communication-preferences', {
            params: { email: res.data.recipient.email },
          }).then((pr) => {
            if (active && pr.data?.preferences) {
              setPrefs((prev) => ({ ...prev, ...pr.data.preferences }));
            }
          }).catch(() => {});
        }
      } catch (err) {
        if (active) setError(err.response?.data?.detail || 'Reachout link not found or expired.');
      } finally {
        if (active) setLoading(false);
      }
    };
    resolve();
    return () => { active = false; };
  }, [token, searchParams]);

  const handleRsvpSubmit = async (e) => {
    e.preventDefault();
    if (!data?.event?.id) return;
    try {
      await api.post('/api/crm/reachout/rsvp', {
        reachout_token: token,
        event_id: data.event.id,
        name: rsvpForm.name,
        email: rsvpForm.email,
        ref_code: data.affiliate?.ref_code,
      });
      setRsvpConfirmed(true);
      addToast('RSVP confirmed!', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not confirm RSVP', 'error');
    }
  };

  const handleOnboard = async () => {
    try {
      await api.post('/api/crm/reachout/onboard', {
        reachout_token: token,
        name: rsvpForm.name || 'Creator',
        email: rsvpForm.email || 'guest@example.com',
        role: data?.target_persona || 'creator',
        ref_code: data?.affiliate?.ref_code,
      });
      setOnboardConfirmed(true);
      addToast('Profile preferences & onboarding recorded!', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not record onboarding', 'error');
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    if (!rsvpForm.email) return;
    try {
      await api.post('/api/crm/communication-preferences', {
        email: rsvpForm.email,
        reachout_token: token,
        ...prefs,
      });
      setPrefsSaved(true);
      addToast('Communication preferences updated.', 'success');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to update preferences', 'error');
    }
  };

  if (loading) {
    return (
      <div className="reachout-landing-shell">
        <div className="reachout-landing-card">Resolving your invitation...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="reachout-landing-shell">
        <div className="reachout-landing-card">
          <h2>Invitation Unavailable</h2>
          <p className="reachout-muted">{error}</p>
          <Link to="/" className="reachout-btn-primary">Return Home</Link>
        </div>
      </div>
    );
  }

  const ev = data.event;
  const intro = data.platform_intro || {};

  return (
    <div className="reachout-landing-shell">
      <div className="reachout-landing-card">
        <div className="reachout-landing-badge">
          <Sparkles size={14} /> Invited by {data.affiliate?.name || 'Intermaven Partner'} ({data.affiliate?.ref_code || 'TM-ADMIN'})
        </div>

        <h1>{intro.headline || 'Welcome to Intermaven & TuneMavens'}</h1>
        <p className="reachout-muted">{intro.subtitle}</p>

        {ev && (
          <div className="reachout-inline-box" style={{ marginTop: 18 }}>
            <div className="reachout-event-preview-strip">
              {ev.image_url && <img src={ev.image_url} alt={ev.title} />}
              <div>
                <h3><Calendar size={16} /> {ev.title}</h3>
                <p className="reachout-muted">{ev.date_display || ev.date} • {ev.venue}</p>
              </div>
            </div>

            {rsvpConfirmed ? (
              <div className="reachout-check-item" style={{ marginTop: 12 }}>
                <CheckCircle2 size={16} color="#10b981" /> Your RSVP is confirmed!
              </div>
            ) : (
              <form onSubmit={handleRsvpSubmit} className="crm-form-row-2" style={{ marginTop: 12 }}>
                <input
                  type="text"
                  placeholder="Your Name"
                  value={rsvpForm.name}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, name: e.target.value })}
                  required
                />
                <input
                  type="email"
                  placeholder="Your Email"
                  value={rsvpForm.email}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, email: e.target.value })}
                  required
                />
                <button type="submit" className="reachout-btn-emerald">
                  RSVP Now (Reserve Spot)
                </button>
                {ev.payment_mode !== 'free_rsvp' && (
                  <Link to={`/events?event=${ev.id}`} className="reachout-btn-primary">
                    Buy Ticket Now <ArrowRight size={14} />
                  </Link>
                )}
              </form>
            )}
          </div>
        )}

        <div className="reachout-inline-box" style={{ marginTop: 18 }}>
          <h3>Activate Your {data.persona_playbook?.label || 'Creator'} Workspace</h3>
          <ul className="reachout-highlights-list">
            {(intro.highlights || []).map((h, i) => <li key={i}>{h}</li>)}
          </ul>
          <div className="reachout-inline-actions">
            {onboardConfirmed ? (
              <span className="reachout-check-item"><CheckCircle2 size={15} color="#10b981" /> Onboarding Confirmed</span>
            ) : (
              <button type="button" className="reachout-btn-primary" onClick={handleOnboard}>
                Complete 1-Click Onboarding <ArrowRight size={14} />
              </button>
            )}
            <Link to="/auth" className="reachout-btn-secondary">Open Dashboard</Link>
          </div>
        </div>

        <form onSubmit={handleSavePrefs} className="reachout-inline-box" style={{ marginTop: 18 }}>
          <h4><Mail size={14} /> Communication Preferences ({rsvpForm.email || 'Guest'})</h4>
          <div className="reachout-toggles-row">
            <label className="reachout-checkbox">
              <input
                type="checkbox"
                checked={prefs.event_invites}
                onChange={(e) => setPrefs({ ...prefs, event_invites: e.target.checked })}
              />
              Event Invites
            </label>
            <label className="reachout-checkbox">
              <input
                type="checkbox"
                checked={prefs.persona_onboarding_updates}
                onChange={(e) => setPrefs({ ...prefs, persona_onboarding_updates: e.target.checked })}
              />
              Persona Updates
            </label>
            <label className="reachout-checkbox">
              <input
                type="checkbox"
                checked={prefs.unsubscribed_all}
                onChange={(e) => setPrefs({ ...prefs, unsubscribed_all: e.target.checked })}
              />
              Unsubscribe All
            </label>
          </div>
          <div className="reachout-inline-actions">
            <button type="submit" className="reachout-btn-ghost">
              <ShieldCheck size={14} /> Save Preferences
            </button>
            {prefsSaved && <span className="reachout-muted-sm">Preferences saved!</span>}
          </div>
        </form>
      </div>
    </div>
  );
}
