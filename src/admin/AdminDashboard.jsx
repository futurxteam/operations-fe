import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { PdcaBadge, StatusBadge } from '../components/Badges';

export default function AdminDashboard() {
  const { user, hasPermission } = useAuth();
  const canViewAudit = hasPermission('audit.view');
  const canViewDeptPerf =
    hasPermission('department.view_all') ||
    hasPermission('report.department') ||
    user?.isSystemAdmin ||
    user?.scope === 'ORG' ||
    user?.scope === 'DEPARTMENT';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboards/organization')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card">Loading organization dashboard...</div>;
  if (!data) return <div className="alert-error">Unable to load dashboard data.</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Organization PDCA Overview</h2>
          <p>Real-time meetings, action plans, PDCA stages, and Eisenhower priority distribution</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {hasPermission('meeting.create') && (
            <Link to="/meetings" className="btn btn-primary">Schedule Meeting</Link>
          )}
          <Link to="/tasks" className="btn btn-secondary">View All Tasks</Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Meetings</div>
          <div className="stat-value">{data.totalMeetings}</div>
          <div className="stat-sub">{data.upcomingMeetings?.length || 0} upcoming</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Action Plans</div>
          <div className="stat-value">{data.totalTasks}</div>
          <div className="stat-sub">{data.pendingTasks} active/pending</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Verified Completed</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{data.completedTasks}</div>
          <div className="stat-sub">{data.completionRate}% completion rate</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Overdue Tasks</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>{data.overdueTasks}</div>
          <div className="stat-sub">Requires immediate attention</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ marginBottom: 14 }}>PDCA Activity Distribution</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {['PLAN', 'DO', 'CHECK', 'ACT'].map((stage) => (
              <div key={stage} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center' }}>
                <PdcaBadge stage={stage} />
                <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: 8 }}>{data.byPdca?.[stage] || 0}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Upcoming Meetings</h3>
          {data.upcomingMeetings?.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No upcoming scheduled meetings.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Meeting</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.upcomingMeetings.map((m) => (
                    <tr key={m._id}>
                      <td>
                        <Link to={`/meetings/${m._id}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                          {m.meetingCode} — {m.title}
                        </Link>
                      </td>
                      <td>{m.meetingType.replace(/_/g, ' ')}</td>
                      <td>{new Date(m.date).toLocaleDateString()}</td>
                      <td><StatusBadge status={m.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {(canViewDeptPerf || canViewAudit) && (
        <div className={canViewDeptPerf && canViewAudit ? 'grid-2' : ''}>
          {canViewDeptPerf && (
            <div className="card">
              <h3 style={{ marginBottom: 14 }}>Department Performance</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Total</th>
                      <th>Completed</th>
                      <th>Overdue</th>
                      <th>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.tasksByDepartment || []).map((d) => (
                      <tr key={d.departmentId}>
                        <td><strong>{d.name}</strong> ({d.code})</td>
                        <td>{d.totalTasks}</td>
                        <td>{d.completedTasks}</td>
                        <td style={{ color: d.overdueTasks > 0 ? 'var(--danger)' : 'inherit' }}>{d.overdueTasks}</td>
                        <td>{d.completionRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {canViewAudit && (
            <div className="card">
              <h3 style={{ marginBottom: 14 }}>Recent Audit Activity</h3>
              {(data.recentActivities || []).map((a) => (
                <div key={a._id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: '0.84rem' }}>
                  <strong>{a.actorId?.name || 'System'}</strong> — {a.action.replace(/_/g, ' ')} ({a.entityType})
                  <span style={{ float: 'right', color: 'var(--text-muted)' }}>
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
