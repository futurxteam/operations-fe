import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { PdcaBadge, EisenhowerBadge, StatusBadge } from '../components/Badges';
import PaginationBar from '../components/PaginationBar';

export default function ReviewerDashboard() {
  const { user } = useAuth();
  const isOrgAdmin = Boolean(user?.isSystemAdmin || user?.scope === 'ORG');
  const [tasks, setTasks] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [comments, setComments] = useState({});
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState('');

  async function load(nextPage = page, nextLimit = limit) {
    const res = await api.get(`/tasks?status=SUBMITTED_FOR_REVIEW&includeAttachments=true&page=${nextPage}&limit=${nextLimit}`);
    const rows = res.tasks || [];
    setTasks(
      isOrgAdmin
        ? rows
        : rows.filter((t) => String(t.primaryOwnerId?._id || t.primaryOwnerId) !== String(user?._id))
    );
    setTotal(res.total || 0);
    setTotalPages(res.totalPages || 1);
  }

  useEffect(() => {
    load(page, limit);
  }, [page, limit]);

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
                  <th>Proof / Evidence</th>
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
                    <td>
                      {t.evidenceAttachments?.length > 0 ? (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {t.evidenceAttachments.map((att) => (
                            <a key={att._id} href={att.fileUrl} target="_blank" rel="noreferrer" className="badge badge-blue">
                              {att.fileName}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>None</span>
                      )}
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
