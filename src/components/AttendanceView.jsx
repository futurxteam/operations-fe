import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import CycleRangeBar from './CycleRangeBar';

function getCurrentIstMonth() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7);
}

function getYesterdayIst() {
  return new Date(Date.now() + 5.5 * 3600 * 1000 - 86400 * 1000).toISOString().slice(0, 10);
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

export default function AttendanceView() {
  const { hasPermission } = useAuth();
  const canView = hasPermission('employee.manage') || hasPermission('organization.manage');
  const [tab, setTab] = useState('linked');

  // Linked Employees (Default: Active Payroll Cycle)
  const [month, setMonth] = useState('');
  const [linkedFrom, setLinkedFrom] = useState('');
  const [linkedTo, setLinkedTo] = useState('');
  const [cycleMeta, setCycleMeta] = useState({ currentCycle: null, previousCycle: null });
  const [search, setSearch] = useState('');
  const [linkedUsers, setLinkedUsers] = useState([]);
  const [loadingLinked, setLoadingLinked] = useState(true);
  const [syncingLinked, setSyncingLinked] = useState(false);
  const [linkedSyncInfo, setLinkedSyncInfo] = useState(null);
  const [linkedNotice, setLinkedNotice] = useState('');
  const [linkedError, setLinkedError] = useState('');

  // Employee Detail Drawer
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailMonth, setDetailMonth] = useState(getCurrentIstMonth);
  const [detailFrom, setDetailFrom] = useState('');
  const [detailTo, setDetailTo] = useState('');
  const [detailStatus, setDetailStatus] = useState('');
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Raw Biometric Report (By Date)
  const [rawDate, setRawDate] = useState(getYesterdayIst);
  const [rawSearch, setRawSearch] = useState('');
  const [rawReport, setRawReport] = useState(null);
  const [loadingRaw, setLoadingRaw] = useState(false);
  const [rawError, setRawError] = useState('');

  async function loadLinked(opts = {}, doSync = false) {
    if (!canView) {
      setLoadingLinked(false);
      return;
    }
    const targetFrom = typeof opts === 'object' ? (opts.from ?? linkedFrom) : '';
    const targetTo = typeof opts === 'object' ? (opts.to ?? linkedTo) : '';
    if (doSync) setSyncingLinked(true);
    else setLoadingLinked(true);
    setLinkedError('');
    if (doSync) setLinkedNotice('');
    try {
      const qs = new URLSearchParams({
        ...(targetFrom ? { from: targetFrom } : {}),
        ...(targetTo ? { to: targetTo } : {}),
        ...(doSync ? { sync: 'true' } : {}),
      }).toString();
      const res = await api.get(`/attendance/linked-users${qs ? `?${qs}` : ''}`);
      setLinkedUsers(res.users || []);
      setLinkedSyncInfo(res.syncInfo || null);
      setCycleMeta({ currentCycle: res.currentCycle || null, previousCycle: res.previousCycle || null });
      if (!targetFrom && res.fromDate) setLinkedFrom(res.fromDate);
      if (!targetTo && res.toDate) setLinkedTo(res.toDate);
      if (doSync && res.syncInfo) {
        if (res.syncInfo.error) {
          setLinkedError(res.syncInfo.error);
        } else if (res.syncInfo.skipped) {
          setLinkedNotice(`Using cached DB data — last synced less than 10 min ago. Next API sync available in ${res.syncInfo.nextSyncInMinutes} min.`);
        } else if (res.syncInfo.synced) {
          setLinkedNotice(`Synced ${res.syncInfo.syncedDays || 0} day record(s) from Hik-Connect.`);
        }
      }
    } catch (err) {
      setLinkedError(err.message || 'Failed to load linked employees attendance');
    } finally {
      setLoadingLinked(false);
      setSyncingLinked(false);
    }
  }

  async function loadUserDetail(userId, opts = {}) {
    setLoadingDetail(true);
    try {
      const m = opts.month ?? detailMonth;
      const f = opts.from ?? detailFrom;
      const t = opts.to ?? detailTo;
      const s = opts.status ?? detailStatus;
      const qs = new URLSearchParams({
        month: m,
        ...(f ? { from: f } : {}),
        ...(t ? { to: t } : {}),
        ...(s ? { status: s } : {}),
      }).toString();
      const res = await api.get(`/attendance/user/${userId}?${qs}`);
      setDetailData(res);
    } catch (err) {
      setLinkedError(err.message || 'Failed to load employee attendance details');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function loadRawReport(targetDate = rawDate) {
    if (!canView) return;
    setLoadingRaw(true);
    setRawError('');
    try {
      const res = await api.get(`/attendance/report?date=${encodeURIComponent(targetDate)}`);
      setRawReport(res);
    } catch (err) {
      setRawError(err.message || 'Failed to fetch raw biometric report');
      setRawReport(null);
    } finally {
      setLoadingRaw(false);
    }
  }

  useEffect(() => {
    if (tab === 'linked') loadLinked();
    else loadRawReport(rawDate);
  }, [tab, rawDate]);

  function openUserDetail(u) {
    setSelectedUser(u);
    setDetailMonth(month);
    setDetailFrom('');
    setDetailTo('');
    setDetailStatus('');
    loadUserDetail(u._id, { month, from: '', to: '', status: '' });
  }

  function exportDetailCsv() {
    if (!detailData?.records?.length) return;
    const header = ['Date', 'Check-In (IST)', 'Check-Out (IST)', 'Work Duration', 'Late (mins)', 'Status', 'Punches', 'Device'];
    const lines = [
      header.join(','),
      ...detailData.records.map((r) =>
        [
          r.date,
          r.checkIn || '—',
          r.checkOut || '—',
          formatDuration(r.workMinutes),
          r.lateMinutes || 0,
          r.status,
          r.punchCount,
          r.device || '—',
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${detailData.user?.employeeId || 'emp'}-${detailData.month}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (!canView) {
    return (
      <div className="card">
        <h3>Access Restricted</h3>
        <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
          Only Administrators can view Employee Attendance reports.
        </p>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filteredLinked = linkedUsers.filter(
    (u) =>
      !q ||
      u.name?.toLowerCase().includes(q) ||
      u.employeeId?.toLowerCase().includes(q) ||
      u.departmentId?.name?.toLowerCase().includes(q) ||
      u.biometricLink?.personCode?.toLowerCase().includes(q)
  );

  const rq = rawSearch.trim().toLowerCase();
  const filteredRaw = (rawReport?.rows || []).filter(
    (r) => !rq || r.name.toLowerCase().includes(rq) || r.group.toLowerCase().includes(rq) || r.personCode.toLowerCase().includes(rq)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Employee Attendance</h2>
          <p>
            Biometric-linked employee attendance stored in DB
            {linkedSyncInfo?.lastSyncedAt && ` • Last synced: ${new Date(linkedSyncInfo.lastSyncedAt).toLocaleString()}`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={loadingLinked || syncingLinked || loadingRaw}
          onClick={() => (tab === 'linked' ? loadLinked({ from: linkedFrom, to: linkedTo }, true) : loadRawReport(rawDate))}
        >
          {(loadingLinked || syncingLinked || loadingRaw) ? <><span className="spinner" /> Syncing...</> : 'Sync & Refresh'}
        </button>
      </div>
      {tab === 'linked' && linkedNotice && <div className="alert-success" style={{ marginBottom: 16 }}>{linkedNotice}</div>}

      <div className="tabs">
        <button className={`tab-btn ${tab === 'linked' ? 'active' : ''}`} onClick={() => setTab('linked')}>
          Linked Employees ({linkedUsers.length})
        </button>
        <button className={`tab-btn ${tab === 'raw' ? 'active' : ''}`} onClick={() => setTab('raw')}>
          All Biometric Punches (By Date)
        </button>
      </div>

      {tab === 'linked' && (
        <>
          <div className="card filter-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <CycleRangeBar
              fromDate={linkedFrom}
              toDate={linkedTo}
              setFromDate={setLinkedFrom}
              setToDate={setLinkedTo}
              currentCycle={cycleMeta.currentCycle}
              previousCycle={cycleMeta.previousCycle}
              onApply={(f, t) => loadLinked({ from: f, to: t }, false)}
              disabled={loadingLinked || syncingLinked}
            />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="form-control"
                style={{ minWidth: 230 }}
                placeholder="Search employee, dept, or code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Link to="/employees" className="btn btn-secondary btn-sm">
                Link Employees in Directory
              </Link>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={loadingLinked || filteredLinked.length === 0}
                onClick={() => {
                  const qs = new URLSearchParams({
                    ...(linkedFrom ? { from: linkedFrom } : {}),
                    ...(linkedTo ? { to: linkedTo } : {}),
                    ...(search.trim() ? { search: search.trim() } : {}),
                  }).toString();
                  api.downloadFile(
                    `/attendance/linked-users/export${qs ? `?${qs}` : ''}`,
                    `attendance-${linkedFrom || 'cycle'}-to-${linkedTo || 'cycle'}.xlsx`
                  );
                }}
              >
                Export Excel
              </button>
            </div>
          </div>

          {linkedError && (
            <div className="alert-error" style={{ marginBottom: 16 }}>
              {linkedError}{' '}
              <Link to="/settings" style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline', marginLeft: 6 }}>
                Open Settings
              </Link>
            </div>
          )}

          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Emp ID</th>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Biometric Code</th>
                    <th>Days Punched</th>
                    <th>On-Time SLA</th>
                    <th>Avg Work</th>
                    <th>Late / Single</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingLinked ? (
                    <tr>
                      <td colSpan={8} className="table-empty"><span className="spinner" /> Syncing attendance from HikCentral Connect...</td>
                    </tr>
                  ) : filteredLinked.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="table-empty">
                        No biometric-linked employees found. Link employees in <Link to="/employees">Employees</Link>.
                      </td>
                    </tr>
                  ) : (
                    filteredLinked.map((u) => (
                      <tr key={u._id} style={{ cursor: 'pointer' }} onClick={() => openUserDetail(u)}>
                        <td><strong>{u.employeeId}</strong></td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--primary)' }}>{u.name}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.designation}</div>
                        </td>
                        <td>{u.departmentId?.name || '—'}</td>
                        <td><span className="badge badge-purple">{u.biometricLink?.personCode || '—'}</span></td>
                        <td><strong>{u.summary?.daysPunched || 0}</strong></td>
                        <td>
                          {u.employeeType === 'FACULTY' ? (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          ) : (
                            <span className={`badge ${(u.summary?.onTimeRate || 0) >= 80 ? 'badge-green' : 'badge-amber'}`}>
                              {u.summary?.onTimeRate || 0}%
                            </span>
                          )}
                        </td>
                        <td>{formatDuration(u.summary?.avgWorkMinutes || 0)}</td>
                        <td>{u.employeeType === 'FACULTY' ? '—' : (u.summary?.lateDays || 0) + (u.summary?.singlePunchDays || 0)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'raw' && (
        <>
          <div className="card filter-bar">
            <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>Date:</label>
            <input type="date" className="form-control" style={{ width: 'auto' }} value={rawDate} onChange={(e) => setRawDate(e.target.value)} />
            <input
              className="form-control"
              style={{ minWidth: 220 }}
              placeholder="Search name, dept, or code..."
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
            />
          </div>

          {rawError && <div className="alert-error" style={{ marginBottom: 16 }}>{rawError}</div>}

          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Group / Dept</th>
                    <th>Person Code</th>
                    <th>Check-In (IST)</th>
                    <th>Check-Out (IST)</th>
                    <th>Punches</th>
                    <th>Device</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingRaw ? (
                    <tr>
                      <td colSpan={7} className="table-empty"><span className="spinner" /> Loading raw punches...</td>
                    </tr>
                  ) : filteredRaw.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="table-empty">No attendance punches found for {rawDate}.</td>
                    </tr>
                  ) : (
                    filteredRaw.map((r) => (
                      <tr key={r.personId}>
                        <td><strong>{r.name}</strong></td>
                        <td>{r.group}</td>
                        <td>{r.personCode}</td>
                        <td><span className="badge badge-green">{r.checkIn}</span></td>
                        <td>{r.checkOut !== '—' ? <span className="badge badge-blue">{r.checkOut}</span> : '—'}</td>
                        <td>{r.punchCount}</td>
                        <td>{r.device}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {selectedUser && (
        <div className="drawer-backdrop" onClick={() => setSelectedUser(null)}>
          <div className="drawer-panel" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{selectedUser.name} ({selectedUser.employeeId})</h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {selectedUser.departmentId?.name || '—'} • Biometric Code: {selectedUser.biometricLink?.personCode}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={!detailData?.records?.length} onClick={exportDetailCsv}>
                  Export CSV
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedUser(null)}>Close</button>
              </div>
            </div>

            <div className="filter-bar" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)', marginBottom: 14, flexWrap: 'wrap' }}>
              <input
                type="month"
                className="form-control"
                style={{ width: 'auto' }}
                value={detailMonth}
                onChange={(e) => {
                  const m = e.target.value;
                  setDetailMonth(m);
                  setDetailFrom('');
                  setDetailTo('');
                  loadUserDetail(selectedUser._id, { month: m, from: '', to: '' });
                }}
              />
              <input
                type="date"
                className="form-control"
                style={{ width: 'auto' }}
                value={detailFrom}
                onChange={(e) => {
                  setDetailFrom(e.target.value);
                  loadUserDetail(selectedUser._id, { from: e.target.value });
                }}
                title="From Date"
              />
              <input
                type="date"
                className="form-control"
                style={{ width: 'auto' }}
                value={detailTo}
                onChange={(e) => {
                  setDetailTo(e.target.value);
                  loadUserDetail(selectedUser._id, { to: e.target.value });
                }}
                title="To Date"
              />
              <select
                className="form-control"
                style={{ width: 'auto' }}
                value={detailStatus}
                onChange={(e) => {
                  setDetailStatus(e.target.value);
                  loadUserDetail(selectedUser._id, { status: e.target.value });
                }}
              >
                <option value="">All Statuses</option>
                <option value="ON_TIME">On Time</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="SINGLE_PUNCH">Single Punch</option>
              </select>
            </div>

            {loadingDetail ? (
              <div style={{ padding: 24, textAlign: 'center' }}><span className="spinner" /> Syncing &amp; loading attendance...</div>
            ) : detailData ? (
              <>
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', marginBottom: 16 }}>
                  <div className="stat-card">
                    <div className="stat-label">Days Punched</div>
                    <div className="stat-value" style={{ fontSize: '1.35rem' }}>{detailData.slaSummary.daysPunched}</div>
                  </div>
                  {selectedUser.employeeType !== 'FACULTY' && (
                    <div className="stat-card">
                      <div className="stat-label">On-Time SLA</div>
                      <div className="stat-value" style={{ fontSize: '1.35rem', color: 'var(--success)' }}>{detailData.slaSummary.onTimeRate}%</div>
                      <div className="stat-sub">Arrival {detailData.slaSummary.sla.expectedArrivalTime} (+{detailData.slaSummary.sla.graceMinutes}m)</div>
                    </div>
                  )}
                  <div className="stat-card">
                    <div className="stat-label">Avg Work / Day</div>
                    <div className="stat-value" style={{ fontSize: '1.35rem', color: 'var(--primary)' }}>
                      {formatDuration(detailData.slaSummary.avgWorkMinutes)}
                    </div>
                    <div className="stat-sub">Target {detailData.slaSummary.sla.expectedWorkHours}h / day</div>
                  </div>
                  {selectedUser.employeeType !== 'FACULTY' && (
                    <div className="stat-card">
                      <div className="stat-label">Late / Single</div>
                      <div className="stat-value" style={{ fontSize: '1.35rem', color: 'var(--danger)' }}>
                        {detailData.slaSummary.lateDays} / {detailData.slaSummary.singlePunchDays}
                      </div>
                    </div>
                  )}
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Check-In</th>
                        <th>Check-Out</th>
                        <th>Work</th>
                        {selectedUser.employeeType !== 'FACULTY' && <th>Late</th>}
                        {selectedUser.employeeType !== 'FACULTY' && <th>Status</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {detailData.records.length === 0 ? (
                        <tr>
                          <td colSpan={selectedUser.employeeType === 'FACULTY' ? 4 : 6} className="table-empty">No punches recorded for this filter.</td>
                        </tr>
                      ) : (
                        detailData.records.map((r) => (
                          <tr key={r._id || r.date}>
                            <td style={{ whiteSpace: 'nowrap' }}><strong>{r.date}</strong></td>
                            <td><span className="badge badge-green">{r.checkIn || '—'}</span></td>
                            <td>{r.checkOut ? <span className="badge badge-blue">{r.checkOut}</span> : '—'}</td>
                            <td>{formatDuration(r.workMinutes)}</td>
                            {selectedUser.employeeType !== 'FACULTY' && <td>{r.lateMinutes > 0 ? `${r.lateMinutes}m` : '—'}</td>}
                            {selectedUser.employeeType !== 'FACULTY' && <td><AttendanceStatusBadge status={r.status} /></td>}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
