import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { EisenhowerBadge, StatusBadge } from './Badges';

const QUADRANT_META = {
  Q1: { title: 'Q1 — Do First', sub: 'Urgent & Important', color: 'var(--danger)' },
  Q2: { title: 'Q2 — Schedule', sub: 'Important, Not Urgent', color: 'var(--primary)' },
  Q3: { title: 'Q3 — Delegate', sub: 'Urgent, Not Important', color: 'var(--warning)' },
  Q4: { title: 'Q4 — Eliminate', sub: 'Neither Urgent nor Important', color: 'var(--text-muted)' },
};

export default function EisenhowerView() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dist, setDist] = useState(null);
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/eisenhower/distribution'), api.get('/tasks?limit=100')]).then(([d, t]) => {
      setDist(d);
      setTasks(t.tasks || []);
    });
  }, []);

  if (!dist) return <div className="card">Loading Eisenhower Matrix...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Eisenhower Priority Matrix</h2>
          <p>Target vs actual priority distribution (Frequently shifted tasks: {dist.frequentlyShiftedCount})</p>
        </div>
      </div>

      <div className="stats-grid">
        {dist.summary.map((item) => (
          <div className="stat-card" key={item.quadrant}>
            <div className="stat-label">{QUADRANT_META[item.quadrant].title}</div>
            <div className="stat-value" style={{ color: QUADRANT_META[item.quadrant].color }}>
              {item.actualPercent}% <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>/ {item.targetPercent}% target</span>
            </div>
            <div className="stat-sub">{item.count} tasks • {item.completed} completed • {item.overdue} overdue</div>
          </div>
        ))}
      </div>

      <div className="eisenhower-grid">
        {['Q1', 'Q2', 'Q3', 'Q4'].map((q) => {
          const qTasks = tasks.filter((t) => t.eisenhowerQuadrant === q);
          return (
            <div className="card" key={q}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <h3 style={{ color: QUADRANT_META[q].color }}>{QUADRANT_META[q].title}</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{QUADRANT_META[q].sub}</div>
                </div>
                <EisenhowerBadge quadrant={q} />
              </div>
              {qTasks.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No tasks in {q}.</p>
              ) : (
                qTasks.map((t) => {
                  const isMyTask = String(t.primaryOwnerId?._id || t.primaryOwnerId) === String(user?._id);
                  return (
                  <div
                    key={t._id}
                    onClick={() => navigate(isMyTask ? `/my-portal?taskId=${t._id}` : `/tasks?taskId=${t._id}`)}
                    style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', gap: 8, cursor: 'pointer' }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--primary)' }}>{t.taskCode} — {t.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.primaryOwnerId?.name} • Due {new Date(t.deadline).toLocaleDateString()}</div>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
