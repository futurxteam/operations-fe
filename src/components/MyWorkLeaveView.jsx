import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { api } from '../api';
import CycleRangeBar from './CycleRangeBar';

function formatDuration(mins = 0) {
  const m = Math.max(0, Number(mins) || 0);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${String(rem).padStart(2, '0')}m`;
}

function LeaveStatusBadge({ status }) {
  const map = {
    PENDING: { cls: 'badge-amber', label: 'PENDING' },
    APPROVED: { cls: 'badge-green', label: 'APPROVED' },
    REJECTED: { cls: 'badge-red', label: 'REJECTED' },
    CANCELLED: { cls: 'badge-slate', label: 'CANCELLED' },
  };
  const item = map[status] || { cls: 'badge-slate', label: status || '—' };
  return <span className={`badge ${item.cls}`}>{item.label}</span>;
}

export default function MyWorkLeaveView() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [viewFrom, setViewFrom] = useState(searchParams.get('from') || '');
  const [viewTo, setViewTo] = useState(searchParams.get('to') || '');

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [leaveType, setLeaveType] = useState('PAID_LEAVE');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);

  const [showOtModal, setShowOtModal] = useState(false);
  const [otDate, setOtDate] = useState('');
  const [otCount, setOtCount] = useState(1);
  const [otTopic, setOtTopic] = useState('');
  const [submittingOt, setSubmittingOt] = useState(false);

  async function load(customFrom = viewFrom, customTo = viewTo) {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        ...(customFrom ? { from: customFrom } : {}),
        ...(customTo ? { to: customTo } : {}),
      }).toString();
      const res = await api.get(`/leaves/my${qs ? `?${qs}` : ''}`);
      setData(res);
      if (!customFrom && res.viewRange?.fromDate) setViewFrom(res.viewRange.fromDate);
      if (!customTo && res.viewRange?.toDate) setViewTo(res.viewRange.toDate);
      if (res.paidLeaveBalance?.noPaidLeaveLeft) {
        setLeaveType('UNPAID_LEAVE');
      } else {
        setLeaveType('PAID_LEAVE');
      }
      if (!fromDate && res.currentCycle?.fromDate) {
        const todayIst = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
        const clamped =
          todayIst >= res.currentCycle.fromDate && todayIst <= res.currentCycle.toDate
            ? todayIst
            : res.currentCycle.fromDate;
        setFromDate(clamped);
        setToDate(clamped);
        setOtDate(clamped);
      }
    } catch (err) {
      setError(err.message || 'Failed to load My Work & Leave');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleApply(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setMsg('');
    try {
      await api.post('/leaves/apply', {
        fromDate,
        toDate,
        leaveType,
        reason,
      });
      setReason('');
      setShowApplyModal(false);
      setMsg('Leave application submitted for approval.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to submit leave application');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id) {
    setError('');
    setMsg('');
    try {
      await api.patch(`/leaves/${id}/cancel`);
      setMsg('Leave request cancelled.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to cancel leave request');
    }
  }

  async function handleApplyOvertime(e) {
    e.preventDefault();
    setSubmittingOt(true);
    setError('');
    setMsg('');
    try {
      await api.post('/leaves/overtime/apply', {
        date: otDate,
        classCount: Number(otCount) || 1,
        topic: otTopic,
      });
      setOtTopic('');
      setOtCount(1);
      setShowOtModal(false);
      setMsg('Overtime class request submitted for approval.');
      await load(viewFrom, viewTo);
    } catch (err) {
      setError(err.message || 'Failed to submit overtime class');
    } finally {
      setSubmittingOt(false);
    }
  }

  async function handleCancelOvertime(id) {
    setError('');
    setMsg('');
    try {
      await api.patch(`/leaves/overtime/${id}/cancel`);
      setMsg('Overtime class request cancelled.');
      await load(viewFrom, viewTo);
    } catch (err) {
      setError(err.message || 'Failed to cancel overtime class');
    }
  }

  if (loading && !data) {
    return (
      <div className="card">
        <span className="spinner" style={{ marginRight: 8 }} />
        Loading My Work &amp; Leave...
      </div>
    );
  }

  const cycle = data?.currentCycle;
  const sla = data?.slaSummary;
  const balance = data?.paidLeaveBalance;
  const leaves = data?.leaves || [];
  const isFaculty = data?.user?.employeeType === 'FACULTY';
  const overtimeClasses = data?.overtimeClasses || [];
  const otSummary = data?.overtimeSummary;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>My Work &amp; Leave</h2>
          <p>
            Viewing: <strong>{data?.viewRange?.fromDate || viewFrom || '—'}</strong> to <strong>{data?.viewRange?.toDate || viewTo || '—'}</strong>
            {' • '}Active Leave Cycle: <strong>{cycle?.fromDate || '—'}</strong> to <strong>{cycle?.toDate || '—'}</strong>
            {data?.lastSyncedAt && ` • Last synced: ${new Date(data.lastSyncedAt).toLocaleString()}`}
          </p>
        </div>
      </div>

      <div className="card filter-bar" style={{ marginBottom: 16 }}>
        <CycleRangeBar
          fromDate={viewFrom}
          toDate={viewTo}
          setFromDate={setViewFrom}
          setToDate={setViewTo}
          currentCycle={data?.currentCycle}
          previousCycle={data?.previousCycle}
          onApply={(f, t) => load(f, t)}
          disabled={loading}
        />
      </div>

      {msg && <div className="alert-success" style={{ marginBottom: 16 }}>{msg}</div>}
      {error && <div className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Top Interactive Card View */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div
          className="card"
          onClick={() => {
            const qs = viewFrom && viewTo ? `?from=${encodeURIComponent(viewFrom)}&to=${encodeURIComponent(viewTo)}` : '';
            navigate(`/my-work-leave/attendance${qs}`);
          }}
          style={{
            cursor: 'pointer',
            border: '1px solid #bfdbfe',
            background: 'linear-gradient(135deg, #ffffff 0%, #eff6ff 100%)',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1.02rem', color: 'var(--primary)' }}>
                <Clock size={18} /> My Attendance
              </div>
              <span className="badge badge-blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                View Sub-page <ArrowRight size={13} />
              </span>
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Days Worked: <strong>{sla?.daysPunched ?? 0}</strong> / {data?.totalWorkingDays ?? 0} working days
              {!isFaculty && (
                <>
                  <br />
                  Time Status: <strong>{sla?.onTimeDays ?? 0}</strong> On Time • <strong>{sla?.lateDays ?? 0}</strong> Late • Avg <strong>{formatDuration(sla?.avgWorkMinutes)}</strong>
                </>
              )}
            </div>
          </div>
          <div style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}>
            Click to open filterable attendance logs &amp; sync →
          </div>
        </div>

        <div
          className="card"
          style={{
            border: balance?.noPaidLeaveLeft ? '1px solid #fca5a5' : '1px solid #d8b4fe',
            background: balance?.noPaidLeaveLeft
              ? 'linear-gradient(135deg, #ffffff 0%, #fef2f2 100%)'
              : 'linear-gradient(135deg, #ffffff 0%, #faf5ff 100%)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '1.02rem', color: balance?.noPaidLeaveLeft ? '#991b1b' : '#6b21a8' }}>
                <CalendarDays size={18} /> Paid Leave Balance
              </div>
              {balance?.noPaidLeaveLeft ? (
                <span className="badge badge-red">No paid leave left</span>
              ) : (
                <span className="badge" style={{ background: '#f3e8ff', color: '#6b21a8' }}>
                  {balance?.remaining ?? 0} left
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Allowed per cycle: <strong>{balance?.allowed ?? 0}</strong> day(s)
              <br />
              Approved: <strong>{balance?.approvedDays ?? 0}</strong> • Pending: <strong>{balance?.pendingDays ?? 0}</strong> • Remaining: <strong>{balance?.remaining ?? 0}</strong>
            </div>
          </div>
          <div style={{ marginTop: 12, fontSize: '0.8rem', color: balance?.noPaidLeaveLeft ? '#991b1b' : '#6b21a8', fontWeight: 600 }}>
            {balance?.noPaidLeaveLeft
              ? 'Paid leave quota finished for this cycle (Unpaid leave still allowed).'
              : `Valid within ${cycle?.fromDate} to ${cycle?.toDate}`}
          </div>
        </div>
      </div>

      {/* SLA Metrics */}
      {sla && (
        <div className="stats-grid" style={{ marginBottom: 20 }}>
          <div className="stat-card">
            <div className="stat-label">Total Days Worked SLA</div>
            <div className="stat-value" style={{ color: 'var(--primary)' }}>
              {sla.daysPunched} <span style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-muted)' }}>/ {data?.totalWorkingDays || 0}</span>
            </div>
            <div className="stat-sub">Cycle working days</div>
          </div>
          {!isFaculty && (
            <>
              <div className="stat-card">
                <div className="stat-label">Time Status (On-Time SLA)</div>
                <div className="stat-value" style={{ color: sla.onTimeRate >= 80 ? 'var(--success)' : 'var(--warning)' }}>
                  {sla.onTimeRate}%
                </div>
                <div className="stat-sub">
                  {sla.onTimeDays} On Time • {sla.lateDays} Late (Target {sla.sla.expectedArrivalTime} +{sla.sla.graceMinutes}m)
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Work Hours Status</div>
                <div className="stat-value">{formatDuration(sla.avgWorkMinutes)}</div>
                <div className="stat-sub">
                  Target {sla.sla.expectedWorkHours}h/day • {sla.halfDays} Half • {sla.singlePunchDays} Single
                </div>
              </div>
            </>
          )}
          {isFaculty && (
            <div className="stat-card">
              <div className="stat-label">Approved Overtime Classes</div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>
                {otSummary?.approvedClasses ?? 0}
              </div>
              <div className="stat-sub">
                +₹{(otSummary?.approvedAmount || 0).toLocaleString('en-IN')} (₹{otSummary?.ratePerClass || 150}/class)
              </div>
            </div>
          )}
          <div className="stat-card">
            <div className="stat-label">Paid Leave Status</div>
            <div className="stat-value" style={{ color: balance?.noPaidLeaveLeft ? 'var(--danger)' : '#6b21a8', fontSize: balance?.noPaidLeaveLeft ? '1.15rem' : '1.5rem' }}>
              {balance?.noPaidLeaveLeft ? 'No paid leave left' : `${balance?.remaining ?? 0} Left`}
            </div>
            <div className="stat-sub">
              Used {balance?.used ?? 0} of {balance?.allowed ?? 0} allowed
            </div>
          </div>
        </div>
      )}

      {/* Closed Apply for Leave Card */}
      <div
        className="card"
        onClick={() => setShowApplyModal(true)}
        style={{
          marginBottom: 20,
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarDays size={18} color="var(--primary)" /> Apply for Leave
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Cycle timeframe: <strong>{cycle?.fromDate}</strong> to <strong>{cycle?.toDate}</strong>
            {balance?.noPaidLeaveLeft
              ? ' • No paid leave left (Unpaid Leave available)'
              : ` • ${balance?.remaining ?? 0} paid leave day(s) remaining`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={(e) => {
            e.stopPropagation();
            setShowApplyModal(true);
          }}
        >
          <CheckCircle2 size={16} /> Apply for Leave
        </button>
      </div>

      {showApplyModal && (
        <div className="modal-backdrop" onClick={() => setShowApplyModal(false)}>
          <div className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Apply for Leave</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Cycle timeframe: <strong>{cycle?.fromDate}</strong> to <strong>{cycle?.toDate}</strong>
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowApplyModal(false)}>
                Close
              </button>
            </div>

            {balance?.noPaidLeaveLeft && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '0.86rem',
                  marginBottom: 14,
                }}
              >
                <AlertTriangle size={16} />
                <span><strong>No paid leave left</strong> for this cycle. You can still submit an Unpaid Leave application.</span>
              </div>
            )}

            <form onSubmit={handleApply}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
                <div className="form-group">
                  <label>From Date</label>
                  <input
                    type="date"
                    className="form-control"
                    required
                    min={cycle?.fromDate || ''}
                    max={cycle?.toDate || ''}
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      if (toDate && e.target.value > toDate) setToDate(e.target.value);
                    }}
                  />
                </div>
                <div className="form-group">
                  <label>To Date</label>
                  <input
                    type="date"
                    className="form-control"
                    required
                    min={fromDate || cycle?.fromDate || ''}
                    max={cycle?.toDate || ''}
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Leave Type</label>
                  <select
                    className="form-control"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value)}
                  >
                    <option value="PAID_LEAVE" disabled={balance?.noPaidLeaveLeft}>
                      {balance?.noPaidLeaveLeft ? 'Paid Leave (No paid leave left)' : `Paid Leave (${balance?.remaining ?? 0} left)`}
                    </option>
                    <option value="UNPAID_LEAVE">Unpaid Leave (Loss of Pay)</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: 8 }}>
                <label>Reason</label>
                <textarea
                  className="form-control"
                  rows={3}
                  required
                  placeholder="Briefly describe the reason for leave..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <CheckCircle2 size={16} /> {submitting ? 'Submitting...' : 'Submit Leave Application'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowApplyModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* My Leave Applications */}
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>My Leave Applications</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Working Days</th>
                <th>Type</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Reviewer / Note</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {leaves.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">No leave applications submitted yet.</td>
                </tr>
              ) : (
                leaves.map((lv) => (
                  <tr key={lv._id}>
                    <td><strong>{lv.fromDate}</strong></td>
                    <td><strong>{lv.toDate}</strong></td>
                    <td>{lv.daysCount}</td>
                    <td>
                      <span
                        className="badge"
                        style={
                          lv.leaveType === 'PAID_LEAVE'
                            ? { background: '#f3e8ff', color: '#6b21a8' }
                            : { background: '#f1f5f9', color: '#475569' }
                        }
                      >
                        {lv.leaveType === 'PAID_LEAVE' ? 'Paid Leave' : 'Unpaid Leave'}
                      </span>
                    </td>
                    <td style={{ maxWidth: 260 }}>{lv.reason}</td>
                    <td><LeaveStatusBadge status={lv.status} /></td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {lv.reviewedBy?.name ? `${lv.reviewedBy.name}${lv.reviewNote ? ` — ${lv.reviewNote}` : ''}` : '—'}
                    </td>
                    <td>
                      {lv.status === 'PENDING' ? (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCancel(lv._id)}>
                          Cancel
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isFaculty && (
        <>
          <div
            className="card"
            onClick={() => setShowOtModal(true)}
            style={{
              marginTop: 20,
              marginBottom: 20,
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={18} color="var(--success)" /> Overtime Classes (Faculty)
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Request extra classes taken within <strong>{cycle?.fromDate}</strong> to <strong>{cycle?.toDate}</strong> • ₹{otSummary?.ratePerClass || 150} per approved class
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={(e) => {
                e.stopPropagation();
                setShowOtModal(true);
              }}
            >
              + Request Overtime Class
            </button>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 style={{ margin: 0 }}>My Overtime Class Requests</h3>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Classes</th>
                    <th>Amount</th>
                    <th>Topic / Details</th>
                    <th>Status</th>
                    <th>Reviewer / Note</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {overtimeClasses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="table-empty">No overtime class requests submitted yet.</td>
                    </tr>
                  ) : (
                    overtimeClasses.map((ot) => (
                      <tr key={ot._id}>
                        <td><strong>{ot.date}</strong></td>
                        <td>{ot.classCount}</td>
                        <td>₹{Number(ot.totalAmount || 0).toLocaleString('en-IN')}</td>
                        <td style={{ maxWidth: 260 }}>{ot.topic}</td>
                        <td><LeaveStatusBadge status={ot.status} /></td>
                        <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          {ot.reviewedBy?.name ? `${ot.reviewedBy.name}${ot.reviewNote ? ` — ${ot.reviewNote}` : ''}` : '—'}
                        </td>
                        <td>
                          {ot.status === 'PENDING' ? (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCancelOvertime(ot._id)}>
                              Cancel
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {showOtModal && (
            <div className="modal-backdrop" onClick={() => setShowOtModal(false)}>
              <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <div>
                    <h3 style={{ margin: 0 }}>Request Overtime Class</h3>
                    <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      ₹{otSummary?.ratePerClass || 150} added per approved class
                    </p>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowOtModal(false)}>
                    Close
                  </button>
                </div>
                <form onSubmit={handleApplyOvertime}>
                  <div className="grid-2">
                    <div className="form-group">
                      <label>Class Date</label>
                      <input
                        type="date"
                        className="form-control"
                        required
                        min={cycle?.fromDate || ''}
                        max={cycle?.toDate || ''}
                        value={otDate}
                        onChange={(e) => setOtDate(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label>Number of Classes</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        className="form-control"
                        required
                        value={otCount}
                        onChange={(e) => setOtCount(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Class Topic / Batch Details</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      required
                      placeholder="Subject / batch / session details..."
                      value={otTopic}
                      onChange={(e) => setOtTopic(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                    <button type="submit" className="btn btn-primary" disabled={submittingOt}>
                      {submittingOt ? 'Submitting...' : 'Submit Overtime Request'}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setShowOtModal(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
