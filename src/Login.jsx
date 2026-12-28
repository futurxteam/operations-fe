import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

export default function Login() {
  const { login, bootstrapOrganization } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgForm, setOrgForm] = useState({
    organizationName: '',
    organizationCode: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
  });

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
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
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBootstrap(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await bootstrapOrganization(orgForm);
      navigate('/');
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
          <img src="/logo.png" alt="Futureace" style={{ height: 42, objectFit: 'contain', marginBottom: 10 }} />
          <h1>PDCA</h1>
          <p>Organizational Meeting &amp; Task Intelligence</p>
        </div>

        <div className="tabs" style={{ justifyContent: 'center' }}>
          <button className={`tab-btn ${mode === 'login' ? 'active' : ''}`} onClick={() => setMode('login')}>
            Sign In
          </button>
          <button className={`tab-btn ${mode === 'bootstrap' ? 'active' : ''}`} onClick={() => setMode('bootstrap')}>
            Setup Organization
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {mode === 'login' ? (
          <>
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
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickDemo('admin@pdca.local')}>
                  Demo Admin
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickDemo('head@pdca.local')}>
                  Demo Dept Head
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickDemo('employee@pdca.local')}>
                  Demo Employee
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickDemo('reviewer@pdca.local')}>
                  Demo Reviewer
                </button>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleBootstrap}>
            <div className="form-group">
              <label>Organization Name</label>
              <input className="form-control" value={orgForm.organizationName} onChange={(e) => setOrgForm({ ...orgForm, organizationName: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Organization Code</label>
              <input className="form-control" value={orgForm.organizationCode} onChange={(e) => setOrgForm({ ...orgForm, organizationCode: e.target.value })} placeholder="e.g. FUTURX" required />
            </div>
            <div className="form-group">
              <label>Super Admin Name</label>
              <input className="form-control" value={orgForm.adminName} onChange={(e) => setOrgForm({ ...orgForm, adminName: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Admin Email</label>
              <input type="email" className="form-control" value={orgForm.adminEmail} onChange={(e) => setOrgForm({ ...orgForm, adminEmail: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Admin Password</label>
              <input type="password" className="form-control" value={orgForm.adminPassword} onChange={(e) => setOrgForm({ ...orgForm, adminPassword: e.target.value })} required />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Organization'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
