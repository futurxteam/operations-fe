import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import CycleRangeBar from './CycleRangeBar';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DAY_STYLE = {
  PRESENT: { bg: '#dcfce7', border: '#86efac', color: '#166534', label: 'Present' },
  PAID_LEAVE: { bg: '#f3e8ff', border: '#d8b4fe', color: '#6b21a8', label: 'Paid Leave' },
  HALF_DAY: { bg: '#ffedd5', border: '#fdba74', color: '#9a3412', label: 'Half Day' },
  ABSENT: { bg: '#fee2e2', border: '#fca5a5', color: '#991b1b', label: 'Absent' },
  NON_WORKING: { bg: '#f1f5f9', border: '#cbd5e1', color: '#64748b', label: 'Off Day' },
};

export default function PayrollDetailView() {
  const { userId } = useParams();
  const [searchParams] = useSearchParams();
  const [fromDate, setFromDate] = useState(searchParams.get('from') || '');
  const [toDate, setToDate] = useState(searchParams.get('to') || '');
  const [data, setData] = useState(null);
  const [salaryInput, setSalaryInput] = useState('');
  const [skipAttendance, setSkipAttendance] = useState(false);
  const [savingSalary, setSavingSalary] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [editingDayStatus, setEditingDayStatus] = useState(false);
  const [overrideStatus, setOverrideStatus] = useState('PRESENT');
  const [overrideNote, setOverrideNote] = useState('');
  const [savingDay, setSavingDay] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  async function load(customFrom = fromDate, customTo = toDate, doSync = false) {
    if (doSync) setSyncing(true);
    else setLoading(true);
    setErrMsg('');
    if (doSync) setMsg('');
    try {
      const qs = new URLSearchParams({
        ...(customFrom ? { from: customFrom } : {}),
        ...(customTo ? { to: customTo } : {}),
        ...(doSync ? { sync: 'true' } : {}),
      }).toString();
      const res = await api.get(`/payroll/employee/${userId}${qs ? `?${qs}` : ''}`);
      setData(res);
      setSalaryInput(String(res.summary?.monthlySalary ?? 0));
      setSkipAttendance(Boolean(res.user?.payrollSkipAttendance));
      if (!customFrom && res.fromDate) setFromDate(res.fromDate);
      if (!customTo && res.toDate) setToDate(res.toDate);
      if (doSync && res.syncInfo) {
        if (res.syncInfo.error) {
          setErrMsg(res.syncInfo.error);
        } else if (res.syncInfo.skipped) {
          setMsg(`Using cached DB data — last synced less than 10 min ago. Next API sync available in ${res.syncInfo.nextSyncInMinutes} min.`);
        } else if (res.syncInfo.synced) {
          setMsg(`Synced ${res.syncInfo.syncedDays || 0} day record(s) from Hik-Connect.`);
        }
      }
    } catch (err) {
      setErrMsg(err.message || 'Failed to load employee payroll');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }

  useEffect(() => {
    load();
  }, [userId]);

  async function handleToggleSkipAttendance() {
    const nextVal = !skipAttendance;
    setSkipAttendance(nextVal);
    setSavingSalary(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put(`/payroll/employee/${userId}/salary`, {
        monthlySalary: Number(salaryInput) || 0,
        payrollSkipAttendance: nextVal,
      });
      setMsg(nextVal ? 'Attendance turned off — Fixed amount is fully receivable.' : 'Attendance tracking enabled for payroll.');
      await load(fromDate, toDate);
    } catch (err) {
      setSkipAttendance(!nextVal);
      setErrMsg(err.message || 'Failed to update attendance mode');
    } finally {
      setSavingSalary(false);
    }
  }

  async function handleSaveSalary(e) {
    e.preventDefault();
    setSavingSalary(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.put(`/payroll/employee/${userId}/salary`, {
        monthlySalary: Number(salaryInput) || 0,
        payrollSkipAttendance: skipAttendance,
      });
      setMsg(skipAttendance ? 'Fixed payout saved (attendance deductions turned off).' : 'Monthly salary updated.');
      await load(fromDate, toDate);
    } catch (err) {
      setErrMsg(err.message || 'Failed to update salary');
    } finally {
      setSavingSalary(false);
    }
  }

  async function handleSaveDayOverride(e) {
    e.preventDefault();
    if (!selectedDay) return;
    setSavingDay(true);
    setMsg('');
    setErrMsg('');
    try {
      await api.patch(`/payroll/employee/${userId}/day`, {
        date: selectedDay.date,
        status: overrideStatus,
        note: overrideNote,
      });
      setSelectedDay(null);
      setMsg(`Updated ${selectedDay.date} to ${overrideStatus}.`);
      await load(fromDate, toDate);
    } catch (err) {
      setErrMsg(err.message || 'Failed to update day status');
    } finally {
      setSavingDay(false);
    }
  }

  if (loading && !data) {
    return <div className="card"><span className="spinner" style={{ marginRight: 8 }} />Loading employee payroll calendar...</div>;
  }

  const emp = data?.user;
  const summary = data?.summary;
  const calendar = data?.calendar || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ fontSize: '0.84rem', marginBottom: 4 }}>
            <Link to="/payroll" style={{ color: 'var(--primary)' }}>← Back to Payroll List</Link>
          </div>
          <h2>{emp?.name} ({emp?.employeeId})</h2>
          <p>
            {emp?.departmentId?.name || '—'} • {emp?.designation} • Cycle: <strong>{data?.fromDate}</strong> to <strong>{data?.toDate}</strong>
            {data?.syncInfo?.lastSyncedAt && ` • Last synced: ${new Date(data.syncInfo.lastSyncedAt).toLocaleString()}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary" disabled={loading || syncing} onClick={() => load(fromDate, toDate, true)}>
          {syncing ? <><span className="spinner" /> Syncing...</> : 'Refresh / Sync'}
        </button>
      </div>

      {msg && <div className="alert-success">{msg}</div>}
      {errMsg && <div className="alert-error">{errMsg}</div>}

      <div className="card filter-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <CycleRangeBar
          fromDate={fromDate}
          toDate={toDate}
          setFromDate={setFromDate}
          setToDate={setToDate}
          currentCycle={data?.currentCycle}
          previousCycle={data?.previousCycle}
          onApply={(f, t) => load(f, t, false)}
          disabled={loading || syncing}
        />

        <form onSubmit={handleSaveSalary} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            role="switch"
            aria-checked={skipAttendance}
            disabled={savingSalary}
            onClick={handleToggleSkipAttendance}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 999,
              border: `1px solid ${skipAttendance ? '#2563eb' : 'var(--border)'}`,
              background: skipAttendance ? '#eff6ff' : '#f8fafc',
              color: skipAttendance ? '#1d4ed8' : 'var(--text-primary)',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: 34,
                height: 18,
                borderRadius: 999,
                background: skipAttendance ? '#2563eb' : '#cbd5e1',
                position: 'relative',
                transition: 'background 0.15s ease',
                display: 'inline-block',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: 2,
                  left: skipAttendance ? 18 : 2,
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: '#fff',
                  transition: 'left 0.15s ease',
                }}
              />
            </span>
            Attendance Off (Fixed Pay)
          </button>
          <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            {skipAttendance ? 'Fixed Amount (₹):' : 'Monthly Salary (₹):'}
          </label>
          <input
            type="number"
            min={0}
            className="form-control"
            style={{ width: 140 }}
            value={salaryInput}
            onChange={(e) => setSalaryInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={savingSalary}>
            {savingSalary ? 'Saving...' : 'Update Salary'}
          </button>
        </form>
      </div>

      {summary && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Monthly Salary (30-Day Basis)</div>
            <div className="stat-value">₹{summary.monthlySalary.toLocaleString('en-IN')}</div>
            <div className="stat-sub">₹{summary.perDaySalary.toLocaleString('en-IN')} / day (÷ 30)</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Working Days</div>
            <div className="stat-value">{summary.totalWorkingDays}</div>
            <div className="stat-sub">Deduction: {summary.deductionDays ?? 0} day(s)</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Present / Paid Leave / Half / Absent</div>
            <div className="stat-value" style={{ fontSize: '1.25rem' }}>
              <span style={{ color: '#166534' }}>{summary.presentDays}P</span>{' / '}
              <span style={{ color: '#6b21a8' }}>{summary.paidLeaveDays || 0}PL</span>{' / '}
              <span style={{ color: '#9a3412' }}>{summary.halfDays}H</span>{' / '}
              <span style={{ color: '#991b1b' }}>{summary.absentDays}A</span>
            </div>
            <div className="stat-sub">
              Half-day: {summary.halfDaySalaryPercent}% • Paid Leave: {summary.allowedPaidLeaves ?? 0}d
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Receivable Salary</div>
            <div className="stat-value" style={{ color: summary.forwardedToNextCycle ? 'var(--warning)' : 'var(--success)' }}>
              ₹{summary.receivableSalary.toLocaleString('en-IN')}
            </div>
            <div className="stat-sub">
              {summary.payrollSkipAttendance
                ? 'Fixed payout (attendance off)'
                : summary.forwardedToNextCycle
                ? `Forwarded to next cycle (< ${summary.minOnboardingDays}d from onboard)`
                : (summary.overtimePay || 0) > 0
                ? `Includes +₹${summary.overtimePay.toLocaleString('en-IN')} (${summary.overtimeClasses} OT classes)`
                : 'Net payable'}
            </div>
          </div>
        </div>
      )}

      {summary?.payrollSkipAttendance ? (
        <div className="card">
          <h3>Fixed Pay Mode Active</h3>
          <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
            Attendance deductions are turned off for this employee. They will receive{' '}
            <strong>₹{(summary.monthlySalary || 0).toLocaleString('en-IN')}</strong> every cycle (included in Total Receivable Payroll).
          </p>
        </div>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3>Attendance &amp; Payroll Calendar</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Click any working day to view Check-In/Out or adjust its status.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: '0.78rem' }}>
              <span className="badge badge-green">Present</span>
              <span className="badge badge-purple">Paid Leave</span>
              <span className="badge badge-amber">Half Day</span>
              <span className="badge badge-red">Absent</span>
              <span className="badge badge-slate">Non-Working</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 10 }}>
            {calendar.map((day) => {
              const st = DAY_STYLE[day.dayStatus] || DAY_STYLE.NON_WORKING;
              return (
                <button
                  key={day.date}
                  type="button"
                  disabled={!day.isWorkingDay}
                  onClick={() => {
                    setSelectedDay(day);
                    setEditingDayStatus(false);
                    setOverrideStatus(day.dayStatus === 'NON_WORKING' ? 'PRESENT' : day.dayStatus);
                    setOverrideNote(day.note || '');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 10,
                    background: st.bg,
                    border: `1px solid ${st.border}`,
                    color: st.color,
                    cursor: day.isWorkingDay ? 'pointer' : 'default',
                    opacity: day.isWorkingDay ? 1 : 0.75,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700 }}>
                    <span>{day.date.slice(5)}</span>
                    <span>{WEEKDAY_NAMES[day.weekday]}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', marginTop: 4 }}>
                    {st.label} {day.isManual ? '✎' : ''}
                  </div>
                  {day.checkIn && (
                    <div style={{ fontSize: '0.72rem', marginTop: 4 }}>
                      In: {day.checkIn.slice(0, 5)} {day.checkOut ? `• Out: ${day.checkOut.slice(0, 5)}` : ''}
                    </div>
                  )}
                  {day.note && (
                    <div style={{ fontSize: '0.7rem', marginTop: 2, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {day.note}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selectedDay && (
        <div className="modal-backdrop" onClick={() => !savingDay && setSelectedDay(null)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Day Details — {selectedDay.date}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedDay(null)}>Close</button>
            </div>

            <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)', marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>Status</span>
                <span
                  className="badge"
                  style={{
                    background: (DAY_STYLE[selectedDay.dayStatus] || DAY_STYLE.NON_WORKING).bg,
                    color: (DAY_STYLE[selectedDay.dayStatus] || DAY_STYLE.NON_WORKING).color,
                  }}
                >
                  {(DAY_STYLE[selectedDay.dayStatus] || DAY_STYLE.NON_WORKING).label}
                  {selectedDay.isManual ? ' (Manual)' : ''}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, fontSize: '0.84rem' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Check-In</div>
                  <strong>{selectedDay.checkIn || '—'}</strong>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Check-Out</div>
                  <strong>{selectedDay.checkOut || '—'}</strong>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Work Duration</div>
                  <strong>
                    {selectedDay.workMinutes
                      ? `${Math.floor(selectedDay.workMinutes / 60)}h ${String(selectedDay.workMinutes % 60).padStart(2, '0')}m`
                      : '—'}
                  </strong>
                </div>
              </div>
              {selectedDay.note && (
                <div style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Note: <strong>{selectedDay.note}</strong>
                </div>
              )}
            </div>

            {!editingDayStatus ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-primary" onClick={() => setEditingDayStatus(true)}>
                  Change Status
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedDay(null)}>
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveDayOverride}>
                <div className="form-group">
                  <label>Payroll Day Status</label>
                  <select className="form-control" value={overrideStatus} onChange={(e) => setOverrideStatus(e.target.value)}>
                    <option value="PRESENT">Present (Green — 100%)</option>
                    <option value="PAID_LEAVE">Paid Leave (Violet — 100%)</option>
                    <option value="HALF_DAY">Half Day (Orange — {data?.payrollConfig?.halfDaySalaryPercent ?? 50}%)</option>
                    <option value="ABSENT">Absent (Red — 0%)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Note / Reason (Optional)</label>
                  <input
                    className="form-control"
                    placeholder="e.g. Approved leave, biometric missed, half-day permission"
                    value={overrideNote}
                    onChange={(e) => setOverrideNote(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={savingDay}>
                    {savingDay ? <><span className="spinner" /> Saving...</> : 'Save & Recalculate'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setEditingDayStatus(false)} disabled={savingDay}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
