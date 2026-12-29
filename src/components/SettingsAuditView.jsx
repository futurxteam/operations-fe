import { useEffect, useState } from 'react';
import { api } from '../api';

export default function SettingsAuditView() {
  const [roles, setRoles] = useState([]);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState('roles');

  useEffect(() => {
    api.get('/roles').then((r) => setRoles(r.roles || [])).catch(() => {});
    api.get('/audit?limit=40').then((l) => setLogs(l.logs || [])).catch(() => {});
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Roles, Permissions & Audit Trail</h2>
          <p>Configurable RBAC permissions and immutable organizational activity history</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'roles' ? 'active' : ''}`} onClick={() => setTab('roles')}>Roles & Permissions</button>
        <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>Audit Logs</button>
      </div>

      {tab === 'roles' ? (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Scope</th>
                  <th>Permissions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r._id}>
                    <td><strong>{r.name}</strong></td>
                    <td><span className="badge badge-blue">{r.scope}</span></td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{(r.permissions || []).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l._id}>
                    <td>{new Date(l.createdAt).toLocaleString()}</td>
                    <td>{l.actorId?.name || 'System'}</td>
                    <td><strong>{l.action}</strong></td>
                    <td>{l.entityType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
