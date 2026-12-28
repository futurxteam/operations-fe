import { useEffect, useState } from 'react';
import { api } from '../api';
import { PdcaBadge, EisenhowerBadge, StatusBadge } from '../components/Badges';

export default function EmployeeDashboard() {
  const [portal, setPortal] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [progressForm, setProgressForm] = useState({ progressPercent: 0, status: 'IN_PROGRESS', comment: '', blockers: '' });
  const [submitNotes, setSubmitNotes] = useState('');
  const [message, setMessage] = useState('');
  const [busyKey, setBusyKey] = useState('');

  async function loadPortal() {
    const res = await api.get('/dashboards/my');
    setPortal(res);
  }

  useEffect(() => {
    loadPortal();
  }, []);

  async function handleProgressUpdate(e) {
    e.preventDefault();
    setBusyKey('update');
    try {
      await api.post(`/tasks/${selectedTask._id}/updates`, progressForm);
      setMessage('Progress updated.');
      setSelectedTask(null);
      await loadPortal();
    } finally {
      setBusyKey('');
    }
  }

  async function handleSubmitForReview(task) {
    setBusyKey(`submit-${task._id}`);
    try {
      await api.post(`/tasks/${task._id}/submit-review`, { submissionNotes: submitNotes || 'Ready for verification' });
      setMessage(`Task ${task.taskCode} submitted for reviewer verification.`);
      setSubmitNotes('');
      await loadPortal();
    } finally {
      setBusyKey('');
    }
  }

  if (!portal) return <div className="card">Loading your task portal...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>My Employee Task Portal</h2>
          <p>Track assigned tasks, collaborative items, deadlines, and submit evidence for verification</p>
        </div>
      </div>

      {message && <div className="alert-success">{message}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Assigned Tasks</div>
          <div className="stat-value">{portal.totalTasks}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending / Active</div>
          <div className="stat-value">{portal.pendingTasks}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Overdue</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>{portal.overdueTasks}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Verified Completed</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{portal.completedTasks}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ marginBottom: 12 }}>My Assigned Tasks</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Task</th>
                <th>PDCA</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Deadline</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(portal.assignedTasks || []).map((t) => (
                <tr key={t._id}>
                  <td><strong>{t.taskCode}</strong></td>
                  <td>{t.title}</td>
                  <td><PdcaBadge stage={t.pdcaStage} /></td>
                  <td><EisenhowerBadge quadrant={t.eisenhowerQuadrant} /></td>
                  <td><StatusBadge status={t.status} /></td>
                  <td>{t.progressPercent}%</td>
                  <td>{new Date(t.deadline).toLocaleDateString()}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    {t.status !== 'COMPLETED' && (
                      <>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setSelectedTask(t);
                            setProgressForm({
                              progressPercent: t.progressPercent,
                              status: t.status === 'NOT_STARTED' ? 'IN_PROGRESS' : t.status,
                              comment: '',
                              blockers: '',
                            });
                          }}
                        >
                          Update
                        </button>
                        {t.status !== 'SUBMITTED_FOR_REVIEW' && (
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={busyKey === `submit-${t._id}`}
                            onClick={() => handleSubmitForReview(t)}
                          >
                            {busyKey === `submit-${t._id}` ? <><span className="spinner" /> Submitting...</> : 'Submit Review'}
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Collaborative Tasks</h3>
        {portal.collaborativeTasks?.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No collaborative tasks assigned.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Title</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Deadline</th>
                </tr>
              </thead>
              <tbody>
                {portal.collaborativeTasks.map((t) => (
                  <tr key={t._id}>
                    <td>{t.taskCode}</td>
                    <td>{t.title}</td>
                    <td>{t.primaryOwnerId?.name}</td>
                    <td><StatusBadge status={t.status} /></td>
                    <td>{new Date(t.deadline).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedTask && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Update Progress — {selectedTask.taskCode}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedTask(null)}>Close</button>
            </div>
            <form onSubmit={handleProgressUpdate}>
              <div className="form-group">
                <label>Progress (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="form-control"
                  value={progressForm.progressPercent}
                  onChange={(e) => setProgressForm({ ...progressForm, progressPercent: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select
                  className="form-control"
                  value={progressForm.status}
                  onChange={(e) => setProgressForm({ ...progressForm, status: e.target.value })}
                >
                  <option value="NOT_STARTED">Not Started</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="ON_HOLD">On Hold</option>
                </select>
              </div>
              <div className="form-group">
                <label>Progress Description / Next Steps</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={progressForm.comment}
                  onChange={(e) => setProgressForm({ ...progressForm, comment: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Blockers (Optional)</label>
                <input
                  className="form-control"
                  value={progressForm.blockers}
                  onChange={(e) => setProgressForm({ ...progressForm, blockers: e.target.value })}
                />
              </div>
              <button className="btn btn-primary" type="submit" disabled={busyKey === 'update'}>
                {busyKey === 'update' ? <><span className="spinner" /> Saving...</> : 'Save Update'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
