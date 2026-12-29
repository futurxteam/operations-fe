import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function SettingsView() {
  const { user, hasPermission } = useAuth();
  const isAdmin = hasPermission('organization.manage');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  const [notifPref, setNotifPref] = useState({ inAppEnabled: true, emailEnabled: true });
  const [savingPref, setSavingPref] = useState(false);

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
    api
      .get('/notifications/preferences')
      .then((res) => {
        if (res.preferences) {
          setNotifPref({
            inAppEnabled: res.preferences.inAppEnabled !== false,
            emailEnabled: res.preferences.emailEnabled !== false,
          });
        }
      })
      .catch(() => {});

    if (isAdmin) {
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
  }, [isAdmin]);

  async function handleChangePassword(e) {
    e.preventDefault();
    setMsg('');
    setErrMsg('');
    if (pwForm.newPassword.length < 6) {
      setErrMsg('New password must be at least 6 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setErrMsg('New password and confirmation do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setMsg(res.message || 'Password updated successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setErrMsg(err.message || 'Failed to update password');
    } finally {
      setSavingPw(false);
    }
  }

  async function handleSavePref(e) {
    e.preventDefault();
    setSavingPref(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put('/notifications/preferences', notifPref);
      setMsg('Notification preferences updated.');
    } catch (err) {
      setErrMsg(err.message || 'Failed to update preferences');
    } finally {
      setSavingPref(false);
    }
  }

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
          <h2>Settings</h2>
          <p>
            Account security for <strong>{user?.name}</strong> ({user?.email})
            {isAdmin ? ' • Admin SMTP Email Configuration' : ''}
          </p>
        </div>
      </div>

      {msg && <div className="alert-success">{msg}</div>}
      {errMsg && <div className="alert-error">{errMsg}</div>}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Change Password</h3>
          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label>Current Password</label>
              <input
                type="password"
                className="form-control"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>New Password (min 6 characters)</label>
              <input
                type="password"
                className="form-control"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                className="form-control"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                required
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={savingPw}>
              {savingPw ? <><span className="spinner" /> Updating...</> : 'Update Password'}
            </button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Notification Preferences</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 14 }}>
            Choose how you receive meeting schedules, new decisions, task assignments, deadline reminders, and verification updates.
          </p>
          <form onSubmit={handleSavePref}>
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  checked={notifPref.inAppEnabled}
                  onChange={(e) => setNotifPref({ ...notifPref, inAppEnabled: e.target.checked })}
                  style={{ marginRight: 8 }}
                />
                In-App Notifications (Bell Icon)
              </label>
            </div>
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  checked={notifPref.emailEnabled}
                  onChange={(e) => setNotifPref({ ...notifPref, emailEnabled: e.target.checked })}
                  style={{ marginRight: 8 }}
                />
                Email Notifications
              </label>
            </div>
            <button className="btn btn-primary" type="submit" disabled={savingPref}>
              {savingPref ? <><span className="spinner" /> Saving...</> : 'Save Preferences'}
            </button>
          </form>
        </div>
      </div>

      {isAdmin && (
        <div className="grid-2">
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <h3>Email / SMTP Configuration (Admin)</h3>
              <span className={`badge ${emailForm.enabled ? 'badge-green' : 'badge-red'}`}>
                {emailForm.enabled ? 'System Email: ENABLED' : 'System Email: DISABLED'}
              </span>
            </div>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginBottom: 14 }}>
              Master switch &amp; SMTP settings for automated emails (new meetings, new decisions, task assignments, deadline reminders, and task verifications).
            </p>
            <form onSubmit={handleSaveEmail}>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={emailForm.enabled}
                    onChange={(e) => setEmailForm({ ...emailForm, enabled: e.target.checked })}
                  />
                  <span>Enable System-Wide Email Notifications</span>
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
    </div>
  );
}
