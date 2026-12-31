import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Video, Copy, Check } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { EisenhowerBadge, PdcaBadge, StatusBadge } from './Badges';
import PeerVideoRoom from './JitsiVideoRoom';

export default function MeetingDetailView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [followUpForm, setFollowUpForm] = useState({
    title: '',
    date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '11:30',
    carryMode: 'ALL',
  });
  const [data, setData] = useState(null);
  const [minutes, setMinutes] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [meetingTasks, setMeetingTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState(searchParams.get('tab') || 'agendas');
  const [editingAgenda, setEditingAgenda] = useState(null);
  const [suggestForm, setSuggestForm] = useState({ title: '', pdcaStage: 'CHECK', priority: 'MEDIUM', expectedOutcome: '' });
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [showVideoRoom, setShowVideoRoom] = useState(searchParams.get('video') === '1');
  const [copiedJoinLink, setCopiedJoinLink] = useState(false);

  const [agendaForm, setAgendaForm] = useState({ title: '', pdcaStage: 'CHECK', priority: 'HIGH', expectedOutcome: '' });
  const [minuteForm, setMinuteForm] = useState({ agendaId: '', discussionSummary: '', issues: '', observations: '' });
  const [decisionForm, setDecisionForm] = useState({ title: '', description: '', pdcaStage: 'ACT', minuteId: '', isInformationalOnly: false });
  const [actionModalDecision, setActionModalDecision] = useState(null);
  const [actionTask, setActionTask] = useState({
    title: '',
    primaryOwnerId: '',
    reviewerId: '',
    deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    pdcaStage: 'DO',
    eisenhowerQuadrant: 'Q1',
    requireProof: false,
  });

  async function loadAll() {
    const [mRes, minRes, decRes, tRes, uRes] = await Promise.all([
      api.get(`/meetings/${id}`),
      api.get(`/minutes?meetingId=${id}`),
      api.get(`/decisions?meetingId=${id}`),
      api.get(`/tasks?sourceMeetingId=${id}&limit=100`),
      api.get('/users?limit=100'),
    ]);
    setData(mRes);
    setMinutes(minRes.minutes || []);
    setDecisions(decRes.decisions || []);
    setMeetingTasks(tRes.tasks || []);
    setUsers(uRes.users || []);
    if (mRes.agendas?.[0] && !minuteForm.agendaId) {
      setMinuteForm((prev) => ({ ...prev, agendaId: mRes.agendas[0]._id }));
    }
  }

  useEffect(() => {
    loadAll();
  }, [id]);

  async function runAction(key, fn) {
    setBusyKey(key);
    setErrMsg('');
    try {
      await fn();
    } catch (err) {
      setErrMsg(err.message || 'Action failed');
    } finally {
      setBusyKey('');
    }
  }

  function addAgenda(e) {
    e.preventDefault();
    runAction('agenda', async () => {
      await api.post('/agendas', { meetingId: id, ...agendaForm });
      setAgendaForm({ title: '', pdcaStage: 'CHECK', priority: 'HIGH', expectedOutcome: '' });
      setMsg('Agenda item added.');
      await loadAll();
    });
  }

  function submitSuggestion(e) {
    e.preventDefault();
    runAction('suggest-agenda', async () => {
      await api.post('/agendas/suggest', { meetingId: id, ...suggestForm });
      setSuggestForm({ title: '', pdcaStage: 'CHECK', priority: 'MEDIUM', expectedOutcome: '' });
      setMsg('Agenda suggestion submitted and logged for Admin review.');
      await loadAll();
    });
  }

  function approveSuggestion(agendaId) {
    runAction(`ap-ag-${agendaId}`, async () => {
      await api.post(`/agendas/${agendaId}/approve-suggestion`);
      setMsg('Suggested agenda approved into meeting agenda.');
      await loadAll();
    });
  }

  function rejectSuggestion(agendaId) {
    runAction(`rj-ag-${agendaId}`, async () => {
      await api.post(`/agendas/${agendaId}/reject-suggestion`);
      setMsg('Suggested agenda rejected.');
      await loadAll();
    });
  }

  function saveEditedAgenda(e) {
    e.preventDefault();
    if (!editingAgenda) return;
    runAction('edit-agenda', async () => {
      await api.put(`/agendas/${editingAgenda._id}`, {
        title: editingAgenda.title,
        pdcaStage: editingAgenda.pdcaStage,
        priority: editingAgenda.priority,
        expectedOutcome: editingAgenda.expectedOutcome,
      });
      setEditingAgenda(null);
      setMsg('Agenda item updated.');
      await loadAll();
    });
  }

  function deleteAgenda(agendaId) {
    runAction(`del-ag-${agendaId}`, async () => {
      await api.delete(`/agendas/${agendaId}`);
      setMsg('Agenda item removed.');
      await loadAll();
    });
  }

  function addMinute(e) {
    e.preventDefault();
    runAction('minute', async () => {
      await api.post('/minutes', {
        meetingId: id,
        agendaId: minuteForm.agendaId,
        discussionSummary: minuteForm.discussionSummary,
        issues: minuteForm.issues ? minuteForm.issues.split('\n').filter(Boolean) : [],
        observations: minuteForm.observations ? minuteForm.observations.split('\n').filter(Boolean) : [],
      });
      setMinuteForm({ ...minuteForm, discussionSummary: '', issues: '', observations: '' });
      setMsg('Structured minute recorded.');
      await loadAll();
    });
  }

  function approveMinute(minuteId) {
    runAction(`approve-${minuteId}`, async () => {
      await api.post(`/minutes/${minuteId}/approve`);
      setMsg('Minutes approved.');
      await loadAll();
    });
  }

  function addDecision(e) {
    e.preventDefault();
    runAction('decision', async () => {
      await api.post('/decisions', { meetingId: id, ...decisionForm });
      setDecisionForm({ title: '', description: '', pdcaStage: 'ACT', minuteId: '', isInformationalOnly: false });
      setMsg('Decision recorded.');
      await loadAll();
    });
  }

  function generateTaskFromDecision(e) {
    e.preventDefault();
    runAction('generate-task', async () => {
      await api.post(`/decisions/${actionModalDecision._id}/generate-tasks`, { tasks: [actionTask] });
      setActionModalDecision(null);
      setMsg('Action plan task generated and assigned!');
      await loadAll();
    });
  }

  function handleCreateFollowUp(e) {
    e.preventDefault();
    runAction('create-follow-up', async () => {
      const res = await api.post(`/meetings/${id}/follow-up`, followUpForm);
      setShowFollowUpModal(false);
      navigate(`/meetings/${res.meeting._id}`);
    });
  }

  if (!data) return <div className="card"><span className="spinner" style={{ marginRight: 8 }} />Loading meeting workspace...</div>;
  const { meeting, participants, agendas, followUpTasks = [] } = data;
  const trackedTasks = followUpTasks.length ? followUpTasks : meetingTasks;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>{meeting.meetingCode} — {meeting.title}</h2>
          <p>
            {new Date(meeting.date).toLocaleDateString()} ({meeting.startTime}–{meeting.endTime}) • Provider: {meeting.meetingProvider}
            {meeting.followUpFromMeetingId && (
              <>
                {' '}• Follow-Up from{' '}
                <Link to={`/meetings/${meeting.followUpFromMeetingId._id || meeting.followUpFromMeetingId}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                  {meeting.followUpFromMeetingId.meetingCode || 'Previous Meeting'}
                </Link>
              </>
            )}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {(meeting.meetingProvider === 'JITSI' || meeting.meetingJoinUrl) && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${showVideoRoom ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => setShowVideoRoom((v) => !v)}
              >
                <Video size={15} /> {showVideoRoom ? 'Hide Video Room' : 'Join Video Call'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const link = `${window.location.origin}/meetings/${meeting._id}?video=1`;
                  navigator.clipboard?.writeText(link);
                  setCopiedJoinLink(true);
                  setTimeout(() => setCopiedJoinLink(false), 2000);
                }}
              >
                {copiedJoinLink ? <><Check size={14} /> Copied Link</> : <><Copy size={14} /> Share Join Link</>}
              </button>
            </>
          )}
          {hasPermission('meeting.create') && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setFollowUpForm({
                  title: `Follow-Up: ${meeting.title}`,
                  date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                  startTime: meeting.startTime || '10:00',
                  endTime: meeting.endTime || '11:30',
                  carryMode: 'ALL',
                });
                setShowFollowUpModal(true);
              }}
            >
              + Follow-Up Meeting
            </button>
          )}
          <StatusBadge status={meeting.status} />
        </div>
      </div>

      {msg && <div className="alert-success">{msg}</div>}
      {errMsg && <div className="alert-error">{errMsg}</div>}

      {showVideoRoom && (
        <PeerVideoRoom meeting={meeting} onClose={() => setShowVideoRoom(false)} />
      )}

      <div className="tabs">
        <button className={`tab-btn ${tab === 'agendas' ? 'active' : ''}`} onClick={() => setTab('agendas')}>Agendas ({agendas.length})</button>
        <button className={`tab-btn ${tab === 'minutes' ? 'active' : ''}`} onClick={() => setTab('minutes')}>Minutes ({minutes.length})</button>
        <button className={`tab-btn ${tab === 'decisions' ? 'active' : ''}`} onClick={() => setTab('decisions')}>Decisions & Action Plans ({decisions.length})</button>
        <button className={`tab-btn ${tab === 'followup' ? 'active' : ''}`} onClick={() => setTab('followup')}>Action Completion ({trackedTasks.length})</button>
        <button className={`tab-btn ${tab === 'participants' ? 'active' : ''}`} onClick={() => setTab('participants')}>Participants ({participants.length})</button>
      </div>

      {tab === 'agendas' && (
        <div className="grid-2">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Agenda Items</h3>
            {agendas.map((a) => (
              <div key={a._id} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <strong>#{a.order} {a.title}</strong>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {a.suggestedBy && (
                      <span className="badge badge-purple">Suggested by {a.suggestedBy?.name || 'Member'}</span>
                    )}
                    {a.suggestionStatus === 'SUGGESTED' && <span className="badge badge-amber">Pending Approval</span>}
                    {a.suggestionStatus === 'REJECTED' && <span className="badge badge-red">Rejected</span>}
                    <PdcaBadge stage={a.pdcaStage} />
                  </div>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Expected outcome: {a.expectedOutcome || 'N/A'} • Priority: {a.priority}
                </div>
                {hasPermission('agenda.manage') && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {a.suggestionStatus === 'SUGGESTED' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={busyKey === `ap-ag-${a._id}`}
                          onClick={() => approveSuggestion(a._id)}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={busyKey === `rj-ag-${a._id}`}
                          onClick={() => rejectSuggestion(a._id)}
                        >
                          Reject
                        </button>
                      </>
                    )}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingAgenda({ ...a })}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyKey === `del-ag-${a._id}`}
                      onClick={() => deleteAgenda(a._id)}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {hasPermission('agenda.manage') && (
              <div className="card">
                <h3 style={{ marginBottom: 12 }}>Add Official Agenda Item</h3>
                <form onSubmit={addAgenda}>
                  <div className="form-group">
                    <label>Agenda Title</label>
                    <input className="form-control" value={agendaForm.title} onChange={(e) => setAgendaForm({ ...agendaForm, title: e.target.value })} required />
                  </div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label>PDCA Stage</label>
                      <select className="form-control" value={agendaForm.pdcaStage} onChange={(e) => setAgendaForm({ ...agendaForm, pdcaStage: e.target.value })}>
                        <option value="PLAN">PLAN</option>
                        <option value="DO">DO</option>
                        <option value="CHECK">CHECK</option>
                        <option value="ACT">ACT</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Priority</label>
                      <select className="form-control" value={agendaForm.priority} onChange={(e) => setAgendaForm({ ...agendaForm, priority: e.target.value })}>
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </select>
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Expected Outcome</label>
                    <input className="form-control" value={agendaForm.expectedOutcome} onChange={(e) => setAgendaForm({ ...agendaForm, expectedOutcome: e.target.value })} />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={busyKey === 'agenda'}>
                    {busyKey === 'agenda' ? <><span className="spinner" /> Adding...</> : 'Add Agenda'}
                  </button>
                </form>
              </div>
            )}

            <div className="card" style={searchParams.get('suggest') === '1' ? { borderColor: 'var(--primary)', borderWidth: 2 } : undefined}>
              <h3 style={{ marginBottom: 8 }}>Suggest Agenda Item</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                Suggestions are logged with your name and sent to the Meeting Admin for review.
              </p>
              <form onSubmit={submitSuggestion}>
                <div className="form-group">
                  <label>Suggested Topic</label>
                  <input className="form-control" value={suggestForm.title} onChange={(e) => setSuggestForm({ ...suggestForm, title: e.target.value })} required />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label>PDCA Stage</label>
                    <select className="form-control" value={suggestForm.pdcaStage} onChange={(e) => setSuggestForm({ ...suggestForm, pdcaStage: e.target.value })}>
                      <option value="PLAN">PLAN</option>
                      <option value="DO">DO</option>
                      <option value="CHECK">CHECK</option>
                      <option value="ACT">ACT</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Priority</label>
                    <select className="form-control" value={suggestForm.priority} onChange={(e) => setSuggestForm({ ...suggestForm, priority: e.target.value })}>
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="CRITICAL">CRITICAL</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>Expected Outcome</label>
                  <input className="form-control" value={suggestForm.expectedOutcome} onChange={(e) => setSuggestForm({ ...suggestForm, expectedOutcome: e.target.value })} />
                </div>
                <button className="btn btn-secondary" type="submit" disabled={busyKey === 'suggest-agenda'}>
                  {busyKey === 'suggest-agenda' ? <><span className="spinner" /> Submitting...</> : 'Submit Suggestion'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {tab === 'minutes' && (
        <div className="grid-2">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Structured Minutes</h3>
            {minutes.map((m) => (
              <div key={m._id} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong>Agenda: {m.agendaId?.title || 'Item'} (v{m.currentVersion})</strong>
                  <StatusBadge status={m.approvalStatus} />
                </div>
                <p style={{ fontSize: '0.88rem', marginBottom: 6 }}>{m.discussionSummary}</p>
                {m.issues?.length > 0 && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>Issues: {m.issues.join('; ')}</div>
                )}
                {hasPermission('minutes.approve') && m.approvalStatus !== 'APPROVED' && (
                  <button
                    className="btn btn-success btn-sm"
                    style={{ marginTop: 8 }}
                    disabled={busyKey === `approve-${m._id}`}
                    onClick={() => approveMinute(m._id)}
                  >
                    {busyKey === `approve-${m._id}` ? <><span className="spinner" /> Approving...</> : 'Approve Minutes'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {hasPermission('minutes.write') && (
            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Record Structured Minute</h3>
              <form onSubmit={addMinute}>
                <div className="form-group">
                  <label>Agenda Item</label>
                  <select className="form-control" value={minuteForm.agendaId} onChange={(e) => setMinuteForm({ ...minuteForm, agendaId: e.target.value })} required>
                    <option value="">Select agenda...</option>
                    {agendas.map((a) => (
                      <option key={a._id} value={a._id}>#{a.order} {a.title}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Discussion Summary</label>
                  <textarea className="form-control" rows={3} value={minuteForm.discussionSummary} onChange={(e) => setMinuteForm({ ...minuteForm, discussionSummary: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Issues Identified (one per line)</label>
                  <textarea className="form-control" rows={2} value={minuteForm.issues} onChange={(e) => setMinuteForm({ ...minuteForm, issues: e.target.value })} />
                </div>
                <button className="btn btn-primary" type="submit" disabled={busyKey === 'minute'}>
                  {busyKey === 'minute' ? <><span className="spinner" /> Saving...</> : 'Save Minute'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'decisions' && (
        <div className="grid-2">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Decisions Log</h3>
            {decisions.map((d) => {
              const linkedTasks = meetingTasks.filter(
                (t) => String(t.sourceDecisionId?._id || t.sourceDecisionId || '') === String(d._id)
              );
              return (
                <div key={d._id} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{d.decisionCode} — {d.title}</strong>
                    <PdcaBadge stage={d.pdcaStage} />
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>{d.description}</p>

                  {linkedTasks.length > 0 && (
                    <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border)' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                        GENERATED ACTION TASKS ({linkedTasks.length})
                      </div>
                      {linkedTasks.map((t) => (
                        <div key={t._id} className="decision-task-row">
                          <div>
                            <strong>{t.taskCode}</strong> — {t.title}
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Owner: {t.primaryOwnerId?.name || 'Unassigned'} • Due: {new Date(t.deadline).toLocaleDateString()}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                            <PdcaBadge stage={t.pdcaStage} />
                            <EisenhowerBadge quadrant={t.eisenhowerQuadrant} />
                            <StatusBadge status={t.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!d.isInformationalOnly && hasPermission('task.create') && (
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        setActionModalDecision(d);
                        setActionTask({ ...actionTask, title: d.title, pdcaStage: d.pdcaStage });
                      }}
                    >
                      + Generate Action Task
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {hasPermission('decision.manage') && (
            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Record Decision</h3>
              <form onSubmit={addDecision}>
                <div className="form-group">
                  <label>Decision Title</label>
                  <input className="form-control" value={decisionForm.title} onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea className="form-control" rows={3} value={decisionForm.description} onChange={(e) => setDecisionForm({ ...decisionForm, description: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>PDCA Stage</label>
                  <select className="form-control" value={decisionForm.pdcaStage} onChange={(e) => setDecisionForm({ ...decisionForm, pdcaStage: e.target.value })}>
                    <option value="PLAN">PLAN</option>
                    <option value="DO">DO</option>
                    <option value="CHECK">CHECK</option>
                    <option value="ACT">ACT</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={decisionForm.isInformationalOnly}
                      onChange={(e) => setDecisionForm({ ...decisionForm, isInformationalOnly: e.target.checked })}
                      style={{ marginRight: 8 }}
                    />
                    Informational only (no task required)
                  </label>
                </div>
                <button className="btn btn-primary" type="submit" disabled={busyKey === 'decision'}>
                  {busyKey === 'decision' ? <><span className="spinner" /> Saving...</> : 'Save Decision'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'participants' && (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p) => (
                  <tr key={p._id}>
                    <td>{p.userId?.name}</td>
                    <td>{p.userId?.email}</td>
                    <td>{p.role}</td>
                    <td><span className="badge badge-blue">{p.attendanceStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingAgenda && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Edit Agenda Item</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setEditingAgenda(null)}>Close</button>
            </div>
            <form onSubmit={saveEditedAgenda}>
              <div className="form-group">
                <label>Title</label>
                <input className="form-control" value={editingAgenda.title} onChange={(e) => setEditingAgenda({ ...editingAgenda, title: e.target.value })} required />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>PDCA Stage</label>
                  <select className="form-control" value={editingAgenda.pdcaStage} onChange={(e) => setEditingAgenda({ ...editingAgenda, pdcaStage: e.target.value })}>
                    <option value="PLAN">PLAN</option>
                    <option value="DO">DO</option>
                    <option value="CHECK">CHECK</option>
                    <option value="ACT">ACT</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Priority</label>
                  <select className="form-control" value={editingAgenda.priority} onChange={(e) => setEditingAgenda({ ...editingAgenda, priority: e.target.value })}>
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Expected Outcome</label>
                <input className="form-control" value={editingAgenda.expectedOutcome || ''} onChange={(e) => setEditingAgenda({ ...editingAgenda, expectedOutcome: e.target.value })} />
              </div>
              <button className="btn btn-primary" type="submit" disabled={busyKey === 'edit-agenda'}>
                {busyKey === 'edit-agenda' ? <><span className="spinner" /> Saving...</> : 'Save Agenda'}
              </button>
            </form>
          </div>
        </div>
      )}

      {actionModalDecision && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Generate Action Plan from {actionModalDecision.decisionCode}</h3>
              <button className="btn btn-secondary btn-sm" disabled={busyKey === 'generate-task'} onClick={() => setActionModalDecision(null)}>Close</button>
            </div>
            <form onSubmit={generateTaskFromDecision}>
              <div className="form-group">
                <label>Task Title</label>
                <input className="form-control" value={actionTask.title} onChange={(e) => setActionTask({ ...actionTask, title: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Primary Owner</label>
                <select className="form-control" value={actionTask.primaryOwnerId} onChange={(e) => setActionTask({ ...actionTask, primaryOwnerId: e.target.value })} required>
                  <option value="">Select owner...</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.designation})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Reviewer (Who Verifies Completion)</label>
                <select className="form-control" value={actionTask.reviewerId} onChange={(e) => setActionTask({ ...actionTask, reviewerId: e.target.value })}>
                  <option value="">Default (Creator)</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.designation})</option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>PDCA Stage</label>
                  <select className="form-control" value={actionTask.pdcaStage} onChange={(e) => setActionTask({ ...actionTask, pdcaStage: e.target.value })}>
                    <option value="PLAN">PLAN</option>
                    <option value="DO">DO</option>
                    <option value="CHECK">CHECK</option>
                    <option value="ACT">ACT</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Eisenhower Quadrant</label>
                  <select className="form-control" value={actionTask.eisenhowerQuadrant} onChange={(e) => setActionTask({ ...actionTask, eisenhowerQuadrant: e.target.value })}>
                    <option value="Q1">Q1 — Urgent & Important</option>
                    <option value="Q2">Q2 — Important, Not Urgent</option>
                    <option value="Q3">Q3 — Urgent, Not Important</option>
                    <option value="Q4">Q4 — Neither</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Deadline</label>
                <input type="date" className="form-control" value={actionTask.deadline} onChange={(e) => setActionTask({ ...actionTask, deadline: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={actionTask.requireProof}
                    onChange={(e) => setActionTask({ ...actionTask, requireProof: e.target.checked })}
                    style={{ marginRight: 8 }}
                  />
                  Require Proof File Upload on Submit (Mandatory)
                </label>
              </div>
              <button className="btn btn-primary" type="submit" disabled={busyKey === 'generate-task'}>
                {busyKey === 'generate-task' ? <><span className="spinner" /> Creating...</> : 'Create & Assign Task'}
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'followup' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3>Action Plan &amp; Completion Check</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Tracks completion of action plans created in this meeting or carried over from previous follow-up meetings.
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Task</th>
                  <th>Owner</th>
                  <th>Department</th>
                  <th>PDCA / Priority</th>
                  <th>Progress</th>
                  <th>Deadline</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {trackedTasks.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="table-empty">No action plan tasks linked to this meeting yet.</td>
                  </tr>
                ) : (
                  trackedTasks.map((t) => (
                    <tr key={t._id}>
                      <td><strong>{t.taskCode}</strong></td>
                      <td>{t.title}</td>
                      <td>{t.primaryOwnerId?.name || '—'}</td>
                      <td>{t.departmentId?.name || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <PdcaBadge stage={t.pdcaStage} />
                          <EisenhowerBadge quadrant={t.eisenhowerQuadrant} />
                        </div>
                      </td>
                      <td>{t.progressPercent || 0}%</td>
                      <td>{new Date(t.deadline).toLocaleDateString()}</td>
                      <td><StatusBadge status={t.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showFollowUpModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Create Follow-Up Meeting</h3>
              <button className="btn btn-secondary btn-sm" disabled={busyKey === 'create-follow-up'} onClick={() => setShowFollowUpModal(false)}>Close</button>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 12 }}>
              Copies agendas, minutes, decisions, and links all action plan tasks from <strong>{meeting.meetingCode}</strong> to the new follow-up meeting to review completion.
            </p>
            <form onSubmit={handleCreateFollowUp}>
              <div className="form-group">
                <label>Follow-Up Meeting Title</label>
                <input className="form-control" value={followUpForm.title} onChange={(e) => setFollowUpForm({ ...followUpForm, title: e.target.value })} required />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Date</label>
                  <input type="date" className="form-control" value={followUpForm.date} onChange={(e) => setFollowUpForm({ ...followUpForm, date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Agendas to Carry</label>
                  <select className="form-control" value={followUpForm.carryMode} onChange={(e) => setFollowUpForm({ ...followUpForm, carryMode: e.target.value })}>
                    <option value="ALL">All Agendas, Minutes &amp; Decisions</option>
                    <option value="UNRESOLVED">Unresolved / Non-Closed Agendas Only</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Start Time</label>
                  <input type="time" className="form-control" value={followUpForm.startTime} onChange={(e) => setFollowUpForm({ ...followUpForm, startTime: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>End Time</label>
                  <input type="time" className="form-control" value={followUpForm.endTime} onChange={(e) => setFollowUpForm({ ...followUpForm, endTime: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" type="submit" disabled={busyKey === 'create-follow-up'}>
                  {busyKey === 'create-follow-up' ? <><span className="spinner" /> Creating Follow-Up...</> : 'Create Follow-Up Meeting'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowFollowUpModal(false)} disabled={busyKey === 'create-follow-up'}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
