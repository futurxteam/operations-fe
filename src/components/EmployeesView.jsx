import { useEffect, useState } from 'react';
import { api } from '../api';
import PaginationBar from './PaginationBar';

export default function EmployeesView() {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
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
    employeeType: 'STAFF',
    lmsLink: { linked: false, lmsFacultyId: null, lmsEmail: null, syncedAt: null },
    departmentId: '',
    roleIds: [],
  });
  const [lmsStatus, setLmsStatus] = useState('');
  const [checkingLms, setCheckingLms] = useState(false);

  async function load(nextPage = page, nextLimit = limit) {
    const [uRes, dRes, rRes] = await Promise.all([
      api.get(`/users?page=${nextPage}&limit=${nextLimit}`),
      api.get('/departments?limit=100'),
      api.get('/roles?limit=100'),
    ]);
    setUsers(uRes.users || []);
    setTotal(uRes.total || 0);
    setTotalPages(uRes.totalPages || 1);
    setDepartments(dRes.departments || []);
    setRoles(rRes.roles || []);
  }

  useEffect(() => {
    load(page, limit);
  }, [page, limit]);

  async function handleCheckLms() {
    if (!form.email) {
      setLmsStatus('Enter faculty email first.');
      return;
    }
    setCheckingLms(true);
    setLmsStatus('');
    try {
      const res = await api.get(`/users/lms-faculty-lookup?email=${encodeURIComponent(form.email)}`);
      if (res.found && res.faculty) {
        setForm((prev) => ({
          ...prev,
          name: prev.name || res.faculty.name,
          lmsLink: {
            linked: true,
            lmsFacultyId: res.faculty.lmsFacultyId,
            lmsEmail: res.faculty.email,
            syncedAt: new Date().toISOString(),
          },
        }));
        setLmsStatus(`Verified in LMS: ${res.faculty.name} (${res.faculty.lmsFacultyId})`);
      } else {
        setLmsStatus(res.message || 'No matching faculty found in LMS.');
      }
    } catch (err) {
      setLmsStatus(err.message || 'LMS lookup failed');
    } finally {
      setCheckingLms(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/users', form);
      setShowCreate(false);
      setForm({
        employeeId: '',
        name: '',
        email: '',
        password: '',
        designation: 'Employee',
        employeeType: 'STAFF',
        lmsLink: { linked: false, lmsFacultyId: null, lmsEmail: null, syncedAt: null },
        departmentId: '',
        roleIds: [],
      });
      setLmsStatus('');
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
                <th>Type / LMS</th>
                <th>Department</th>
                <th>Roles</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty">No employees found.</td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td><strong>{u.employeeId}</strong></td>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.designation}</td>
                    <td>
                      <span className={`badge ${u.employeeType === 'FACULTY' ? 'badge-purple' : 'badge-slate'}`}>
                        {u.employeeType || 'STAFF'}
                      </span>
                      {u.lmsLink?.linked && (
                        <span className="badge badge-green" style={{ marginLeft: 4 }}>LMS Linked</span>
                      )}
                    </td>
                    <td>{u.departmentId?.name || '—'}</td>
                    <td>{(u.roleIds || []).map((r) => r.name).join(', ')}</td>
                    <td><span className={`badge ${u.status === 'ACTIVE' ? 'badge-green' : 'badge-slate'}`}>{u.status}</span></td>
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
              <div className="grid-2">
                <div className="form-group">
                  <label>Employee Type</label>
                  <select className="form-control" value={form.employeeType} onChange={(e) => setForm({ ...form, employeeType: e.target.value })}>
                    <option value="STAFF">Staff</option>
                    <option value="FACULTY">Faculty (LMS Linked)</option>
                  </select>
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
              </div>
              {form.employeeType === 'FACULTY' && (
                <div className="form-group" style={{ padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>LMS Faculty Verification</span>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={checkingLms} onClick={handleCheckLms}>
                      {checkingLms ? <><span className="spinner" /> Checking LMS...</> : 'Verify & Link with LMS'}
                    </button>
                  </div>
                  {lmsStatus && <div style={{ fontSize: '0.8rem', marginTop: 6, color: form.lmsLink?.linked ? 'var(--success)' : 'var(--text-muted)' }}>{lmsStatus}</div>}
                </div>
              )}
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
