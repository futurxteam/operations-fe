import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

function getYesterdayIst() {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000 - 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function AttendanceView() {
  const { hasPermission } = useAuth();
  const canView = hasPermission('employee.manage') || hasPermission('organization.manage');
  const [date, setDate] = useState(getYesterdayIst);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  async function loadReport(targetDate = date) {
    if (!canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/attendance/report?date=${encodeURIComponent(targetDate)}`);
      setReport(res);
    } catch (err) {
      setError(err.message || 'Failed to fetch attendance report');
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport(date);
  }, [date]);

  function exportCsv() {
    if (!report?.rows?.length) return;
    const header = ['Name', 'Group / Dept', 'Person Code', 'Check-In (IST)', 'Check-Out (IST)', 'Punches', 'Device'];
    const lines = [
      header.join(','),
      ...filteredRows.map((r) =>
        [r.name, r.group, r.personCode, r.checkIn, r.checkOut, r.punchCount, r.device]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${report.date}.csv`;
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
  const filteredRows = (report?.rows || []).filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.group.toLowerCase().includes(q) ||
      r.personCode.toLowerCase().includes(q)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Employee Attendance</h2>
          <p>Date-wise biometric Check-In &amp; Check-Out report synced from HikCentral Connect</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading || !filteredRows.length}
            onClick={exportCsv}
          >
            Export CSV
          </button>
          <button type="button" className="btn btn-primary" disabled={loading} onClick={() => loadReport(date)}>
            {loading ? <><span className="spinner" /> Loading...</> : 'Refresh Report'}
          </button>
        </div>
      </div>

      <div className="card filter-bar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>Date:</label>
          <input
            type="date"
            className="form-control"
            style={{ width: 'auto' }}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <input
            className="form-control"
            style={{ minWidth: 220 }}
            placeholder="Search name, dept, or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {report?.tokenExpiresAt && (
          <span className="badge badge-green">
            Token valid till {new Date(report.tokenExpiresAt).toLocaleString()}
          </span>
        )}
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}{' '}
          <Link to="/settings" style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline', marginLeft: 6 }}>
            Open Settings
          </Link>
        </div>
      )}

      {report && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Report Date</div>
            <div className="stat-value" style={{ fontSize: '1.3rem' }}>{report.date}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Staff Punched</div>
            <div className="stat-value" style={{ color: 'var(--primary)' }}>{report.totalPeople}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Punch Events</div>
            <div className="stat-value">{report.totalEvents}</div>
          </div>
        </div>
      )}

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
              {loading ? (
                <tr>
                  <td colSpan={7} className="table-empty"><span className="spinner" /> Loading attendance report...</td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty">No attendance punches found for {date}.</td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.personId}>
                    <td><strong>{r.name}</strong></td>
                    <td>{r.group}</td>
                    <td>{r.personCode}</td>
                    <td><span className="badge badge-green">{r.checkIn}</span></td>
                    <td>
                      {r.checkOut !== '—' ? (
                        <span className="badge badge-blue">{r.checkOut}</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                    <td>{r.punchCount}</td>
                    <td>{r.device}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
