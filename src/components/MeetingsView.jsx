import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Edit2, Video, Copy } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './Badges';
import PaginationBar from './PaginationBar';

function MultiSelectDropdown({ label, options, selectedIds, onChange, placeholder = 'Select...' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  function toggle(id) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  const selectedLabels = options.filter((o) => selectedIds.includes(o.id)).map((o) => o.label);
  const summary =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length <= 2
      ? `${selectedLabels.length} selected — ${selectedLabels.join(', ')}`
      : `${selectedLabels.length} selected`;

  return (
    <div className="form-group" ref={wrapRef} style={{ position: 'relative' }}>
      <label>
        {label}{' '}
        {selectedIds.length > 0 && (
          <span className="badge badge-blue" style={{ marginLeft: 6 }}>{selectedIds.length}</span>
        )}
      </label>
      <button
        type="button"
        className="form-control"
        onClick={() => setOpen((p) => !p)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          textAlign: 'left',
          cursor: 'pointer',
          background: '#fff',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: selectedLabels.length ? 'var(--text-primary)' : 'var(--text-muted)' }}>
          {summary}
        </span>
        <ChevronDown size={16} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 4,
            background: '#fff',
            border: '1px solid var(--border)',
            borderRadius: 8,
            boxShadow: 'var(--shadow-md)',
            zIndex: 60,
            padding: 8,
          }}
        >
          <input
            type="text"
            className="form-control"
            placeholder="Search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ marginBottom: 6, padding: '6px 10px', fontSize: '0.84rem' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.78rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange(options.map((o) => o.id))}>
              Select All
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange([])}>
              Clear
            </button>
          </div>
          <div style={{ maxHeight: 180, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: 8, fontSize: '0.82rem', color: 'var(--text-muted)' }}>No matches</div>
            ) : (
              filtered.map((opt) => (
                <label
                  key={opt.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    marginBottom: 2,
                    background: selectedIds.includes(opt.id) ? 'var(--primary-soft)' : 'transparent',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(opt.id)}
                    onChange={() => toggle(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const EMPTY_FORM = {
  title: '',
  meetingType: 'WEEKLY_PDCA',
  meetingLevel: 'DEPARTMENT_LEVEL',
  taskReviewPolicy: 'MEETING_OWNER',
  defaultReviewerId: '',
  date: new Date().toISOString().slice(0, 10),
  startTime: '',
  endTime: '',
  durationMinutes: 90,
  isRecurring: true,
  frequency: 'WEEKLY',
  status: 'SCHEDULED',
  departmentIds: [],
  participantIds: [],
  initialAgendas: [],
  sendEmailOnCreate: true,
  useVideoConference: false,
  description: '',
};

export default function MeetingsView() {
  const { user, hasPermission } = useAuth();
  const isOrgAdmin = user?.isSystemAdmin || user?.scope === 'ORG';
  const [meetings, setMeetings] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusEditId, setStatusEditId] = useState(null);
  const [statusBusyId, setStatusBusyId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);

  async function load(nextPage = page, nextLimit = limit) {
    setLoading(true);
    try {
      const [mRes, dRes, uRes] = await Promise.all([
        api.get(`/meetings?page=${nextPage}&limit=${nextLimit}`),
        api.get('/departments?limit=100'),
        api.get('/users?limit=100'),
      ]);
      setMeetings(mRes.meetings || []);
      setTotal(mRes.total || 0);
      setTotalPages(mRes.totalPages || 1);
      setDepartments(dRes.departments || []);
      setUsers(uRes.users || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page, limit);
  }, [page, limit]);

  async function handleQuickStatusChange(meetingId, nextStatus) {
    setStatusBusyId(meetingId);
    try {
      await api.put(`/meetings/${meetingId}`, { status: nextStatus });
      setMeetings((prev) => prev.map((item) => (item._id === meetingId ? { ...item, status: nextStatus } : item)));
    } finally {
      setStatusBusyId(null);
      setStatusEditId(null);
    }
  }

  function openCreate() {
    setEditingId(null);
    setConfirmDelete(false);
    setForm({ ...EMPTY_FORM, date: new Date().toISOString().slice(0, 10) });
    setShowModal(true);
  }

  async function handleDeleteMeeting() {
    if (!editingId) return;
    setDeleting(true);
    try {
      await api.delete(`/meetings/${editingId}`);
      setShowModal(false);
      setEditingId(null);
      setConfirmDelete(false);
      await load();
    } finally {
      setDeleting(false);
    }
  }

  async function openEdit(meeting) {
    setConfirmDelete(false);
    const res = await api.get(`/meetings/${meeting._id}`);
    const m = res.meeting || meeting;
    const pIds = (res.participants || []).map((p) => p.userId?._id || p.userId).filter(Boolean);
    const dIds = (m.departmentIds || []).map((d) => d._id || d).filter(Boolean);
    setEditingId(m._id);
    setForm({
      title: m.title || '',
      meetingType: m.meetingType || 'WEEKLY_PDCA',
      meetingLevel: m.meetingLevel || 'DEPARTMENT_LEVEL',
      taskReviewPolicy: m.taskReviewPolicy || 'MEETING_OWNER',
      defaultReviewerId: m.defaultReviewerId?._id || m.defaultReviewerId || '',
      date: m.date ? new Date(m.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      startTime: m.startTime || '10:00',
      endTime: m.endTime || '11:30',
      durationMinutes: m.durationMinutes || 90,
      useVideoConference: m.meetingProvider === 'PEERJS',
      isRecurring: Boolean(m.isRecurring),
      frequency: m.recurrenceConfigId?.frequency || 'WEEKLY',
      status: m.status || 'SCHEDULED',
      departmentIds: dIds,
      participantIds: pIds,
      description: m.description || '',
    });
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/meetings/${editingId}`, {
          title: form.title,
          meetingType: form.meetingType,
          meetingLevel: form.meetingLevel,
          taskReviewPolicy: form.taskReviewPolicy,
          defaultReviewerId: form.taskReviewPolicy === 'ASSIGN_REVIEWER' ? form.defaultReviewerId || null : null,
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          durationMinutes: form.durationMinutes,
          status: form.status,
          departmentIds: form.departmentIds,
          participantIds: form.participantIds,
          description: form.description,
        });
      } else {
        await api.post('/meetings', {
          ...form,
          initialAgendas: (form.initialAgendas || [])
            .filter((a) => a.title && a.title.trim())
            .map((a) => ({
              title: a.title.trim(),
              pdcaStage: a.pdcaStage || 'CHECK',
              priority: a.priority || 'MEDIUM',
              expectedOutcome: a.expectedOutcome || '',
            })),
          recurrence: form.isRecurring ? { frequency: form.frequency, interval: 1 } : null,
        });
      }
      setShowModal(false);
      setEditingId(null);
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  function getDeptMemberIds(deptIds) {
    if (!deptIds || deptIds.length === 0) return [];
    const deptSet = new Set(deptIds.map(String));
    const headUserIds = new Set(
      departments
        .filter((d) => deptSet.has(String(d._id)) && d.headUserId)
        .map((d) => String(d.headUserId?._id || d.headUserId))
    );
    return users
      .filter((u) => {
        const uDeptId = String(u.departmentId?._id || u.departmentId || '');
        return deptSet.has(uDeptId) || headUserIds.has(String(u._id));
      })
      .map((u) => u._id);
  }

  function handleDepartmentsChange(nextDeptIds) {
    const prevDeptMembers = new Set(getDeptMemberIds(form.departmentIds).map(String));
    const nextDeptMembers = getDeptMemberIds(nextDeptIds);
    // Keep manually selected participants who weren't only from the previous dept selection
    const manualExtras = form.participantIds.filter((id) => !prevDeptMembers.has(String(id)));
    const merged = Array.from(new Set([...manualExtras, ...nextDeptMembers]));
    setForm({
      ...form,
      departmentIds: nextDeptIds,
      participantIds: merged,
    });
  }

  const filteredUsers =
    form.departmentIds.length > 0
      ? (() => {
          const deptMemberSet = new Set(getDeptMemberIds(form.departmentIds).map(String));
          const selectedSet = new Set(form.participantIds.map(String));
          return users.filter((u) => deptMemberSet.has(String(u._id)) || selectedSet.has(String(u._id)));
        })()
      : users;

  const userOptions = filteredUsers.map((u) => ({
    id: u._id,
    label: `${u.name}${u.designation ? ` (${u.designation})` : ''}`,
  }));

  const deptOptions = departments.map((d) => ({
    id: d._id,
    label: `${d.name} (${d.code})`,
  }));

  const canEdit = hasPermission('meeting.update');

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Meetings & Weekly PDCA Calendar</h2>
          <p>Schedule recurring PDCA reviews, manage agendas, record minutes, and extract action plans</p>
        </div>
        {hasPermission('meeting.create') && (
          <button className="btn btn-primary" onClick={openCreate}>+ Schedule Meeting</button>
        )}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Meeting Title</th>
                <th>Type</th>
                <th>Date & Time</th>
                <th>Provider</th>
                <th>Owner</th>
                <th>Status</th>
                {canEdit && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="table-empty"><span className="spinner" /> Loading meetings...</td>
                </tr>
              ) : meetings.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="table-empty">No meetings scheduled yet.</td>
                </tr>
              ) : (
                meetings.map((m) => (
                  <tr key={m._id}>
                    <td><strong>{m.meetingCode}</strong></td>
                    <td>
                      <Link to={`/meetings/${m._id}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                        {m.title}
                      </Link>
                      {m.meetingLevel === 'DIRECTORS_MEETING' && (
                        <span className="badge badge-purple" style={{ marginLeft: 6 }}>Directors Meeting</span>
                      )}
                      {m.followUpFromMeetingId && (
                        <span className="badge badge-blue" style={{ marginLeft: 6 }}>
                          Follow-Up ({m.followUpFromMeetingId.meetingCode || 'Prev'})
                        </span>
                      )}
                    </td>
                    <td>{m.meetingType.replace(/_/g, ' ')}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(m.date).toLocaleDateString()} ({m.startTime}–{m.endTime})</td>
                    <td>
                      {m.meetingProvider === 'PEERJS' ? (
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Link to={`/meetings/${m._id}?video=1`} className="badge badge-blue" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Video size={12} /> Join Call
                          </Link>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                            title="Copy Video Join Link"
                            onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/meetings/${m._id}?video=1`)}
                          >
                            <Copy size={12} />
                          </button>
                        </div>
                      ) : (
                        <span className="badge badge-slate">{m.meetingProvider}</span>
                      )}
                    </td>
                    <td>{m.ownerId?.name}</td>
                    <td>
                      {canEdit && statusEditId === m._id ? (
                        <select
                          className="form-control"
                          style={{ padding: '4px 8px', fontSize: '0.8rem', minWidth: 130 }}
                          value={m.status}
                          disabled={statusBusyId === m._id}
                          autoFocus
                          onBlur={() => setStatusEditId(null)}
                          onChange={(e) => handleQuickStatusChange(m._id, e.target.value)}
                        >
                          <option value="SCHEDULED">SCHEDULED</option>
                          <option value="IN_PROGRESS">IN PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      ) : canEdit ? (
                        <button
                          type="button"
                          onClick={() => setStatusEditId(m._id)}
                          title="Click to change status"
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                        >
                          <StatusBadge status={m.status} />
                        </button>
                      ) : (
                        <StatusBadge status={m.status} />
                      )}
                    </td>
                    {canEdit && (
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(m)}>
                          <Edit2 size={13} /> Edit
                        </button>
                      </td>
                    )}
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

      {showModal && (
        <div
          className={editingId ? 'drawer-backdrop' : 'modal-backdrop'}
          onClick={() => editingId && !submitting && !deleting && setShowModal(false)}
        >
          <div
            className={editingId ? 'drawer-panel' : 'modal-card'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>{editingId ? 'Edit Meeting' : 'Schedule New Meeting'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>Close</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Meeting Title</label>
                <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Meeting Type</label>
                  <select className="form-control" value={form.meetingType} onChange={(e) => setForm({ ...form, meetingType: e.target.value })}>
                    <option value="WEEKLY_PDCA">Weekly PDCA</option>
                    <option value="DEPARTMENT_REVIEW">Department Review</option>
                    <option value="MANAGEMENT_REVIEW">Management Review</option>
                    <option value="OPERATIONAL_REVIEW">Operational Review</option>
                    <option value="GENERAL">General Meeting</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Date</label>
                  <input type="date" className="form-control" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Meeting Level</label>
                  <select className="form-control" value={form.meetingLevel} onChange={(e) => setForm({ ...form, meetingLevel: e.target.value })}>
                    <option value="DEPARTMENT_LEVEL">Department Level</option>
                    <option value="ORG_WIDE">Organization Wide</option>
                    {isOrgAdmin && <option value="DIRECTORS_MEETING">Directors Meeting (Admins Only)</option>}
                  </select>
                </div>
                <div className="form-group">
                  <label>Task Review Policy</label>
                  <select className="form-control" value={form.taskReviewPolicy} onChange={(e) => setForm({ ...form, taskReviewPolicy: e.target.value })}>
                    <option value="MEETING_OWNER">Meeting Owner Reviews</option>
                    <option value="NO_REVIEW_SELF_SUBMIT">No Review (Self-Submit Completes)</option>
                    <option value="ASSIGN_REVIEWER">Assign Default Reviewer</option>
                  </select>
                </div>
              </div>
              {form.taskReviewPolicy === 'ASSIGN_REVIEWER' && (
                <div className="form-group">
                  <label>Default Task Reviewer</label>
                  <select className="form-control" value={form.defaultReviewerId} onChange={(e) => setForm({ ...form, defaultReviewerId: e.target.value })} required>
                    <option value="">Select reviewer...</option>
                    {users.map((u) => (
                      <option key={u._id} value={u._id}>{u.name} ({u.designation})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid-2">
                <div className="form-group">
                  <label>Start Time</label>
                  <input type="time" className="form-control" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>End Time</label>
                  <input type="time" className="form-control" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
                </div>
              </div>

              <div className="form-group" style={{ padding: '10px 12px', background: '#eff6ff', borderRadius: 8, border: '1px solid #bfdbfe' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 0 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.useVideoConference)}
                    onChange={(e) => setForm({ ...form, useVideoConference: e.target.checked })}
                  />
                  <Video size={16} color="var(--primary)" />
                  <span style={{ fontWeight: 600, color: '#1e3a8a' }}>Use Video Conference (Integrated PeerJS Room)</span>
                </label>
                <div style={{ fontSize: '0.78rem', color: '#1e40af', marginTop: 4, marginLeft: 24 }}>
                  Automatically generates a shareable join link and embeds live video, audio &amp; screen sharing inside this meeting.
                </div>
              </div>

              {editingId ? (
                <div className="form-group">
                  <label>Status</label>
                  <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="SCHEDULED">SCHEDULED</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              ) : (
                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={form.isRecurring}
                      onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })}
                      style={{ marginRight: 8 }}
                    />
                    Recurring Meeting ({form.frequency})
                  </label>
                  <label style={{ marginTop: 8, display: 'block' }}>
                    <input
                      type="checkbox"
                      checked={form.sendEmailOnCreate !== false}
                      onChange={(e) => setForm({ ...form, sendEmailOnCreate: e.target.checked })}
                      style={{ marginRight: 8 }}
                    />
                    Send email invitation on creation (uncheck to send only configured Settings reminders)
                  </label>
                </div>
              )}

              <MultiSelectDropdown
                label="Departments"
                options={deptOptions}
                selectedIds={form.departmentIds}
                onChange={handleDepartmentsChange}
                placeholder="Select departments (optional)..."
              />

              <MultiSelectDropdown
                label="Participants (Members)"
                options={userOptions}
                selectedIds={form.participantIds}
                onChange={(ids) => setForm({ ...form, participantIds: ids })}
                placeholder="Select meeting participants..."
              />

              <div className="form-group">
                <label>Description</label>
                <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>

              {!editingId && (
                <div className="form-group" style={{ padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      Initial Agendas (Optional — sent in participant emails)
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          initialAgendas: [
                            ...(form.initialAgendas || []),
                            { title: '', pdcaStage: 'CHECK', priority: 'MEDIUM', expectedOutcome: '' },
                          ],
                        })
                      }
                    >
                      + Add Agenda
                    </button>
                  </div>
                  {(form.initialAgendas || []).length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      No initial agendas added yet. You can add them now or later in the meeting.
                    </div>
                  ) : (
                    (form.initialAgendas || []).map((ag, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 100px auto', gap: 6, marginBottom: 6, alignItems: 'center' }}>
                        <input
                          className="form-control"
                          placeholder={`Agenda #${idx + 1} title`}
                          value={ag.title}
                          onChange={(e) => {
                            const next = [...form.initialAgendas];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setForm({ ...form, initialAgendas: next });
                          }}
                        />
                        <select
                          className="form-control"
                          value={ag.pdcaStage}
                          onChange={(e) => {
                            const next = [...form.initialAgendas];
                            next[idx] = { ...next[idx], pdcaStage: e.target.value };
                            setForm({ ...form, initialAgendas: next });
                          }}
                        >
                          <option value="PLAN">PLAN</option>
                          <option value="DO">DO</option>
                          <option value="CHECK">CHECK</option>
                          <option value="ACT">ACT</option>
                        </select>
                        <select
                          className="form-control"
                          value={ag.priority}
                          onChange={(e) => {
                            const next = [...form.initialAgendas];
                            next[idx] = { ...next[idx], priority: e.target.value };
                            setForm({ ...form, initialAgendas: next });
                          }}
                        >
                          <option value="LOW">LOW</option>
                          <option value="MEDIUM">MEDIUM</option>
                          <option value="HIGH">HIGH</option>
                          <option value="CRITICAL">CRITICAL</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            const next = form.initialAgendas.filter((_, i) => i !== idx);
                            setForm({ ...form, initialAgendas: next });
                          }}
                          aria-label="Remove agenda"
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              <button className="btn btn-primary" type="submit" disabled={submitting || deleting}>
                {submitting ? <><span className="spinner" /> Saving...</> : editingId ? 'Save Changes' : 'Create Meeting'}
              </button>
            </form>

            {editingId && (
              <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                <h4 style={{ marginBottom: 8, color: 'var(--danger)' }}>Meeting Management</h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                  Permanently delete this meeting along with its agendas, minutes, and decisions.
                </p>
                {!confirmDelete ? (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={submitting || deleting}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete Meeting
                  </button>
                ) : (
                  <div style={{ padding: 12, borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca' }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#991b1b', marginBottom: 10 }}>
                      Confirm deleting "{form.title}"?
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn btn-danger btn-sm" disabled={deleting} onClick={handleDeleteMeeting}>
                        {deleting ? <><span className="spinner" /> Deleting...</> : 'Confirm Delete'}
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={deleting} onClick={() => setConfirmDelete(false)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
