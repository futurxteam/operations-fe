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
  const [slaForm, setSlaForm] = useState({
    expectedArrivalTime: '09:30',
    graceMinutes: 15,
    expectedWorkHours: 8,
    halfDayHours: 4,
  });
  const [savingSla, setSavingSla] = useState(false);
  const [payrollForm, setPayrollForm] = useState({
    workingDays: [1, 2, 3, 4, 5, 6],
    cycleStartDay: 25,
    cycleEndDay: 25,
    halfDaySalaryPercent: 50,
  });
  const [savingPayroll, setSavingPayroll] = useState(false);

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
          const sla = res.organization?.settings?.attendanceSla;
          if (sla) {
            setSlaForm({
              expectedArrivalTime: sla.expectedArrivalTime || '09:30',
              graceMinutes: Number(sla.graceMinutes ?? 15),
              expectedWorkHours: Number(sla.expectedWorkHours ?? 8),
              halfDayHours: Number(sla.halfDayHours ?? 4),
            });
          }
          const pc = res.organization?.settings?.payrollConfig;
          if (pc) {
            setPayrollForm({
              workingDays: Array.isArray(pc.workingDays) && pc.workingDays.length ? pc.workingDays.map(Number) : [1, 2, 3, 4, 5, 6],
              cycleStartDay: Number(pc.cycleStartDay || 25),
              cycleEndDay: Number(pc.cycleEndDay || 25),
              halfDaySalaryPercent: pc.halfDaySalaryPercent !== undefined ? Number(pc.halfDaySalaryPercent) : 50,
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

  async function handleSaveSla(e) {
    e.preventDefault();
    setSavingSla(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put('/organizations/current', {
        settings: {
          attendanceSla: {
            expectedArrivalTime: slaForm.expectedArrivalTime || '09:30',
            graceMinutes: Number(slaForm.graceMinutes) || 0,
            expectedWorkHours: Number(slaForm.expectedWorkHours) || 8,
            halfDayHours: Number(slaForm.halfDayHours) || 4,
          },
        },
      });
      setMsg('Attendance work hour & arrival SLA settings saved.');
    } catch (err) {
      setErrMsg(err.message || 'Failed to save SLA settings');
    } finally {
      setSavingSla(false);
    }
  }

  async function handleSavePayroll(e) {
    e.preventDefault();
    setSavingPayroll(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put('/organizations/current', {
        settings: {
          payrollConfig: {
            workingDays: payrollForm.workingDays,
            cycleStartDay: Math.max(1, Math.min(31, Number(payrollForm.cycleStartDay) || 25)),
            cycleEndDay: Math.max(1, Math.min(31, Number(payrollForm.cycleEndDay) || 25)),
            halfDaySalaryPercent: Math.max(0, Math.min(100, Number(payrollForm.halfDaySalaryPercent) ?? 50)),
          },
        },
      });
      setMsg('Payroll cycle, working days & half-day settings saved.');
    } catch (err) {
      setErrMsg(err.message || 'Failed to save payroll settings');
    } finally {
      setSavingPayroll(false);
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

            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Attendance Work Hour &amp; Arrival SLA</h3>
              <form onSubmit={handleSaveSla}>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Expected Arrival Time</label>
                    <input
                      type="time"
                      className="form-control"
                      value={slaForm.expectedArrivalTime}
                      onChange={(e) => setSlaForm({ ...slaForm, expectedArrivalTime: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Grace Period (Minutes)</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      className="form-control"
                      value={slaForm.graceMinutes}
                      onChange={(e) => setSlaForm({ ...slaForm, graceMinutes: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Expected Work Hours / Day</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      step="0.5"
                      className="form-control"
                      value={slaForm.expectedWorkHours}
                      onChange={(e) => setSlaForm({ ...slaForm, expectedWorkHours: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Half-Day Threshold (Hours)</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      step="0.5"
                      className="form-control"
                      value={slaForm.halfDayHours}
                      onChange={(e) => setSlaForm({ ...slaForm, halfDayHours: e.target.value })}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingSla}>
                  {savingSla ? <><span className="spinner" /> Saving...</> : 'Save SLA Settings'}
                </button>
              </form>
            </div>

            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Payroll Cycle &amp; Working Days (Admin)</h3>
              <form onSubmit={handleSavePayroll}>
                <div className="form-group">
                  <label>Working Days of the Week</label>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                    {[
                      { d: 0, label: 'Sun' },
                      { d: 1, label: 'Mon' },
                      { d: 2, label: 'Tue' },
                      { d: 3, label: 'Wed' },
                      { d: 4, label: 'Thu' },
                      { d: 5, label: 'Fri' },
                      { d: 6, label: 'Sat' },
                    ].map((wd) => {
                      const checked = payrollForm.workingDays.includes(wd.d);
                      return (
                        <label key={wd.d} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.84rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...payrollForm.workingDays, wd.d]
                                : payrollForm.workingDays.filter((x) => x !== wd.d);
                              setPayrollForm({ ...payrollForm, workingDays: next });
                            }}
                          />
                          <span>{wd.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Cycle Start Day (of Month)</label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      className="form-control"
                      value={payrollForm.cycleStartDay}
                      onChange={(e) => setPayrollForm({ ...payrollForm, cycleStartDay: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Cycle End Day (of Next/Same Month)</label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      className="form-control"
                      value={payrollForm.cycleEndDay}
                      onChange={(e) => setPayrollForm({ ...payrollForm, cycleEndDay: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Half-Day Salary Percentage (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="form-control"
                    style={{ maxWidth: 160 }}
                    value={payrollForm.halfDaySalaryPercent}
                    onChange={(e) => setPayrollForm({ ...payrollForm, halfDaySalaryPercent: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingPayroll}>
                  {savingPayroll ? <><span className="spinner" /> Saving...</> : 'Save Payroll Settings'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
