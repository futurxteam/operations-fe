import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './Badges';
import PaginationBar from './PaginationBar';

export default function HandoverView() {
  const { user, hasPermission } = useAuth();
  const isOrgAdmin = Boolean(user?.isSystemAdmin || user?.scope === 'ORG' || hasPermission('employee.manage'));
  const canHandover = isOrgAdmin || hasPermission('employee.handover');
  const [users, setUsers] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [fromUserId, setFromUserId] = useState('');
  const [toUserId, setToUserId] = useState('');
  const [preview, setPreview] = useState(null);
  const [reason, setReason] = useState('Role Transition');
  const [deactivateFromUser, setDeactivateFromUser] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  async function load(nextPage = page, nextLimit = limit) {
    if (!canHandover) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [uRes, hRes, dRes] = await Promise.all([
        api.get('/users?limit=100'),
        api.get(`/handovers?page=${nextPage}&limit=${nextLimit}`),
        isOrgAdmin ? Promise.resolve({ departments: [] }) : api.get('/departments?limit=100'),
      ]);
      const allUsers = uRes.users || [];
      if (isOrgAdmin) {
        setUsers(allUsers);
      } else {
        const allowedDeptIds = new Set((dRes.departments || []).map((d) => String(d._id)));
        if (user?.departmentId) {
          allowedDeptIds.add(String(user.departmentId._id || user.departmentId));
        }
        setUsers(
          allUsers.filter((u) => {
            const uDept = String(u.departmentId?._id || u.departmentId || '');
            return uDept && allowedDeptIds.has(uDept);
          })
        );
      }
      setHandovers(hRes.handovers || []);
      setTotal(hRes.total || 0);
      setTotalPages(hRes.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page, limit);
  }, [page, limit]);

  async function loadPreview(uid) {
    setFromUserId(uid);
    if (!uid) {
      setPreview(null);
      return;
    }
    const res = await api.get(`/handovers/preview/${uid}`);
    setPreview(res);
  }

  async function executeHandover(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/handovers', {
        fromUserId,
        toUserId,
        taskIds: preview?.activeTasks?.map((t) => t._id) || [],
        meetingIds: preview?.ownedMeetings?.map((m) => m._id) || [],
        reason,
        deactivateFromUser,
      });
      setMsg('Handover completed while preserving all original owner & audit records.');
      setPreview(null);
      setFromUserId('');
      setToUserId('');
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  if (!canHandover) {
    return (
      <div className="card">
        <h3>Access Restricted</h3>
        <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
          Only Administrators and Department Heads can perform employee task handovers.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Employee Task Handover</h2>
          <p>Transfer active tasks and meeting ownership systematically without losing historical records</p>
        </div>
      </div>

      {msg && <div className="alert-success">{msg}</div>}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Execute Handover</h3>
          <form onSubmit={executeHandover}>
            <div className="form-group">
              <label>Outgoing / Transitioning Employee</label>
              <select className="form-control" value={fromUserId} onChange={(e) => loadPreview(e.target.value)} required>
                <option value="">Select employee...</option>
                {users.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.employeeId})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Receiving Employee</label>
              <select className="form-control" value={toUserId} onChange={(e) => setToUserId(e.target.value)} required>
                <option value="">Select recipient...</option>
                {users.filter((u) => u._id !== fromUserId).map((u) => (
                  <option key={u._id} value={u._id}>{u.name} ({u.employeeId})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Reason</label>
              <input className="form-control" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="form-group">
              <label>
                <input type="checkbox" checked={deactivateFromUser} onChange={(e) => setDeactivateFromUser(e.target.checked)} style={{ marginRight: 8 }} />
                Mark outgoing employee as TRANSFERRED
              </label>
            </div>
            <button className="btn btn-primary" type="submit" disabled={submitting || !fromUserId || !toUserId}>
              {submitting ? <><span className="spinner" /> Transferring...</> : 'Transfer All Active Responsibilities'}
            </button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Active Items Preview</h3>
          {!preview ? (
            <p style={{ color: 'var(--text-muted)' }}>Select an outgoing employee to inspect pending tasks & meetings.</p>
          ) : (
            <>
              <div style={{ marginBottom: 10 }}>
                <strong>Active Tasks ({preview.activeTasks.length})</strong>
                {preview.activeTasks.map((t) => (
                  <div key={t._id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{t.taskCode} — {t.title}</span>
                    <StatusBadge status={t.status} />
                  </div>
                ))}
              </div>
              <div>
                <strong>Owned Upcoming Meetings ({preview.ownedMeetings.length})</strong>
                {preview.ownedMeetings.map((m) => (
                  <div key={m._id} style={{ padding: '6px 0', fontSize: '0.86rem' }}>{m.meetingCode} — {m.title}</div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Handover History</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Tasks Transferred</th>
                <th>Reason</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="table-empty"><span className="spinner" /> Loading handover history...</td>
                </tr>
              ) : handovers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty">No handover records yet.</td>
                </tr>
              ) : (
                handovers.map((h) => (
                  <tr key={h._id}>
                    <td>{h.fromUserId?.name}</td>
                    <td>{h.toUserId?.name}</td>
                    <td>{h.reassignedTaskIds?.length || 0}</td>
                    <td>{h.reason}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(h.createdAt).toLocaleString()}</td>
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
    </div>
  );
}
