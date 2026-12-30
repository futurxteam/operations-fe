import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const EMAIL_TRIGGER_LIST = [
  { key: 'meetingScheduled', label: 'New Scheduled Meeting → Meeting Participants' },
  { key: 'recurringMeetingReminder', label: 'Recurring Meeting Advance Alert → Owner Agenda Setup & Participants' },
  { key: 'decisionCreated', label: 'New Decision Recorded → Meeting Participants & Decision Owner' },
  { key: 'minutesApproved', label: 'Minutes Approved → Meeting Participants' },
  { key: 'taskAssigned', label: 'Task Assigned / Reassigned → Owner & Collaborators' },
  { key: 'deadlineReminders', label: 'Task Deadline Approaching & Overdue Reminders → Owner & Reviewer' },
  { key: 'taskSubmitted', label: 'Task Submitted for Verification → Reviewer' },
  { key: 'taskVerified', label: 'Task Approved / Rejected → Task Owner' },
  { key: 'handoverCompleted', label: 'Employee Handover Completed → Receiving Employee' },
];

const DEFAULT_TRIGGERS = Object.fromEntries(EMAIL_TRIGGER_LIST.map((t) => [t.key, true]));

export default function SettingsView() {
  const { user, hasPermission } = useAuth();
  const isAdmin = hasPermission('organization.manage');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  const [notifPref, setNotifPref] = useState({ inAppEnabled: true, emailEnabled: true });
  const [savingPref, setSavingPref] = useState(false);

  const [emailForm, setEmailForm] = useState({
    enabled: true,
    triggers: DEFAULT_TRIGGERS,
  });
  const [recurringMeetingLeadDays, setRecurringMeetingLeadDays] = useState(1);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [hikForm, setHikForm] = useState({ token: '', tokenExpiresAt: '' });
  const [savingHik, setSavingHik] = useState(false);
  const [generatingHik, setGeneratingHik] = useState(false);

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
      .catch(() => { });

    if (isAdmin) {
      api
        .get('/organizations/current')
        .then((res) => {
          const hc = res.organization?.settings?.hikConnectConfig;
          if (hc) {
            setHikForm({
              token: hc.token || '',
              tokenExpiresAt: hc.tokenExpiresAt ? new Date(hc.tokenExpiresAt).toISOString().slice(0, 16) : '',
            });
          }
          const ec = res.organization?.settings?.emailConfig;
          if (res.organization?.settings?.recurringMeetingLeadDays !== undefined) {
            setRecurringMeetingLeadDays(Number(res.organization.settings.recurringMeetingLeadDays));
          }
          if (ec) {
            setEmailForm({
              enabled: ec.enabled !== false,
              triggers: { ...DEFAULT_TRIGGERS, ...(ec.triggers || {}) },
            });
          }
        })
        .catch(() => { });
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
        settings: {
          emailConfig: emailForm,
          recurringMeetingLeadDays: Math.max(0, Math.min(14, Number(recurringMeetingLeadDays) || 0)),
        },
      });
      setMsg('System email notification settings saved.');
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

  async function handleSaveHik(e) {
    e.preventDefault();
    setSavingHik(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put('/organizations/current', {
        settings: {
          hikConnectConfig: {
            token: hikForm.token.trim(),
            tokenExpiresAt: hikForm.tokenExpiresAt ? new Date(hikForm.tokenExpiresAt).toISOString() : null,
          },
        },
      });
      setMsg('Hik-Connect attendance token & expiry saved.');
    } catch (err) {
      setErrMsg(err.message || 'Failed to save Hik-Connect settings');
    } finally {
      setSavingHik(false);
    }
  }

  async function handleGenerateHikToken() {
    setGeneratingHik(true);
    setMsg('');
    setErrMsg('');
    try {
      const res = await api.post('/attendance/token/generate', {});
      setHikForm({
        token: res.token || '',
        tokenExpiresAt: res.tokenExpiresAt ? new Date(res.tokenExpiresAt).toISOString().slice(0, 16) : '',
      });
      setMsg(res.message || 'Hik-Connect token generated and saved.');
    } catch (err) {
      setErrMsg(err.message || 'Failed to generate Hik-Connect token');
    } finally {
      setGeneratingHik(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Settings</h2>
          <p>
            Account security for <strong>{user?.name}</strong> ({user?.email})
            {isAdmin ? ' • System Email Controls' : ''}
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
          <h3 style={{ marginBottom: 12 }}>My Notification Preferences</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 14 }}>
            Choose how you personally receive meeting schedules, new decisions, task assignments, deadline reminders, and verification updates.
          </p>
          <form onSubmit={handleSavePref}>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifPref.inAppEnabled}
                  onChange={(e) => setNotifPref({ ...notifPref, inAppEnabled: e.target.checked })}
                />
                <span>In-App Notifications (Bell Icon)</span>
              </label>
            </div>
            {isAdmin ? (
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={notifPref.emailEnabled}
                    onChange={(e) => setNotifPref({ ...notifPref, emailEnabled: e.target.checked })}
                  />
                  <span>Email Notifications</span>
                </label>
              </div>
            ) : (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                Email notifications are managed organization-wide by your Administrator.
              </p>
            )}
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
              <h3>System Email Controls (Admin)</h3>
              <span className={`badge ${emailForm.enabled ? 'badge-green' : 'badge-red'}`}>
                {emailForm.enabled ? 'System Email: ENABLED' : 'System Email: DISABLED'}
              </span>
            </div>

            <form onSubmit={handleSaveEmail}>
              <div className="form-group" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                <label>Recurring Meeting Alert &amp; Auto-Create (Days Before)</label>
                <input
                  type="number"
                  min={0}
                  max={14}
                  className="form-control"
                  style={{ maxWidth: 140 }}
                  value={recurringMeetingLeadDays}
                  onChange={(e) => setRecurringMeetingLeadDays(e.target.value)}
                />
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Default is 1 day before. Generates the next recurring meeting ID and emails the owner to set up the agenda.
                </div>
              </div>
              <div className="form-group" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={emailForm.enabled}
                    onChange={(e) => setEmailForm({ ...emailForm, enabled: e.target.checked })}
                  />
                  <span>Enable System-Wide Email Notifications (Master Switch)</span>
                </label>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Email Types (Uncheck to turn off):
                </div>
                {EMAIL_TRIGGER_LIST.map((item) => (
                  <label
                    key={item.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 0',
                      fontSize: '0.85rem',
                      cursor: emailForm.enabled ? 'pointer' : 'not-allowed',
                      opacity: emailForm.enabled ? 1 : 0.55,
                    }}
                  >
                    <input
                      type="checkbox"
                      disabled={!emailForm.enabled}
                      checked={Boolean(emailForm.triggers?.[item.key])}
                      onChange={(e) =>
                        setEmailForm({
                          ...emailForm,
                          triggers: { ...emailForm.triggers, [item.key]: e.target.checked },
                        })
                      }
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <button className="btn btn-primary" type="submit" disabled={savingEmail}>
                {savingEmail ? <><span className="spinner" /> Saving...</> : 'Save Email Settings'}
              </button>
            </form>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Send Test Email</h3>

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
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <h3>HikCentral Connect Attendance Token</h3>
                {hikForm.token ? (
                  hikForm.tokenExpiresAt && new Date(hikForm.tokenExpiresAt).getTime() <= Date.now() ? (
                    <span className="badge badge-red">Expired</span>
                  ) : (
                    <span className="badge badge-green">
                      {hikForm.tokenExpiresAt
                        ? `Valid till ${new Date(hikForm.tokenExpiresAt).toLocaleString()}`
                        : 'Token Saved'}
                    </span>
                  )
                ) : (
                  <span className="badge badge-slate">Not Configured</span>
                )}
              </div>

              <div style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={generatingHik || savingHik}
                  onClick={handleGenerateHikToken}
                >
                  {generatingHik ? <><span className="spinner" /> Generating Token...</> : 'Generate New Token'}
                </button>
              </div>

              <form onSubmit={handleSaveHik}>
                <div className="form-group">
                  <label>Access Token</label>
                  <input
                    className="form-control"
                    placeholder="hcc...."
                    value={hikForm.token}
                    onChange={(e) => setHikForm({ ...hikForm, token: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Valid Till (Expiry Date &amp; Time)</label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={hikForm.tokenExpiresAt}
                    onChange={(e) => setHikForm({ ...hikForm, tokenExpiresAt: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-secondary" disabled={savingHik || generatingHik}>
                  {savingHik ? <><span className="spinner" /> Saving...</> : 'Save Token & Expiry'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
