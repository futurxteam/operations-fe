import { useEffect, useState } from 'react';
import { api } from '../api';
import PaginationBar from './PaginationBar';

const ADMIN_ROLE_SLUGS = new Set(['super_admin', 'organization_admin', 'meeting_admin']);

function isRoleAdmin(role) {
  if (!role) return false;
  return ADMIN_ROLE_SLUGS.has(role.slug) || String(role.name || '').toLowerCase().includes('admin');
}

export default function EmployeesView() {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    designation: '',
    departmentId: '',
    employeeType: 'STAFF',
    employmentStatus: 'PERMANENT',
    gender: '',
    onboardedDate: '',
    monthlySalary: '',
    roleIds: [],
    status: 'ACTIVE',
    password: '',
    lmsLink: { linked: false, lmsFacultyId: null, lmsEmail: null, syncedAt: null },
    salesLink: { linked: false, salesUserId: null, salesEmail: null, salesRole: null, syncedAt: null },
    biometricLink: { linked: false, hikPersonId: null, personCode: null, hikName: null, hikGroup: null, syncedAt: null },
  });
  const [linkTarget, setLinkTarget] = useState('SALES');
  const [editLinkStatus, setEditLinkStatus] = useState('');
  const [checkingEditLink, setCheckingEditLink] = useState(false);
  const [bioQuery, setBioQuery] = useState('');
  const [bioResults, setBioResults] = useState([]);
  const [searchingBio, setSearchingBio] = useState(false);
  const [bioStatus, setBioStatus] = useState('');
  const [editError, setEditError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    employeeId: '',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    designation: 'Employee',
    employeeType: 'STAFF',
    employmentStatus: 'PERMANENT',
    gender: '',
    onboardedDate: new Date().toISOString().slice(0, 10),
    monthlySalary: '',
    lmsLink: { linked: false, lmsFacultyId: null, lmsEmail: null, syncedAt: null },
    departmentId: '',
    roleIds: [],
  });
  const [lmsStatus, setLmsStatus] = useState('');
  const [checkingLms, setCheckingLms] = useState(false);

  async function load(nextPage = page, nextLimit = limit) {
    setLoading(true);
    try {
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
    } finally {
      setLoading(false);
    }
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
      await api.post('/users', {
        ...form,
        name: [form.firstName.trim(), form.lastName.trim()].filter(Boolean).join(' '),
      });
      setShowCreate(false);
      setForm({
        employeeId: '',
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        designation: 'Employee',
        employeeType: 'STAFF',
        employmentStatus: 'PERMANENT',
        gender: '',
        onboardedDate: new Date().toISOString().slice(0, 10),
        monthlySalary: '',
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

  function startEdit(u) {
    setEditingUser(u);
    setEditError('');
    setConfirmDelete(false);
    setLinkTarget(u.employeeType === 'FACULTY' ? 'LMS' : 'SALES');
    setEditLinkStatus('');
    setBioStatus('');
    setBioQuery(u.name || '');
    setBioResults([]);
    const parts = String(u.name || '').trim().split(/\s+/);
    const derivedFirst = u.firstName || parts[0] || '';
    const derivedLast = u.lastName !== undefined && u.lastName !== '' ? u.lastName : parts.slice(1).join(' ');
    setEditForm({
      firstName: derivedFirst,
      lastName: derivedLast,
      designation: u.designation || '',
      departmentId: u.departmentId?._id || u.departmentId || '',
      employeeType: u.employeeType || 'STAFF',
      employmentStatus: u.employmentStatus || 'PERMANENT',
      gender: u.gender || '',
      onboardedDate: u.onboardedDate ? new Date(u.onboardedDate).toISOString().slice(0, 10) : '',
      monthlySalary: u.monthlySalary ?? '',
      roleIds: (u.roleIds || []).map((r) => r._id || r),
      status: u.status || 'ACTIVE',
      password: '',
      lmsLink: u.lmsLink || { linked: false, lmsFacultyId: null, lmsEmail: null, syncedAt: null },
      salesLink: u.salesLink || { linked: false, salesUserId: null, salesEmail: null, salesRole: null, syncedAt: null },
      biometricLink: u.biometricLink || { linked: false, hikPersonId: null, personCode: null, hikName: null, hikGroup: null, syncedAt: null },
    });
  }

  async function handleSearchBiometric() {
    setSearchingBio(true);
    setBioStatus('');
    try {
      const res = await api.get(`/users/biometric-lookup?q=${encodeURIComponent(bioQuery.trim())}`);
      setBioResults(res.persons || []);
      if (!(res.persons || []).length) {
        setBioStatus('No matching biometric profiles found in HikCentral Connect.');
      }
    } catch (err) {
      setBioStatus(err.message || 'Biometric search failed');
    } finally {
      setSearchingBio(false);
    }
  }

  async function handleLinkExternal() {
    if (!editingUser?.email) {
      setEditLinkStatus('Employee email is required.');
      return;
    }
    setCheckingEditLink(true);
    setEditLinkStatus('');
    try {
      if (linkTarget === 'LMS') {
        const res = await api.get(`/users/lms-faculty-lookup?email=${encodeURIComponent(editingUser.email)}`);
        if (res.found && res.faculty) {
          setEditForm((prev) => ({
            ...prev,
            employeeType: 'FACULTY',
            lmsLink: {
              linked: true,
              lmsFacultyId: res.faculty.lmsFacultyId,
              lmsEmail: res.faculty.email,
              syncedAt: new Date().toISOString(),
            },
          }));
          setEditLinkStatus(`Verified in LMS: ${res.faculty.name} (${res.faculty.lmsFacultyId})`);
        } else {
          setEditLinkStatus(res.message || 'No matching faculty found in LMS.');
        }
      } else {
        const res = await api.get(`/users/sales-lookup?email=${encodeURIComponent(editingUser.email)}`);
        if (res.found && res.salesUser) {
          setEditForm((prev) => ({
            ...prev,
            salesLink: {
              linked: true,
              salesUserId: res.salesUser.salesUserId,
              salesEmail: res.salesUser.email,
              salesRole: res.salesUser.role,
              syncedAt: new Date().toISOString(),
            },
          }));
          setEditLinkStatus(`Verified active Sales user: ${res.salesUser.name} (${res.salesUser.role})`);
        } else {
          setEditLinkStatus(res.message || 'No active (non-disabled) Sales employee found with this email.');
        }
      }
    } catch (err) {
      setEditLinkStatus(err.message || 'External lookup failed');
    } finally {
      setCheckingEditLink(false);
    }
  }

  async function handleUpdate(e) {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    setSubmitting(true);
    try {
      const payload = {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        name: [editForm.firstName.trim(), editForm.lastName.trim()].filter(Boolean).join(' '),
        designation: editForm.designation,
        departmentId: editForm.departmentId || null,
        employeeType: editForm.employeeType,
        employmentStatus: editForm.employmentStatus,
        gender: editForm.gender,
        onboardedDate: editForm.onboardedDate || null,
        monthlySalary: Number(editForm.monthlySalary) || 0,
        roleIds: editForm.roleIds,
        status: editForm.status,
        lmsLink: editForm.lmsLink,
        salesLink: editForm.salesLink,
        biometricLink: editForm.biometricLink,
      };
      if (editForm.password && editForm.password.length >= 6) {
        payload.password = editForm.password;
      }
      await api.put(`/users/${editingUser._id}`, payload);
      setEditingUser(null);
      await load();
    } catch (err) {
      setEditError(err.message || 'Failed to update employee');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteUser() {
    if (!editingUser) return;
    setEditError('');
    setDeleting(true);
    try {
      await api.delete(`/users/${editingUser._id}`);
      setEditingUser(null);
      setConfirmDelete(false);
      await load();
    } catch (err) {
      setEditError(err.message || 'Failed to delete account');
    } finally {
      setDeleting(false);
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
                <th>Employee</th>
                <th>Designation &amp; Dept</th>
                <th>Type &amp; Employment</th>
                <th>Links</th>
                <th>Role</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="table-empty"><span className="spinner" /> Loading employees...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">No employees found.</td>
                </tr>
              ) : (
                users.map((u) => {
                  const userIsAdmin = Boolean(u.isSystemAdmin || (u.roleIds || []).some(isRoleAdmin));
                  const links = [
                    u.lmsLink?.linked ? 'LMS' : null,
                    u.salesLink?.linked ? 'Sales' : null,
                    u.biometricLink?.linked ? 'Biometric' : null,
                  ].filter(Boolean);
                  return (
                    <tr key={u._id} style={{ cursor: 'pointer' }} onClick={() => startEdit(u)}>
                      <td><strong>{u.employeeId}</strong></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.email}</div>
                      </td>
                      <td>
                        <div>{u.designation}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.departmentId?.name || '—'}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          <span className={`badge ${userIsAdmin ? 'badge-blue' : u.employeeType === 'FACULTY' ? 'badge-purple' : 'badge-slate'}`}>
                            {userIsAdmin ? 'Admin' : (u.employeeType || 'STAFF')}
                          </span>
                          <span className={`badge ${u.employmentStatus === 'PROBATION' ? 'badge-amber' : 'badge-green'}`}>
                            {u.employmentStatus === 'PROBATION' ? 'Probation' : 'Permanent'}
                          </span>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {links.length ? links.join(' • ') : '—'}
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>{(u.roleIds || []).map((r) => r.name).join(', ') || '—'}</td>
                      <td><span className={`badge ${u.status === 'ACTIVE' ? 'badge-green' : 'badge-slate'}`}>{u.status}</span></td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(u)}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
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
                  <label>Employee ID (Optional - Auto-generated)</label>
                  <input className="form-control" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="Auto-generated if left blank" />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>First Name</label>
                  <input className="form-control" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input className="form-control" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Initial Password</label>
                  <input type="password" className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Designation</label>
                  <input className="form-control" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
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
                  <label>Role</label>
                  <select
                    className="form-control"
                    value={form.roleIds[0] || ''}
                    onChange={(e) => {
                      const roleId = e.target.value;
                      const pickedRole = roles.find((r) => r._id === roleId);
                      setForm({
                        ...form,
                        roleIds: roleId ? [roleId] : [],
                        ...(isRoleAdmin(pickedRole) ? { employeeType: 'STAFF' } : {}),
                      });
                    }}
                  >
                    <option value="">Select role...</option>
                    {roles.map((r) => <option key={r._id} value={r._id}>{r.name} ({r.scope})</option>)}
                  </select>
                </div>
                {!isRoleAdmin(roles.find((r) => r._id === form.roleIds[0])) && (
                  <div className="form-group">
                    <label>Employee Type</label>
                    <select className="form-control" value={form.employeeType} onChange={(e) => setForm({ ...form, employeeType: e.target.value })}>
                      <option value="STAFF">Staff</option>
                      <option value="FACULTY">Faculty (LMS Linked)</option>
                      <option value="HR">HR</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Employment Status</label>
                  <select className="form-control" value={form.employmentStatus} onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}>
                    <option value="PERMANENT">Permanent</option>
                    <option value="PROBATION">Probation</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Gender</label>
                  <select className="form-control" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="">Select...</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Onboarded Date</label>
                  <input type="date" className="form-control" value={form.onboardedDate} onChange={(e) => setForm({ ...form, onboardedDate: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Monthly Salary (₹)</label>
                  <input
                    type="number"
                    min={0}
                    className="form-control"
                    placeholder="e.g. 25000"
                    value={form.monthlySalary}
                    onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                  />
                </div>
              </div>
              {!isRoleAdmin(roles.find((r) => r._id === form.roleIds[0])) && form.employeeType === 'FACULTY' && (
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

      {editingUser && (
        <div className="drawer-backdrop" onClick={() => !submitting && !deleting && setEditingUser(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Employee Details — {editingUser.employeeId}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setEditingUser(null)}>Close</button>
            </div>
            {editError && <div className="alert-error" style={{ marginBottom: 12 }}>{editError}</div>}
            <form onSubmit={handleUpdate}>
              <div className="grid-2">
                <div className="form-group">
                  <label>First Name</label>
                  <input className="form-control" value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input className="form-control" value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Email</label>
                  <input className="form-control" value={editingUser.email} disabled />
                </div>
                <div className="form-group">
                  <label>Designation</label>
                  <input className="form-control" value={editForm.designation} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Department</label>
                  <select className="form-control" value={editForm.departmentId} onChange={(e) => setEditForm({ ...editForm, departmentId: e.target.value })}>
                    <option value="">None</option>
                    {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Onboarded Date</label>
                  <input type="date" className="form-control" value={editForm.onboardedDate} onChange={(e) => setEditForm({ ...editForm, onboardedDate: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Employment Status</label>
                  <select className="form-control" value={editForm.employmentStatus} onChange={(e) => setEditForm({ ...editForm, employmentStatus: e.target.value })}>
                    <option value="PERMANENT">Permanent</option>
                    <option value="PROBATION">Probation</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Gender</label>
                  <select className="form-control" value={editForm.gender} onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}>
                    <option value="">Select...</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Role</label>
                  <select
                    className="form-control"
                    value={editForm.roleIds[0] || ''}
                    onChange={(e) => {
                      const roleId = e.target.value;
                      const pickedRole = roles.find((r) => r._id === roleId);
                      setEditForm({
                        ...editForm,
                        roleIds: roleId ? [roleId] : [],
                        ...(isRoleAdmin(pickedRole) ? { employeeType: 'STAFF' } : {}),
                      });
                    }}
                  >
                    <option value="">Select role...</option>
                    {roles.map((r) => <option key={r._id} value={r._id}>{r.name} ({r.scope})</option>)}
                  </select>
                </div>
                {!(editingUser.isSystemAdmin || isRoleAdmin(roles.find((r) => r._id === editForm.roleIds[0]))) && (
                  <div className="form-group">
                    <label>Employee Type</label>
                    <select className="form-control" value={editForm.employeeType} onChange={(e) => setEditForm({ ...editForm, employeeType: e.target.value })}>
                      <option value="STAFF">Staff</option>
                      <option value="FACULTY">Faculty (LMS Linked)</option>
                      <option value="HR">HR</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Monthly Salary (₹)</label>
                <input
                  type="number"
                  min={0}
                  className="form-control"
                  placeholder="e.g. 25000"
                  value={editForm.monthlySalary}
                  onChange={(e) => setEditForm({ ...editForm, monthlySalary: e.target.value })}
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Status</label>
                  <select className="form-control" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="TRANSFERRED">TRANSFERRED</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Reset Password (Optional)</label>
                  <input
                    type="password"
                    className="form-control"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    placeholder="Leave blank to keep unchanged"
                  />
                </div>
              </div>

              <div className="form-group" style={{ padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>External Platform Link</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '4px 8px', fontSize: '0.82rem' }}
                      value={linkTarget}
                      onChange={(e) => { setLinkTarget(e.target.value); setEditLinkStatus(''); }}
                    >
                      <option value="SALES">Sales</option>
                      <option value="LMS">LMS</option>
                    </select>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={checkingEditLink} onClick={handleLinkExternal}>
                      {checkingEditLink ? <><span className="spinner" /> Linking...</> : `Link ${linkTarget === 'LMS' ? 'LMS' : 'Sales'}`}
                    </button>
                  </div>
                </div>

                {(editForm.salesLink?.linked || editForm.lmsLink?.linked) && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                    {editForm.salesLink?.linked && (
                      <span className="badge badge-blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        Sales Linked ({editForm.salesLink.salesRole || 'sales'})
                        <button
                          type="button"
                          onClick={() => setEditForm((prev) => ({ ...prev, salesLink: { linked: false, salesUserId: null, salesEmail: null, salesRole: null, syncedAt: null } }))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700, padding: 0 }}
                          title="Unlink Sales"
                        >
                          ×
                        </button>
                      </span>
                    )}
                    {editForm.lmsLink?.linked && (
                      <span className="badge badge-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        LMS Linked ({editForm.lmsLink.lmsFacultyId || 'ID'})
                        <button
                          type="button"
                          onClick={() => setEditForm((prev) => ({ ...prev, lmsLink: { linked: false, lmsFacultyId: null, lmsEmail: null, syncedAt: null } }))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700, padding: 0 }}
                          title="Unlink LMS"
                        >
                          ×
                        </button>
                      </span>
                    )}
                  </div>
                )}

                {editLinkStatus && (
                  <div style={{ fontSize: '0.8rem', marginTop: 6, color: 'var(--text-muted)' }}>
                    {editLinkStatus}
                  </div>
                )}
              </div>

              <div className="form-group" style={{ padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Biometric Link (HikCentral Connect)</span>
                  {editForm.biometricLink?.linked && (
                    <span className="badge badge-purple" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {editForm.biometricLink.hikName || editForm.biometricLink.personCode}
                      <button
                        type="button"
                        onClick={() => setEditForm((prev) => ({ ...prev, biometricLink: { linked: false, hikPersonId: null, personCode: null, hikName: null, hikGroup: null, syncedAt: null } }))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700, padding: 0 }}
                        title="Unlink Biometric"
                      >
                        ×
                      </button>
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="form-control"
                    style={{ fontSize: '0.82rem', padding: '5px 8px' }}
                    placeholder="Search Hik-Connect name, code, or dept..."
                    value={bioQuery}
                    onChange={(e) => setBioQuery(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={searchingBio}
                    onClick={handleSearchBiometric}
                  >
                    {searchingBio ? <><span className="spinner" /> Searching...</> : 'Search'}
                  </button>
                </div>
                {bioResults.length > 0 && (
                  <div style={{ marginTop: 8, maxHeight: 150, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 6, background: '#fff' }}>
                    {bioResults.map((p) => (
                      <div
                        key={`${p.hikPersonId}-${p.personCode}`}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', borderBottom: '1px solid var(--border)', fontSize: '0.8rem', gap: 8 }}
                      >
                        <div>
                          <strong>{p.name}</strong>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                            {p.group || '—'} • Code: {p.personCode || '—'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setEditForm((prev) => ({
                              ...prev,
                              biometricLink: {
                                linked: true,
                                hikPersonId: p.hikPersonId,
                                personCode: p.personCode,
                                hikName: p.name,
                                hikGroup: p.group,
                                syncedAt: new Date().toISOString(),
                              },
                            }));
                            setBioResults([]);
                            setBioStatus(`Linked biometric profile: ${p.name} (${p.personCode}). Click Save Changes to apply.`);
                          }}
                        >
                          Link
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {bioStatus && (
                  <div style={{ fontSize: '0.8rem', marginTop: 6, color: 'var(--text-muted)' }}>
                    {bioStatus}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" type="submit" disabled={submitting || deleting}>
                  {submitting ? <><span className="spinner" /> Saving...</> : 'Save Changes'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingUser(null)} disabled={submitting || deleting}>
                  Cancel
                </button>
              </div>
            </form>

            <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <h4 style={{ marginBottom: 8, color: 'var(--danger)' }}>Account Management</h4>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                Permanently delete this user account from the system. This action cannot be undone.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={submitting || deleting}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete Account
                </button>
              ) : (
                <div style={{ padding: 12, borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#991b1b', marginBottom: 10 }}>
                    Confirm deleting {editingUser.name} ({editingUser.email})?
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={deleting}
                      onClick={handleDeleteUser}
                    >
                      {deleting ? <><span className="spinner" /> Deleting...</> : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
