import { useEffect, useState } from 'react';
import { api } from '../api';
import { PdcaBadge, EisenhowerBadge, StatusBadge } from '../components/Badges';

export default function ReviewerDashboard() {
  const [tasks, setTasks] = useState([]);
  const [comments, setComments] = useState({});
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState('');

  async function load() {
    const res = await api.get('/tasks?status=SUBMITTED_FOR_REVIEW&limit=50');
    setTasks(res.tasks || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleReview(taskId, decision) {
    setBusyId(`${taskId}-${decision}`);
    try {
      await api.post(`/tasks/${taskId}/reviews`, {
        decision,
        comments: comments[taskId] || (decision === 'APPROVED' ? 'Verified and approved' : 'Needs revision'),
      });
      setMsg(`Task review recorded as ${decision}.`);
      await load();
    } finally {
      setBusyId('');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Task Verification & Approval Queue</h2>
          <p>Verify employee-submitted completions before marking them officially completed</p>
        </div>
      </div>

      {msg && <div className="alert-success">{msg}</div>}

      <div className="card">
        {tasks.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No tasks currently awaiting verification.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Task</th>
                  <th>Owner</th>
                  <th>PDCA / Priority</th>
                  <th>Status</th>
                  <th>Reviewer Comments</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t._id}>
                    <td><strong>{t.taskCode}</strong></td>
                    <td>{t.title}</td>
                    <td>{t.primaryOwnerId?.name}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <PdcaBadge stage={t.pdcaStage} />
                      <EisenhowerBadge quadrant={t.eisenhowerQuadrant} />
                    </td>
                    <td><StatusBadge status={t.status} /></td>
                    <td>
                      <input
                        className="form-control"
                        placeholder="Feedback / verification notes..."
                        value={comments[t._id] || ''}
                        onChange={(e) => setComments({ ...comments, [t._id]: e.target.value })}
                      />
                    </td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="btn btn-success btn-sm"
                        disabled={busyId.startsWith(`${t._id}-`)}
                        onClick={() => handleReview(t._id, 'APPROVED')}
                      >
                        {busyId === `${t._id}-APPROVED` ? <><span className="spinner" /> Approving...</> : 'Approve'}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        disabled={busyId.startsWith(`${t._id}-`)}
                        onClick={() => handleReview(t._id, 'REJECTED')}
                      >
                        {busyId === `${t._id}-REJECTED` ? <><span className="spinner" /> Rejecting...</> : 'Reject'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
