import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { PdcaBadge, EisenhowerBadge, StatusBadge } from './Badges';

export default function TasksView() {
  const { hasPermission } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ pdcaStage: '', eisenhowerQuadrant: '', status: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    primaryOwnerId: '',
    departmentId: '',
    reviewerId: '',
    deadline: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    pdcaStage: 'DO',
    eisenhowerQuadrant: 'Q2',
    taskCategory: 'OPERATIONAL',
  });

  async function load() {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(filters).filter(([, v]) => Boolean(v)))
    ).toString();
    const [tRes, uRes, dRes] = await Promise.all([
      api.get(`/tasks?limit=50${qs ? `&${qs}` : ''}`),
      api.get('/users?limit=100'),
      api.get('/departments'),
    ]);
    setTasks(tRes.tasks || []);
    setUsers(uRes.users || []);
    setDepartments(dRes.departments || []);
  }

  useEffect(() => {
    load();
  }, [filters.pdcaStage, filters.eisenhowerQuadrant, filters.status]);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/tasks', form);
      setShowCreate(false);
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function openDetail(taskId) {
    const res = await api.get(`/tasks/${taskId}`);
    setDetail(res);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Action Plans & Tasks</h2>
          <p>Traceable tasks linked to meetings, decisions, PDCA stages, and Eisenhower priorities</p>
        </div>
        {hasPermission('task.create') && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ New Task</button>
        )}
      </div>

      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <select className="form-control" style={{ width: 170 }} value={filters.pdcaStage} onChange={(e) => setFilters({ ...filters, pdcaStage: e.target.value })}>
          <option value="">All PDCA Stages</option>
          <option value="PLAN">PLAN</option>
          <option value="DO">DO</option>
          <option value="CHECK">CHECK</option>
          <option value="ACT">ACT</option>
        </select>
        <select className="form-control" style={{ width: 180 }} value={filters.eisenhowerQuadrant} onChange={(e) => setFilters({ ...filters, eisenhowerQuadrant: e.target.value })}>
          <option value="">All Quadrants</option>
          <option value="Q1">Q1 — Do First</option>
          <option value="Q2">Q2 — Schedule</option>
          <option value="Q3">Q3 — Delegate</option>
          <option value="Q4">Q4 — Eliminate</option>
        </select>
        <select className="form-control" style={{ width: 200 }} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All Statuses</option>
          <option value="NOT_STARTED">Not Started</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="SUBMITTED_FOR_REVIEW">Submitted for Review</option>
          <option value="COMPLETED">Completed</option>
          <option value="REOPENED">Reopened</option>
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Owner</th>
                <th>Department</th>
                <th>PDCA</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Deadline</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t._id} style={{ cursor: 'pointer' }} onClick={() => openDetail(t._id)}>
                  <td><strong>{t.taskCode}</strong></td>
                  <td style={{ color: 'var(--primary)', fontWeight: 600 }}>{t.title}</td>
                  <td>{t.primaryOwnerId?.name}</td>
                  <td>{t.departmentId?.name || '—'}</td>
                  <td><PdcaBadge stage={t.pdcaStage} /></td>
                  <td><EisenhowerBadge quadrant={t.eisenhowerQuadrant} /></td>
                  <td><StatusBadge status={t.status} /></td>
                  <td>{t.progressPercent}%</td>
                  <td>{new Date(t.deadline).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Create Action Plan Task</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>Close</button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label>Title</label>
                <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Primary Owner</label>
                  <select className="form-control" value={form.primaryOwnerId} onChange={(e) => setForm({ ...form, primaryOwnerId: e.target.value })} required>
                    <option value="">Select owner...</option>
                    {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Department</label>
                  <select className="form-control" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                    <option value="">Select department...</option>
                    {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>PDCA Stage</label>
                  <select className="form-control" value={form.pdcaStage} onChange={(e) => setForm({ ...form, pdcaStage: e.target.value })}>
                    <option value="PLAN">PLAN</option>
                    <option value="DO">DO</option>
                    <option value="CHECK">CHECK</option>
                    <option value="ACT">ACT</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Eisenhower Quadrant</label>
                  <select className="form-control" value={form.eisenhowerQuadrant} onChange={(e) => setForm({ ...form, eisenhowerQuadrant: e.target.value })}>
                    <option value="Q1">Q1 — Urgent & Important</option>
                    <option value="Q2">Q2 — Important, Not Urgent</option>
                    <option value="Q3">Q3 — Urgent, Not Important</option>
                    <option value="Q4">Q4 — Neither</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Reviewer</label>
                  <select className="form-control" value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })}>
                    <option value="">Default (Creator)</option>
                    {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Deadline</label>
                  <input type="date" className="form-control" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} required />
                </div>
              </div>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? <><span className="spinner" /> Creating...</> : 'Create Task'}
              </button>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>{detail.task.taskCode} — {detail.task.title}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setDetail(null)}>Close</button>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: 12 }}>{detail.task.description}</p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <PdcaBadge stage={detail.task.pdcaStage} />
              <EisenhowerBadge quadrant={detail.task.eisenhowerQuadrant} />
              <StatusBadge status={detail.task.status} />
            </div>
            <h4 style={{ marginBottom: 8 }}>Chronological Progress & Audit Updates</h4>
            {detail.updates.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No progress updates yet.</p>
            ) : (
              detail.updates.map((u) => (
                <div key={u._id} style={{ padding: 8, borderBottom: '1px solid var(--border)', fontSize: '0.83rem' }}>
                  <strong>{u.updatedBy?.name}</strong> ({u.progressPercent}% — {u.statusSnapshot})
                  <div>{u.comment}</div>
                  {u.blockers && <div style={{ color: 'var(--danger)' }}>Blocker: {u.blockers}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
