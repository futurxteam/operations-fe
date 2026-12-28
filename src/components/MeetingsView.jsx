import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './Badges';

export default function MeetingsView() {
  const { hasPermission } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    meetingType: 'WEEKLY_PDCA',
    date: new Date().toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '11:30',
    durationMinutes: 90,
    isRecurring: true,
    frequency: 'WEEKLY',
    departmentIds: [],
    participantIds: [],
    description: '',
  });

  async function load() {
    const [mRes, dRes, uRes] = await Promise.all([
      api.get('/meetings?limit=50'),
      api.get('/departments'),
      api.get('/users?limit=100'),
    ]);
    setMeetings(mRes.meetings || []);
    setDepartments(dRes.departments || []);
    setUsers(uRes.users || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    await api.post('/meetings', {
      ...form,
      recurrence: form.isRecurring ? { frequency: form.frequency, interval: 1 } : null,
    });
    setShowCreate(false);
    load();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Meetings & Weekly PDCA Calendar</h2>
          <p>Schedule recurring PDCA reviews, manage agendas, record minutes, and extract action plans</p>
        </div>
        {hasPermission('meeting.create') && (
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Schedule Meeting</button>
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
              </tr>
            </thead>
            <tbody>
              {meetings.map((m) => (
                <tr key={m._id}>
                  <td><strong>{m.meetingCode}</strong></td>
                  <td>
                    <Link to={`/meetings/${m._id}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                      {m.title}
                    </Link>
                  </td>
                  <td>{m.meetingType.replace(/_/g, ' ')}</td>
                  <td>{new Date(m.date).toLocaleDateString()} ({m.startTime}–{m.endTime})</td>
                  <td><span className="badge badge-slate">{m.meetingProvider}</span></td>
                  <td>{m.ownerId?.name}</td>
                  <td><StatusBadge status={m.status} /></td>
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
              <h3>Schedule New Meeting</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>Close</button>
            </div>
            <form onSubmit={handleCreate}>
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
                  <label>Start Time</label>
                  <input type="time" className="form-control" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>End Time</label>
                  <input type="time" className="form-control" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
                </div>
              </div>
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
              </div>
              <div className="form-group">
                <label>Participants (hold Ctrl/Cmd for multiple)</label>
                <select
                  multiple
                  className="form-control"
                  style={{ height: 100 }}
                  value={form.participantIds}
                  onChange={(e) =>
                    setForm({ ...form, participantIds: Array.from(e.target.selectedOptions, (o) => o.value) })
                  }
                >
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.designation})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Departments</label>
                <select
                  multiple
                  className="form-control"
                  style={{ height: 80 }}
                  value={form.departmentIds}
                  onChange={(e) =>
                    setForm({ ...form, departmentIds: Array.from(e.target.selectedOptions, (o) => o.value) })
                  }
                >
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary" type="submit">Create Meeting</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
