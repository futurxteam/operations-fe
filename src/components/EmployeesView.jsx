import { useEffect, useState } from 'react';
import { api } from '../api';

export default function EmployeesView() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    name: '',
    email: '',
    password: '',
    designation: 'Employee',
    departmentId: '',
    roleIds: [],
  });

  async function load() {
    const [uRes, dRes, rRes] = await Promise.all([api.get('/users?limit=100'), api.get('/departments'), api.get('/roles')]);
    setUsers(uRes.users || []);
    setDepartments(dRes.departments || []);
    setRoles(rRes.roles || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/users', form);
      setShowCreate(false);
      setForm({ employeeId: '', name: '', email: '', password: '', designation: 'Employee', departmentId: '', roleIds: [] });
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Employees & Onboarding</h2>
          <p>Manage employee directory, department assignments, reporting hierarchy, and roles</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Onboard Employee</button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Emp ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Designation</th>
                <th>Department</th>
                <th>Roles</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.employeeId}</strong></td>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.designation}</td>
                  <td>{u.departmentId?.name || '—'}</td>
                  <td>{(u.roleIds || []).map((r) => r.name).join(', ')}</td>
                  <td><span className={`badge ${u.status === 'ACTIVE' ? 'badge-green' : 'badge-slate'}`}>{u.status}</span></td>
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
              <h3>Onboard New Employee</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>Close</button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="grid-2">
                <div className="form-group">
                  <label>Employee ID</label>
                  <input className="form-control" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Full Name</label>
                  <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Initial Password</label>
                  <input type="password" className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Designation</label>
                  <input className="form-control" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Department</label>
                  <select className="form-control" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                    <option value="">None</option>
                    {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  className="form-control"
                  value={form.roleIds[0] || ''}
                  onChange={(e) => setForm({ ...form, roleIds: e.target.value ? [e.target.value] : [] })}
                >
                  <option value="">Select role...</option>
                  {roles.map((r) => <option key={r._id} value={r._id}>{r.name} ({r.scope})</option>)}
                </select>
              </div>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? <><span className="spinner" /> Creating...</> : 'Create Employee'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
