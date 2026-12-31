import { useEffect, useState } from 'react';
import { Bell, CalendarClock, Clock, KeyRound, Mail, Send, Video, Wallet } from 'lucide-react';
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
  const [activeModal, setActiveModal] = useState(null);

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
    allowedPaidLeaves: 1,
    permanentPaidLeavesMale: 2,
    permanentPaidLeavesFemale: 3,
    probationPaidLeaves: 0,
    overtimeClassAmount: 150,
    minOnboardingDaysForPayroll: 8,
  });
  const [savingPayroll, setSavingPayroll] = useState(false);

  const [videoForm, setVideoForm] = useState({
    jitsiDomain: 'meet.jit.si',
  });
  const [savingVideo, setSavingVideo] = useState(false);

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
          const s = res.organization?.settings || {};
          if (s.recurringMeetingLeadDays !== undefined) {
            setRecurringMeetingLeadDays(Number(s.recurringMeetingLeadDays));
          }
          if (s.emailConfig) {
            setEmailForm({
              enabled: s.emailConfig.enabled !== false,
              triggers: { ...DEFAULT_TRIGGERS, ...(s.emailConfig.triggers || {}) },
            });
          }
          if (s.hikConnectConfig) {
            setHikForm({
              token: s.hikConnectConfig.token || '',
              tokenExpiresAt: s.hikConnectConfig.tokenExpiresAt
                ? new Date(s.hikConnectConfig.tokenExpiresAt).toISOString().slice(0, 16)
                : '',
            });
          }
          if (s.videoConfig) {
            setVideoForm({
              jitsiDomain: s.videoConfig.jitsiDomain || 'meet.jit.si',
            });
          }
          if (s.attendanceSla) {
            setSlaForm({
              expectedArrivalTime: s.attendanceSla.expectedArrivalTime || '09:30',
              graceMinutes: Number(s.attendanceSla.graceMinutes ?? 15),
              expectedWorkHours: Number(s.attendanceSla.expectedWorkHours ?? 8),
              halfDayHours: Number(s.attendanceSla.halfDayHours ?? 4),
            });
          }
          if (s.payrollConfig) {
            setPayrollForm({
              workingDays: Array.isArray(s.payrollConfig.workingDays) && s.payrollConfig.workingDays.length
                ? s.payrollConfig.workingDays.map(Number)
                : [1, 2, 3, 4, 5, 6],
              cycleStartDay: Number(s.payrollConfig.cycleStartDay || 25),
              cycleEndDay: Number(s.payrollConfig.cycleEndDay || 25),
              halfDaySalaryPercent: s.payrollConfig.halfDaySalaryPercent !== undefined ? Number(s.payrollConfig.halfDaySalaryPercent) : 50,
              allowedPaidLeaves: s.payrollConfig.allowedPaidLeaves !== undefined ? Number(s.payrollConfig.allowedPaidLeaves) : 1,
              permanentPaidLeavesMale: s.payrollConfig.permanentPaidLeavesMale !== undefined ? Number(s.payrollConfig.permanentPaidLeavesMale) : 2,
              permanentPaidLeavesFemale: s.payrollConfig.permanentPaidLeavesFemale !== undefined ? Number(s.payrollConfig.permanentPaidLeavesFemale) : 3,
              probationPaidLeaves: s.payrollConfig.probationPaidLeaves !== undefined ? Number(s.payrollConfig.probationPaidLeaves) : 0,
              overtimeClassAmount: s.payrollConfig.overtimeClassAmount !== undefined ? Number(s.payrollConfig.overtimeClassAmount) : 150,
              minOnboardingDaysForPayroll: s.payrollConfig.minOnboardingDaysForPayroll !== undefined ? Number(s.payrollConfig.minOnboardingDaysForPayroll) : 8,
            });
          }
        })
        .catch(() => {});
    }
  }, [isAdmin]);

  function openCard(key) {
    setMsg('');
    setErrMsg('');
    setActiveModal(key);
  }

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
      setActiveModal(null);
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
      setActiveModal(null);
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
      setMsg('System email & recurring meeting settings saved.');
      setActiveModal(null);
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
      setActiveModal(null);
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
      setActiveModal(null);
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
      setActiveModal(null);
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
            allowedPaidLeaves: Math.max(0, Math.min(31, Number(payrollForm.allowedPaidLeaves) ?? 1)),
            permanentPaidLeavesMale: Math.max(0, Math.min(31, Number(payrollForm.permanentPaidLeavesMale) ?? 2)),
            permanentPaidLeavesFemale: Math.max(0, Math.min(31, Number(payrollForm.permanentPaidLeavesFemale) ?? 3)),
            probationPaidLeaves: Math.max(0, Math.min(31, Number(payrollForm.probationPaidLeaves) ?? 0)),
            overtimeClassAmount: Math.max(0, Number(payrollForm.overtimeClassAmount) ?? 150),
            minOnboardingDaysForPayroll: Math.max(0, Math.min(31, Number(payrollForm.minOnboardingDaysForPayroll) ?? 8)),
          },
        },
      });
      setMsg('Payroll cycle, working days & paid leave settings saved.');
      setActiveModal(null);
    } catch (err) {
      setErrMsg(err.message || 'Failed to save payroll settings');
    } finally {
      setSavingPayroll(false);
    }
  }

  async function handleSaveVideo(e) {
    e.preventDefault();
    setSavingVideo(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put('/organizations/current', {
        settings: {
          videoConfig: {
            jitsiDomain: (videoForm.jitsiDomain || 'meet.jit.si').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
          },
        },
      });
      setMsg('Jitsi Video Conferencing settings saved.');
      setActiveModal(null);
    } catch (err) {
      setErrMsg(err.message || 'Failed to save Jitsi settings');
    } finally {
      setSavingVideo(false);
    }
  }

  const hikStatusText = hikForm.token
    ? hikForm.tokenExpiresAt && new Date(hikForm.tokenExpiresAt).getTime() <= Date.now()
      ? 'Expired'
      : hikForm.tokenExpiresAt
      ? `Valid till ${new Date(hikForm.tokenExpiresAt).toLocaleDateString()}`
      : 'Token Saved'
    : 'Not Configured';

  const cards = [
    {
      key: 'password',
      icon: KeyRound,
      title: 'Change Password',
      subtitle: user?.email || 'Account security',
      badge: 'Security',
      badgeCls: 'badge-slate',
    },
    {
      key: 'notifications',
      icon: Bell,
      title: 'Notification Preferences',
      subtitle: notifPref.inAppEnabled ? 'In-App alerts active' : 'In-App alerts muted',
      badge: notifPref.inAppEnabled ? 'Active' : 'Muted',
      badgeCls: notifPref.inAppEnabled ? 'badge-green' : 'badge-slate',
    },
    ...(isAdmin
      ? [
          {
            key: 'email',
            icon: Mail,
            title: 'System Email & Reminders',
            subtitle: `Lead: ${recurringMeetingLeadDays} day(s) before`,
            badge: emailForm.enabled ? 'ENABLED' : 'DISABLED',
            badgeCls: emailForm.enabled ? 'badge-green' : 'badge-red',
          },
          {
            key: 'testEmail',
            icon: Send,
            title: 'Send Test Email',
            subtitle: 'Verify SMTP delivery',
            badge: 'SMTP Test',
            badgeCls: 'badge-blue',
          },
          {
            key: 'hikConnect',
            icon: CalendarClock,
            title: 'Hik-Connect Token',
            subtitle: 'Biometric API access',
            badge: hikStatusText,
            badgeCls: hikStatusText === 'Expired' ? 'badge-red' : hikForm.token ? 'badge-green' : 'badge-slate',
          },
          {
            key: 'sla',
            icon: Clock,
            title: 'Attendance & Work SLA',
            subtitle: `${slaForm.expectedArrivalTime} (+${slaForm.graceMinutes}m) • ${slaForm.expectedWorkHours}h/day`,
            badge: 'SLA Rules',
            badgeCls: 'badge-blue',
          },
          {
            key: 'payroll',
            icon: Wallet,
            title: 'Payroll Cycle & Paid Leave',
            subtitle: `${payrollForm.cycleStartDay}th–${payrollForm.cycleEndDay}th • ${payrollForm.allowedPaidLeaves} Paid Leave(s)`,
            badge: `${payrollForm.halfDaySalaryPercent}% Half-Day`,
            badgeCls: 'badge-purple',
          },
        ]
      : []),
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Account &amp; System Settings</h2>
          <p>Click any setting card to configure security, notifications, attendance SLA, and payroll</p>
        </div>
      </div>

      {msg && <div className="alert-success">{msg}</div>}
      {errMsg && !activeModal && <div className="alert-error">{errMsg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 16 }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => openCard(c.key)}
              className="card"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: 155,
                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--primary-soft)', color: 'var(--primary)', display: 'grid', placeItems: 'center' }}>
                  <Icon size={19} />
                </div>
                <span className={`badge ${c.badgeCls}`}>{c.badge}</span>
              </div>
              <div style={{ marginTop: 14 }}>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>{c.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>{c.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>

      {activeModal && (
        <div className="modal-backdrop" onClick={() => setActiveModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{cards.find((c) => c.key === activeModal)?.title}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveModal(null)}>Close</button>
            </div>
            {errMsg && <div className="alert-error" style={{ marginBottom: 12 }}>{errMsg}</div>}

            {activeModal === 'password' && (
              <form onSubmit={handleChangePassword}>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                  Signed in as <strong>{user?.email}</strong>
                </p>
                <div className="form-group">
                  <label>Current Password</label>
                  <input type="password" className="form-control" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>New Password</label>
                  <input type="password" className="form-control" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} placeholder="Minimum 6 characters" required />
                </div>
                <div className="form-group">
                  <label>Confirm New Password</label>
                  <input type="password" className="form-control" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} required />
                </div>
                <button className="btn btn-primary" type="submit" disabled={savingPw}>
                  {savingPw ? <><span className="spinner" /> Updating...</> : 'Update Password'}
                </button>
              </form>
            )}

            {activeModal === 'notifications' && (
              <form onSubmit={handleSavePref}>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 14 }}>
                  Manage your personal notification preferences.
                </p>
                <div className="form-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input type="checkbox" checked={notifPref.inAppEnabled} onChange={(e) => setNotifPref({ ...notifPref, inAppEnabled: e.target.checked })} />
                    <span>In-App Notifications (Bell Icon)</span>
                  </label>
                </div>
                {isAdmin ? (
                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input type="checkbox" checked={notifPref.emailEnabled} onChange={(e) => setNotifPref({ ...notifPref, emailEnabled: e.target.checked })} />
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
            )}

            {activeModal === 'email' && (
              <form onSubmit={handleSaveEmail}>
                <div className="form-group" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                  <label>Recurring Meeting Alert &amp; Auto-Create (Days Before)</label>
                  <input type="number" min={0} max={14} className="form-control" style={{ maxWidth: 140 }} value={recurringMeetingLeadDays} onChange={(e) => setRecurringMeetingLeadDays(e.target.value)} />
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Default is 1 day before. Generates the next recurring meeting ID and emails the owner to set up the agenda.
                  </div>
                </div>
                <div className="form-group" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                    <input type="checkbox" checked={emailForm.enabled} onChange={(e) => setEmailForm({ ...emailForm, enabled: e.target.checked })} />
                    <span>Enable System-Wide Email Notifications</span>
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
                        padding: '5px 0',
                        fontSize: '0.84rem',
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
            )}

            {activeModal === 'testEmail' && (
              <div>
                <div className="form-group">
                  <label>Recipient Email (Optional)</label>
                  <input type="email" className="form-control" placeholder="recipient@company.com" value={testEmailTo} onChange={(e) => setTestEmailTo(e.target.value)} />
                </div>
                <button type="button" className="btn btn-primary" disabled={testingEmail} onClick={handleSendTestEmail}>
                  {testingEmail ? <><span className="spinner" /> Sending...</> : 'Send Test Email'}
                </button>
              </div>
            )}

            {activeModal === 'hikConnect' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <span className={`badge ${hikStatusText === 'Expired' ? 'badge-red' : hikForm.token ? 'badge-green' : 'badge-slate'}`}>
                    {hikStatusText}
                  </span>
                  <button type="button" className="btn btn-primary btn-sm" disabled={generatingHik || savingHik} onClick={handleGenerateHikToken}>
                    {generatingHik ? <><span className="spinner" /> Generating...</> : 'Generate New Token'}
                  </button>
                </div>
                <form onSubmit={handleSaveHik}>
                  <div className="form-group">
                    <label>Access Token</label>
                    <input className="form-control" placeholder="hcc...." value={hikForm.token} onChange={(e) => setHikForm({ ...hikForm, token: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Valid Till (Expiry Date &amp; Time)</label>
                    <input type="datetime-local" className="form-control" value={hikForm.tokenExpiresAt} onChange={(e) => setHikForm({ ...hikForm, tokenExpiresAt: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-secondary" disabled={savingHik || generatingHik}>
                    {savingHik ? <><span className="spinner" /> Saving...</> : 'Save Token & Expiry'}
                  </button>
                </form>
              </div>
            )}

            {activeModal === 'sla' && (
              <form onSubmit={handleSaveSla}>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Expected Arrival Time</label>
                    <input type="time" className="form-control" value={slaForm.expectedArrivalTime} onChange={(e) => setSlaForm({ ...slaForm, expectedArrivalTime: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Grace Period (Minutes)</label>
                    <input type="number" min={0} max={120} className="form-control" value={slaForm.graceMinutes} onChange={(e) => setSlaForm({ ...slaForm, graceMinutes: e.target.value })} />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Expected Work Hours / Day</label>
                    <input type="number" min={1} max={24} step="0.5" className="form-control" value={slaForm.expectedWorkHours} onChange={(e) => setSlaForm({ ...slaForm, expectedWorkHours: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Half-Day Threshold (Hours)</label>
                    <input type="number" min={1} max={12} step="0.5" className="form-control" value={slaForm.halfDayHours} onChange={(e) => setSlaForm({ ...slaForm, halfDayHours: e.target.value })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingSla}>
                  {savingSla ? <><span className="spinner" /> Saving...</> : 'Save SLA Settings'}
                </button>
              </form>
            )}

            {activeModal === 'payroll' && (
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
                    ].map((wd) => (
                      <label key={wd.d} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.84rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={payrollForm.workingDays.includes(wd.d)}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...payrollForm.workingDays, wd.d]
                              : payrollForm.workingDays.filter((x) => x !== wd.d);
                            setPayrollForm({ ...payrollForm, workingDays: next });
                          }}
                        />
                        <span>{wd.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Cycle Start Day (of Month)</label>
                    <input type="number" min={1} max={31} className="form-control" value={payrollForm.cycleStartDay} onChange={(e) => setPayrollForm({ ...payrollForm, cycleStartDay: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Cycle End Day (of Next/Same Month)</label>
                    <input type="number" min={1} max={31} className="form-control" value={payrollForm.cycleEndDay} onChange={(e) => setPayrollForm({ ...payrollForm, cycleEndDay: e.target.value })} />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Half-Day Salary Percentage (%)</label>
                    <input type="number" min={0} max={100} className="form-control" value={payrollForm.halfDaySalaryPercent} onChange={(e) => setPayrollForm({ ...payrollForm, halfDaySalaryPercent: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Faculty Overtime Class Pay (₹ / class)</label>
                    <input type="number" min={0} className="form-control" value={payrollForm.overtimeClassAmount} onChange={(e) => setPayrollForm({ ...payrollForm, overtimeClassAmount: e.target.value })} />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Permanent Paid Leaves — Male</label>
                    <input type="number" min={0} max={31} className="form-control" value={payrollForm.permanentPaidLeavesMale} onChange={(e) => setPayrollForm({ ...payrollForm, permanentPaidLeavesMale: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Permanent Paid Leaves — Female</label>
                    <input type="number" min={0} max={31} className="form-control" value={payrollForm.permanentPaidLeavesFemale} onChange={(e) => setPayrollForm({ ...payrollForm, permanentPaidLeavesFemale: e.target.value })} />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>Probation Paid Leaves</label>
                    <input type="number" min={0} max={31} className="form-control" value={payrollForm.probationPaidLeaves} onChange={(e) => setPayrollForm({ ...payrollForm, probationPaidLeaves: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Min Days from Onboard to Cycle End</label>
                    <input type="number" min={0} max={31} className="form-control" value={payrollForm.minOnboardingDaysForPayroll} onChange={(e) => setPayrollForm({ ...payrollForm, minOnboardingDaysForPayroll: e.target.value })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingPayroll}>
                  {savingPayroll ? <><span className="spinner" /> Saving...</> : 'Save Payroll Settings'}
                </button>
              </form>
            )}

            {activeModal === 'videoJitsi' && (
              <form onSubmit={handleSaveVideo}>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                  Configure the Jitsi Meet server domain used for integrated video meetings (defaults to <code>meet.jit.si</code>).
                </p>
                <div className="form-group">
                  <label>Jitsi Server Domain</label>
                  <input
                    className="form-control"
                    placeholder="meet.jit.si"
                    value={videoForm.jitsiDomain}
                    onChange={(e) => setVideoForm({ ...videoForm, jitsiDomain: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingVideo}>
                  {savingVideo ? <><span className="spinner" /> Saving...</> : 'Save Jitsi Settings'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
