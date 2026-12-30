import { useEffect, useState } from 'react';
import { api } from '../api';
import PaginationBar from './PaginationBar';

export default function DepartmentsView() {
  const [departments, setDepartments] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [users, setUsers] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', code: '', description: '', headUserId: '' });
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', code: '', description: '', headUserId: '' });

  async function load(nextPage = page, nextLimit = limit) {
    setLoading(true);
    try {
      const [dRes, uRes] = await Promise.all([
        api.get(`/departments?page=${nextPage}&limit=${nextLimit}`),
        api.get('/users?limit=100'),
      ]);
      setDepartments(dRes.departments || []);
      setTotal(dRes.total || 0);
      setTotalPages(dRes.totalPages || 1);
      setUsers(uRes.users || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page, limit);
  }, [page, limit]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/departments', form);
      setForm({ name: '', code: '', description: '', headUserId: '' });
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to create department');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(dept) {
    setShowCreate(false);
    setError('');
    setEditingDept(dept);
    setEditForm({
      name: dept.name || '',
      code: dept.code || '',
      description: dept.description || '',
      headUserId: dept.headUserId?._id || dept.headUserId || '',
    });
  }

  async function handleUpdate(e) {
    e.preventDefault();
    if (!editingDept) return;
    setError('');
    setSubmitting(true);
    try {
      await api.put(`/departments/${editingDept._id}`, editForm);
      setEditingDept(null);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update department');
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
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditingDept(null);
            setError('');
            setShowCreate((prev) => !prev);
          }}
        >
          {showCreate ? 'Close' : '+ Add Department'}
        </button>
      </div>

      {error && <div className="alert-error" style={{ marginBottom: 14 }}>{error}</div>}

      {showCreate && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3>Create Department</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>Close</button>
          </div>
          <form onSubmit={handleCreate}>
            <div className="grid-2">
              <div className="form-group">
                <label>Department Name</label>
                <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Code</label>
                <input className="form-control" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. MKT" required />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>Description</label>
                <input className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional description" />
              </div>
              <div className="form-group">
                <label>Department Head</label>
                <select className="form-control" value={form.headUserId} onChange={(e) => setForm({ ...form, headUserId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {users.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.designation || u.email})</option>)}
                </select>
              </div>
            </div>
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? <><span className="spinner" /> Adding...</> : 'Add Department'}
            </button>
          </form>
        </div>
      )}

      {editingDept && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3>Edit Department — {editingDept.code}</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingDept(null)}>Cancel</button>
          </div>
          <form onSubmit={handleUpdate}>
            <div className="grid-2">
              <div className="form-group">
                <label>Department Name</label>
                <input className="form-control" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Code</label>
                <input className="form-control" value={editForm.code} onChange={(e) => setEditForm({ ...editForm, code: e.target.value })} required />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>Description</label>
                <input className="form-control" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Optional description" />
              </div>
              <div className="form-group">
                <label>Department Head</label>
                <select className="form-control" value={editForm.headUserId} onChange={(e) => setEditForm({ ...editForm, headUserId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {users.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.designation || u.email})</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? <><span className="spinner" /> Saving...</> : 'Save Changes'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingDept(null)} disabled={submitting}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Active Departments</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Department Head</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="table-empty"><span className="spinner" /> Loading departments...</td>
                </tr>
              ) : departments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="table-empty">No departments created yet.</td>
                </tr>
              ) : (
                departments.map((d) => (
                  <tr key={d._id}>
                    <td><strong>{d.code}</strong></td>
                    <td>{d.name}</td>
                    <td>{d.headUserId?.name || 'Unassigned'}</td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(d)}>
                        {d.headUserId ? 'Edit / Change Head' : 'Edit / Assign Head'}
                      </button>
                    </td>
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
