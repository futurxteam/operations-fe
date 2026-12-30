import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import PaginationBar from './PaginationBar';

export default function SettingsAuditView() {
  const { hasPermission } = useAuth();
  const [roles, setRoles] = useState([]);
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [tab, setTab] = useState('roles');
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);

  const [emailForm, setEmailForm] = useState({
    enabled: false,
    host: '',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    fromName: 'Futureace PDCA',
    fromEmail: '',
  });
  const [testEmailTo, setTestEmailTo] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    setLoadingRoles(true);
    api.get('/roles?limit=100').then((r) => setRoles(r.roles || [])).catch(() => {}).finally(() => setLoadingRoles(false));
    if (hasPermission('organization.manage')) {
      api
        .get('/organizations/current')
        .then((res) => {
          const ec = res.organization?.settings?.emailConfig;
          if (ec) {
            setEmailForm({
              enabled: Boolean(ec.enabled),
              host: ec.host || '',
              port: ec.port || 587,
              secure: Boolean(ec.secure),
              user: ec.user || '',
              pass: ec.pass ? '********' : '',
              fromName: ec.fromName || 'Futureace PDCA',
              fromEmail: ec.fromEmail || '',
            });
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    setLoadingLogs(true);
    api
      .get(`/audit?page=${page}&limit=${limit}`)
      .then((l) => {
        setLogs(l.logs || []);
        setTotal(l.total || 0);
        setTotalPages(l.totalPages || 1);
      })
      .catch(() => {})
      .finally(() => setLoadingLogs(false));
  }, [page, limit]);

  async function handleSaveEmail(e) {
    e.preventDefault();
    setSavingEmail(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put('/organizations/current', {
        settings: { emailConfig: emailForm },
      });
      setMsg('Email / SMTP configuration saved.');
    } catch (err) {
      setErrMsg(err.message || 'Failed to save email settings');
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleSendTestEmail() {
    setTestingEmail(true);
    setMsg('');
    setErrMsg('');
    try {
      const res = await api.post('/organizations/test-email', { to: testEmailTo });
      setMsg(res.message || 'Test email sent!');
    } catch (err) {
      setErrMsg(err.message || 'Failed to send test email');
    } finally {
      setTestingEmail(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Roles, Email &amp; Audit Trail</h2>
          <p>Configurable RBAC permissions, SMTP email notifications, and immutable activity history</p>
        </div>
      </div>

      {msg && <div className="alert-success">{msg}</div>}
      {errMsg && <div className="alert-error">{errMsg}</div>}

      <div className="tabs">
        <button className={`tab-btn ${tab === 'roles' ? 'active' : ''}`} onClick={() => setTab('roles')}>Roles &amp; Permissions</button>
        {hasPermission('organization.manage') && (
          <button className={`tab-btn ${tab === 'email' ? 'active' : ''}`} onClick={() => setTab('email')}>Email / SMTP Config</button>
        )}
        <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>Audit Logs</button>
      </div>

      {tab === 'roles' && (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Scope</th>
                  <th>Permissions</th>
                </tr>
              </thead>
              <tbody>
                {loadingRoles ? (
                  <tr>
                    <td colSpan={3} className="table-empty"><span className="spinner" /> Loading roles...</td>
                  </tr>
                ) : roles.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="table-empty">No roles found.</td>
                  </tr>
                ) : (
                  roles.map((r) => (
                    <tr key={r._id}>
                      <td><strong>{r.name}</strong></td>
                      <td><span className="badge badge-blue">{r.scope}</span></td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{(r.permissions || []).join(', ')}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'email' && (
        <div className="grid-2">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>SMTP Email Configuration</h3>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginBottom: 14 }}>
              When enabled, emails are automatically sent for newly scheduled meetings, new decisions, task assignments, deadline reminders, and task verification updates.
            </p>
            <form onSubmit={handleSaveEmail}>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={emailForm.enabled}
                    onChange={(e) => setEmailForm({ ...emailForm, enabled: e.target.checked })}
                    style={{ marginRight: 8 }}
                  />
                  Enable Automated Email Notifications
                </label>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>SMTP Host</label>
                  <input className="form-control" placeholder="smtp.gmail.com" value={emailForm.host} onChange={(e) => setEmailForm({ ...emailForm, host: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>SMTP Port</label>
                  <input type="number" className="form-control" value={emailForm.port} onChange={(e) => setEmailForm({ ...emailForm, port: Number(e.target.value) })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>SMTP Username</label>
                  <input className="form-control" placeholder="alerts@company.com" value={emailForm.user} onChange={(e) => setEmailForm({ ...emailForm, user: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>SMTP Password / App Password</label>
                  <input type="password" className="form-control" value={emailForm.pass} onChange={(e) => setEmailForm({ ...emailForm, pass: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>From Name</label>
                  <input className="form-control" value={emailForm.fromName} onChange={(e) => setEmailForm({ ...emailForm, fromName: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>From Email</label>
                  <input type="email" className="form-control" placeholder="noreply@company.com" value={emailForm.fromEmail} onChange={(e) => setEmailForm({ ...emailForm, fromEmail: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={emailForm.secure}
                    onChange={(e) => setEmailForm({ ...emailForm, secure: e.target.checked })}
                    style={{ marginRight: 8 }}
                  />
                  Use SSL/TLS (Port 465)
                </label>
              </div>
              <button className="btn btn-primary" type="submit" disabled={savingEmail}>
                {savingEmail ? <><span className="spinner" /> Saving...</> : 'Save Email Config'}
              </button>
            </form>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Send Test Email</h3>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginBottom: 14 }}>
              Verify your saved SMTP settings by sending a test email. Leave blank to send to your own account email.
            </p>
            <div className="form-group">
              <label>Recipient Email (Optional)</label>
              <input
                type="email"
                className="form-control"
                placeholder="recipient@company.com"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
              />
            </div>
            <button type="button" className="btn btn-secondary" disabled={testingEmail} onClick={handleSendTestEmail}>
              {testingEmail ? <><span className="spinner" /> Sending...</> : 'Send Test Email'}
            </button>

            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <strong>Active Email Triggers:</strong>
              <ul style={{ paddingLeft: 18, marginTop: 6 }}>
                <li>New Scheduled Meeting → Meeting Participants</li>
                <li>New Decision Recorded → Meeting Participants &amp; Decision Owner</li>
                <li>Minutes Approved → Meeting Participants</li>
                <li>Task Assigned / Reassigned → Owner &amp; Collaborators</li>
                <li>Task Deadline Approaching &amp; Overdue Reminders → Owner &amp; Reviewer</li>
                <li>Task Submitted for Verification → Reviewer</li>
                <li>Task Approved / Rejected → Task Owner</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                </tr>
              </thead>
              <tbody>
                {loadingLogs ? (
                  <tr>
                    <td colSpan={4} className="table-empty"><span className="spinner" /> Loading audit logs...</td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="table-empty">No audit logs found.</td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l._id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{new Date(l.createdAt).toLocaleString()}</td>
                      <td>{l.actorId?.name || 'System'}</td>
                      <td><strong>{l.action}</strong></td>
                      <td>{l.entityType}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            limit={limit}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onLimitChange={(n) => { setLimit(n); setPage(1); }}
          />
        </div>
      )}
    </div>
  );
}
