import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import CycleRangeBar from './CycleRangeBar';

function getCurrentIstMonth() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7);
}

function formatDuration(mins = 0) {
  const m = Math.max(0, Number(mins) || 0);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${String(rem).padStart(2, '0')}m`;
}

function AttendanceStatusBadge({ status }) {
  const map = {
    ON_TIME: { cls: 'badge-green', label: 'ON TIME' },
    LATE: { cls: 'badge-amber', label: 'LATE' },
    HALF_DAY: { cls: 'badge-red', label: 'HALF DAY' },
    SINGLE_PUNCH: { cls: 'badge-slate', label: 'SINGLE PUNCH' },
  };
  const item = map[status] || { cls: 'badge-slate', label: status || '—' };
  return <span className={`badge ${item.cls}`}>{item.label}</span>;
}

export default function MyAttendanceView() {
  const [searchParams] = useSearchParams();
  const [month, setMonth] = useState('');
  const [from, setFrom] = useState(searchParams.get('from') || '');
  const [to, setTo] = useState(searchParams.get('to') || '');
  const [status, setStatus] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function load(opts = {}) {
    const doSync = Boolean(opts.sync);
    if (doSync) setSyncing(true);
    else setLoading(true);
    setError('');
    if (doSync) setNotice('');
    try {
      const m = opts.month ?? month;
      const f = opts.from ?? from;
      const t = opts.to ?? to;
      const s = opts.status ?? status;
      const qs = new URLSearchParams({
        ...(m ? { month: m } : {}),
        ...(f ? { from: f } : {}),
        ...(t ? { to: t } : {}),
        ...(s ? { status: s } : {}),
        ...(doSync ? { sync: 'true' } : {}),
      }).toString();
      const res = await api.get(`/attendance/my?${qs}`);
      setData(res);
      if (!f && !m && res.fromDate) setFrom(res.fromDate);
      if (!t && !m && res.toDate) setTo(res.toDate);
      if (doSync && res.syncInfo) {
        if (res.syncInfo.error) {
          setError(res.syncInfo.error);
        } else if (res.syncInfo.skipped) {
          setNotice(`Using cached DB data — last synced less than 10 min ago. Next API sync available in ${res.syncInfo.nextSyncInMinutes} min.`);
        } else if (res.syncInfo.synced) {
          setNotice(`Synced ${res.syncInfo.syncedDays || 0} day record(s) from Hik-Connect.`);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load attendance');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }

  useEffect(() => {
    load();
  }, [month, from, to, status]);

  if (loading && !data) {
    return <div className="card"><span className="spinner" style={{ marginRight: 8 }} />Syncing your biometric attendance...</div>;
  }

  const sla = data?.slaSummary;
  const isFaculty = data?.user?.employeeType === 'FACULTY';

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ fontSize: '0.84rem', marginBottom: 4 }}>
            <Link
              to={`/my-work-leave${from && to ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : ''}`}
              style={{ color: 'var(--primary)' }}
            >
              ← Back to My Work &amp; Leave
            </Link>
          </div>
          <h2>My Attendance</h2>
          <p>
            Cycle: <strong>{data?.fromDate || from || '—'}</strong> to <strong>{data?.toDate || to || '—'}</strong>
            {data?.syncInfo?.lastSyncedAt && ` • Last synced: ${new Date(data.syncInfo.lastSyncedAt).toLocaleString()}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary" disabled={loading || syncing} onClick={() => load({ sync: true })}>
          {syncing ? <><span className="spinner" /> Syncing...</> : 'Sync & Refresh'}
        </button>
      </div>

      {notice && <div className="alert-success" style={{ marginBottom: 16 }}>{notice}</div>}
      {error && <div className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {data && !data.linked ? (
        <div className="card">
          <h3>Biometric Account Not Linked</h3>
          <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
            Your account is not linked to the HikCentral Connect biometric system yet. Please contact your Administrator.
          </p>
        </div>
      ) : (
        <>
          <div className="card filter-bar" style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <CycleRangeBar
              fromDate={from}
              toDate={to}
              setFromDate={(val) => {
                setMonth('');
                setFrom(val);
              }}
              setToDate={(val) => {
                setMonth('');
                setTo(val);
              }}
              currentCycle={data?.currentCycle}
              previousCycle={data?.previousCycle}
              onApply={(f, t) => load({ month: '', from: f, to: t })}
              disabled={loading || syncing}
            />
            <select className="form-control filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="ON_TIME">On Time</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="SINGLE_PUNCH">Single Punch</option>
            </select>
          </div>

          {sla && (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Days Punched</div>
                <div className="stat-value" style={{ color: 'var(--primary)' }}>{sla.daysPunched}</div>
                {!isFaculty && <div className="stat-sub">On Time: {sla.onTimeDays} days</div>}
              </div>
              {!isFaculty && (
                <>
                  <div className="stat-card">
                    <div className="stat-label">On-Time SLA</div>
                    <div className="stat-value" style={{ color: sla.onTimeRate >= 80 ? 'var(--success)' : 'var(--warning)' }}>
                      {sla.onTimeRate}%
                    </div>
                    <div className="stat-sub">Arrival {sla.sla.expectedArrivalTime} (+{sla.sla.graceMinutes}m grace)</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Avg Work / Day</div>
                    <div className="stat-value">{formatDuration(sla.avgWorkMinutes)}</div>
                    <div className="stat-sub">Target: {sla.sla.expectedWorkHours}h / day</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Late / Single Punch</div>
                    <div className="stat-value" style={{ color: (sla.lateDays + sla.singlePunchDays) > 0 ? 'var(--danger)' : 'inherit' }}>
                      {sla.lateDays} / {sla.singlePunchDays}
                    </div>
                    <div className="stat-sub">Half days: {sla.halfDays}</div>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check-In (IST)</th>
                    <th>Check-Out (IST)</th>
                    {!isFaculty && <th>Work Duration</th>}
                    {!isFaculty && <th>Late</th>}
                    {!isFaculty && <th>Status</th>}
                    <th>Punches</th>
                    <th>Device</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={isFaculty ? 5 : 8} className="table-empty"><span className="spinner" /> Syncing attendance...</td>
                    </tr>
                  ) : !(data?.records || []).length ? (
                    <tr>
                      <td colSpan={isFaculty ? 5 : 8} className="table-empty">No attendance records found for the selected filter.</td>
                    </tr>
                  ) : (
                    data.records.map((r) => (
                      <tr key={r._id || r.date}>
                        <td style={{ whiteSpace: 'nowrap' }}><strong>{r.date}</strong></td>
                        <td><span className="badge badge-green">{r.checkIn || '—'}</span></td>
                        <td>{r.checkOut ? <span className="badge badge-blue">{r.checkOut}</span> : '—'}</td>
                        {!isFaculty && <td>{formatDuration(r.workMinutes)}</td>}
                        {!isFaculty && <td>{r.lateMinutes > 0 ? `${r.lateMinutes}m` : '—'}</td>}
                        {!isFaculty && <td><AttendanceStatusBadge status={r.status} /></td>}
                        <td>{r.punchCount}</td>
                        <td>{r.device || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
