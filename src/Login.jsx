import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/';
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function quickDemo(demoEmail) {
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, 'Demo@123');
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/logo.png" alt="Futureace" style={{ height: 60, maxWidth: '100%', objectFit: 'contain', marginBottom: 12 }} />
          <h1>PDCA</h1>
          <p>Organizational Meeting &amp; Task Intelligence</p>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Work Email</label>
            <input
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@pdca.local"
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: 8 }}>
            1-CLICK DEMO LOGIN (after running npm run seed)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={submitting} onClick={() => quickDemo('admin@pdca.local')}>
              Demo Admin
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={submitting} onClick={() => quickDemo('head@pdca.local')}>
              Demo Dept Head
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={submitting} onClick={() => quickDemo('employee@pdca.local')}>
              Demo Employee
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={submitting} onClick={() => quickDemo('reviewer@pdca.local')}>
              Demo Reviewer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
