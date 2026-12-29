import { useEffect, useState } from 'react';
import { api } from '../api';

export default function DepartmentsView() {
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', description: '', headUserId: '' });

  async function load() {
    const [dRes, uRes] = await Promise.all([api.get('/departments'), api.get('/users?limit=100')]);
    setDepartments(dRes.departments || []);
    setUsers(uRes.users || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/departments', form);
      setForm({ name: '', code: '', description: '', headUserId: '' });
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Departments</h2>
          <p>Organize teams, assign department heads, and configure departmental scope</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Active Departments</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Department Head</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr key={d._id}>
                    <td><strong>{d.code}</strong></td>
                    <td>{d.name}</td>
                    <td>{d.headUserId?.name || 'Unassigned'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Create Department</h3>
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label>Department Name</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Code</label>
              <input className="form-control" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. MKT" required />
            </div>
            <div className="form-group">
              <label>Department Head</label>
              <select className="form-control" value={form.headUserId} onChange={(e) => setForm({ ...form, headUserId: e.target.value })}>
                <option value="">Select head...</option>
                {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
              </select>
            </div>
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? <><span className="spinner" /> Adding...</> : 'Add Department'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
