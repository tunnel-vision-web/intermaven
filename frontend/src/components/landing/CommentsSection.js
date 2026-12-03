import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { useAuth, useToast, api } from '../../App';

function formatCommentDate(iso) {
  if (!iso) return 'Just now';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

export default function CommentsSection({ targetType = 'article', slug, initialComments = [] }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [comments, setComments] = useState(initialComments);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    api.get('/api/comments', { params: { target_type: targetType, slug } })
      .then((res) => {
        if (!active) return;
        const fetched = Array.isArray(res.data?.comments) ? res.data.comments : [];
        setComments([...initialComments, ...fetched]);
      })
      .catch(() => {
        if (active) setComments(initialComments);
      });
    return () => { active = false; };
  }, [targetType, slug]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Sign In Required', 'Please sign in or register to post a comment.', 'info');
      return;
    }
    const text = commentText.trim();
    if (!text) return;
    setSubmitting(true);
    try {
      const res = await api.post('/api/comments', {
        target_type: targetType,
        slug,
        text
      });
      if (res.data?.comment) {
        setComments((prev) => [...prev, res.data.comment]);
        setCommentText('');
        addToast('Comment Posted', 'Your comment has been added.', 'success');
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to post comment. Please try again.';
      addToast('Error', msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="comments-section"
      style={{
        background: '#0f1117',
        border: '1px solid #1e2937',
        borderRadius: '12px',
        padding: '28px',
        marginTop: '32px',
        marginBottom: '32px'
      }}
    >
      <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#fff', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MessageSquare size={20} color="#10b981" />
        <span>Comments ({comments.length})</span>
      </h3>

      {comments.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '20px' }}>
          No comments yet. Be the first registered member to share your thoughts.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '14px', marginBottom: '24px' }}>
          {comments.map((c, i) => (
            <div
              key={c.id || i}
              style={{
                background: '#08090d',
                border: '1px solid #1e2937',
                borderRadius: '8px',
                padding: '16px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '13px', color: '#64748b' }}>
                <span style={{ fontWeight: 600, color: '#e2e8f0' }}>
                  {c.author}
                  {c.author_role ? (
                    <span style={{ marginLeft: '8px', fontSize: '11px', color: '#10b981', fontWeight: 500, textTransform: 'capitalize' }}>
                      {c.author_role}
                    </span>
                  ) : null}
                </span>
                <span>{c.date || formatCommentDate(c.created_at)}</span>
              </div>
              <p style={{ color: '#cbd5e1', fontSize: '14px', margin: 0, lineHeight: 1.55 }}>{c.text}</p>
            </div>
          ))}
        </div>
      )}

      {user ? (
        <form onSubmit={handleSubmit} style={{ borderTop: '1px solid #1e2937', paddingTop: '20px' }} data-testid="comment-form">
          <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#e2e8f0', marginBottom: '10px' }}>
            Join the discussion as {user.first_name || user.email}
          </h4>
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write a comment..."
            maxLength={2000}
            style={{
              width: '100%',
              minHeight: '84px',
              background: '#08090d',
              border: '1px solid #1e2937',
              borderRadius: '6px',
              padding: '12px',
              color: '#fff',
              fontSize: '14px',
              resize: 'vertical',
              outline: 'none',
              marginBottom: '12px',
              boxSizing: 'border-box'
            }}
          />
          <button
            type="submit"
            disabled={!commentText.trim() || submitting}
            style={{
              background: commentText.trim() && !submitting ? '#10b981' : '#334155',
              color: commentText.trim() && !submitting ? '#0f172a' : '#64748b',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: commentText.trim() && !submitting ? 'pointer' : 'not-allowed',
              transition: '0.15s'
            }}
          >
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </form>
      ) : (
        <div
          data-testid="comment-auth-prompt"
          style={{
            borderTop: '1px solid #1e2937',
            paddingTop: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <span style={{ color: '#94a3b8', fontSize: '14px' }}>
            Sign in or create a free account to post a comment.
          </span>
          <Link
            to="/auth"
            style={{
              background: '#10b981',
              color: '#0f172a',
              textDecoration: 'none',
              padding: '9px 18px',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '13px'
            }}
          >
            Sign In / Register
          </Link>
        </div>
      )}
    </div>
  );
}
