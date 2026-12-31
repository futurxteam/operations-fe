import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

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

export default function LeaveApprovalsView() {
  const { user, hasPermission } = useAuth();
  const isAdmin = Boolean(user?.isSystemAdmin || user?.scope === 'ORG' || hasPermission('organization.manage'));
  const [tab, setTab] = useState('LEAVES'); // 'LEAVES' | 'OVERTIME'
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [leaves, setLeaves] = useState([]);
  const [overtimeRequests, setOvertimeRequests] = useState([]);
  const [cycle, setCycle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [reviewTarget, setReviewTarget] = useState(null); // { item, kind, action }
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);

  async function load(status = statusFilter) {
    setLoading(true);
    setError('');
    try {
      const [lRes, oRes] = await Promise.all([
        api.get(`/leaves/approvals?status=${encodeURIComponent(status)}`),
        api.get(`/leaves/overtime/approvals?status=${encodeURIComponent(status)}`),
      ]);
      setLeaves(lRes.leaves || []);
      setOvertimeRequests(oRes.overtimeRequests || []);
      setCycle(lRes.currentCycle || null);
    } catch (err) {
      setError(err.message || 'Failed to load approval requests');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(statusFilter);
  }, [statusFilter]);

  async function handleConfirmReview(e) {
    e.preventDefault();
    if (!reviewTarget) return;
    setSaving(true);
    setError('');
    setMsg('');
    try {
      if (reviewTarget.kind === 'OVERTIME') {
        await api.patch(`/leaves/overtime/${reviewTarget.item._id}/review`, {
          action: reviewTarget.action,
          reviewNote,
        });
        setMsg(`Overtime class request ${reviewTarget.action.toLowerCase()}.`);
      } else {
        await api.patch(`/leaves/${reviewTarget.item._id}/review`, {
          action: reviewTarget.action,
          reviewNote,
        });
        setMsg(`Leave request ${reviewTarget.action.toLowerCase()}.`);
      }
      setReviewTarget(null);
      setReviewNote('');
      await load(statusFilter);
    } catch (err) {
      setError(err.message || 'Failed to review request');
    } finally {
      setSaving(false);
    }
  }

  const q = search.trim().toLowerCase();
  const filtered = leaves.filter(
    (lv) =>
      !q ||
      lv.userId?.name?.toLowerCase().includes(q) ||
      lv.userId?.employeeId?.toLowerCase().includes(q) ||
      lv.departmentId?.name?.toLowerCase().includes(q) ||
      lv.reason?.toLowerCase().includes(q)
  );
  const filteredOt = overtimeRequests.filter(
    (ot) =>
      !q ||
      ot.userId?.name?.toLowerCase().includes(q) ||
      ot.userId?.employeeId?.toLowerCase().includes(q) ||
      ot.departmentId?.name?.toLowerCase().includes(q) ||
      ot.topic?.toLowerCase().includes(q)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Leave Approvals</h2>
          <p>
            Review and approve/reject employee leave applications
            {cycle && ` • Active Cycle: ${cycle.fromDate} to ${cycle.toDate}`}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => load(statusFilter)}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {msg && <div className="alert-success" style={{ marginBottom: 16 }}>{msg}</div>}
      {error && <div className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="tabs" style={{ marginBottom: 12 }}>
        <button type="button" className={`tab-btn ${tab === 'LEAVES' ? 'active' : ''}`} onClick={() => setTab('LEAVES')}>
          Leave Applications ({filtered.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'OVERTIME' ? 'active' : ''}`} onClick={() => setTab('OVERTIME')}>
          Overtime Classes ({filteredOt.length})
        </button>
      </div>

      <div className="card filter-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((st) => (
            <button
              key={st}
              type="button"
              className={`tab-btn ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          className="form-control"
          style={{ minWidth: 220 }}
          placeholder="Search employee, dept, or reason..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        <div className="table-wrap">
          {tab === 'LEAVES' ? (
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Type</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="table-empty"><span className="spinner" /> Loading leave requests...</td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="table-empty">No leave requests found.</td>
                  </tr>
                ) : (
                  filtered.map((lv) => (
                    <tr key={lv._id}>
                      <td>
                        <strong>{lv.userId?.name || '—'}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {lv.userId?.employeeId} • {lv.userId?.designation}
                        </div>
                      </td>
                      <td>{lv.departmentId?.name || '—'}</td>
                      <td>
                        <strong>{lv.fromDate}</strong> to <strong>{lv.toDate}</strong>
                      </td>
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
                      <td style={{ maxWidth: 240 }}>{lv.reason}</td>
                      <td>
                        <LeaveStatusBadge status={lv.status} />
                        {lv.reviewedBy?.name && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                            by {lv.reviewedBy.name}
                          </div>
                        )}
                      </td>
                      <td>
                        {lv.status === 'PENDING' ? (
                          (lv.userId?.employeeType === 'HR' && !isAdmin) ? (
                            <span className="badge badge-slate">Admin Approval Only</span>
                          ) : (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => {
                                  setReviewTarget({ item: lv, kind: 'LEAVE', action: 'APPROVED' });
                                  setReviewNote('');
                                }}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ color: 'var(--danger)', borderColor: '#fca5a5' }}
                                onClick={() => {
                                  setReviewTarget({ item: lv, kind: 'LEAVE', action: 'REJECTED' });
                                  setReviewNote('');
                                }}
                              >
                                Reject
                              </button>
                            </div>
                          )
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{lv.reviewNote || '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Faculty</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Classes</th>
                  <th>Amount</th>
                  <th>Topic</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="table-empty"><span className="spinner" /> Loading overtime requests...</td>
                  </tr>
                ) : filteredOt.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="table-empty">No overtime class requests found.</td>
                  </tr>
                ) : (
                  filteredOt.map((ot) => (
                    <tr key={ot._id}>
                      <td>
                        <strong>{ot.userId?.name || '—'}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {ot.userId?.employeeId} • {ot.userId?.designation}
                        </div>
                      </td>
                      <td>{ot.departmentId?.name || '—'}</td>
                      <td><strong>{ot.date}</strong></td>
                      <td>{ot.classCount}</td>
                      <td>₹{Number(ot.totalAmount || 0).toLocaleString('en-IN')}</td>
                      <td style={{ maxWidth: 240 }}>{ot.topic}</td>
                      <td>
                        <LeaveStatusBadge status={ot.status} />
                        {ot.reviewedBy?.name && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                            by {ot.reviewedBy.name}
                          </div>
                        )}
                      </td>
                      <td>
                        {ot.status === 'PENDING' ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setReviewTarget({ item: ot, kind: 'OVERTIME', action: 'APPROVED' });
                                setReviewNote('');
                              }}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fca5a5' }}
                              onClick={() => {
                                setReviewTarget({ item: ot, kind: 'OVERTIME', action: 'REJECTED' });
                                setReviewNote('');
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{ot.reviewNote || '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {reviewTarget && (
        <div className="modal-backdrop" onClick={() => setReviewTarget(null)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {reviewTarget.action === 'APPROVED' ? 'Approve' : 'Reject'}{' '}
                {reviewTarget.kind === 'OVERTIME' ? 'Overtime Class' : 'Leave Request'}
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReviewTarget(null)}>Close</button>
            </div>
            <form onSubmit={handleConfirmReview}>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                <strong>{reviewTarget.item.userId?.name}</strong> —{' '}
                {reviewTarget.kind === 'OVERTIME'
                  ? `${reviewTarget.item.date} (${reviewTarget.item.classCount} class(es), ₹${reviewTarget.item.totalAmount})`
                  : `${reviewTarget.item.fromDate} to ${reviewTarget.item.toDate} (${reviewTarget.item.daysCount} working day(s))`}
              </p>
              <div className="form-group">
                <label>Review Note (Optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Add an optional note..."
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : reviewTarget.action === 'APPROVED' ? 'Confirm Approve' : 'Confirm Reject'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setReviewTarget(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
