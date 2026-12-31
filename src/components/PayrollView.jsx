import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function PayrollView() {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();
  const canAccess =
    Boolean(user?.isSystemAdmin || user?.scope === 'ORG' || hasPermission('organization.manage') || user?.employeeType === 'HR');

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [error, setError] = useState('');

  async function load(customFrom = fromDate, customTo = toDate, doSync = false) {
    if (!canAccess) {
      setLoading(false);
      return;
    }
    if (doSync) setSyncing(true);
    else setLoading(true);
    setError('');
    if (doSync) setSyncNotice('');
    try {
      const qs = new URLSearchParams({
        ...(customFrom ? { from: customFrom } : {}),
        ...(customTo ? { to: customTo } : {}),
        ...(doSync ? { sync: 'true' } : {}),
      }).toString();
      const res = await api.get(`/payroll/summary${qs ? `?${qs}` : ''}`);
      setData(res);
      if (!customFrom && res.fromDate) setFromDate(res.fromDate);
      if (!customTo && res.toDate) setToDate(res.toDate);
      if (doSync && res.syncInfo) {
        if (res.syncInfo.error) {
          setError(res.syncInfo.error);
        } else if (res.syncInfo.skipped) {
          setSyncNotice(`Using cached DB data — last synced less than 10 min ago. Next API sync available in ${res.syncInfo.nextSyncInMinutes} min.`);
        } else if (res.syncInfo.synced) {
          setSyncNotice(`Synced ${res.syncInfo.syncedDays || 0} day record(s) from Hik-Connect.`);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load payroll summary');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (!canAccess) {
    return (
      <div className="card">
        <h3>Access Restricted</h3>
        <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
          Only Administrators and HR employees can access Payroll.
        </p>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const employees = (data?.employees || []).filter(
    (e) =>
      !q ||
      e.name?.toLowerCase().includes(q) ||
      e.employeeId?.toLowerCase().includes(q) ||
      e.departmentId?.name?.toLowerCase().includes(q)
  );

  const totalReceivable = employees.reduce((acc, e) => acc + (e.summary?.receivableSalary || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Payroll &amp; Salary Calculation</h2>
          <p>
            Cycle: <strong>{data?.fromDate || fromDate || '—'}</strong> to <strong>{data?.toDate || toDate || '—'}</strong>
            {data?.payrollConfig && ` • Half-Day Pay: ${data.payrollConfig.halfDaySalaryPercent}%`}
            {data?.syncInfo?.lastSyncedAt && ` • Last synced: ${new Date(data.syncInfo.lastSyncedAt).toLocaleString()}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary" disabled={loading || syncing} onClick={() => load(fromDate, toDate, true)}>
          {syncing ? <><span className="spinner" /> Syncing...</> : 'Refresh / Sync'}
        </button>
      </div>

      <div className="card filter-bar" style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>From:</label>
          <input type="date" className="form-control" style={{ width: 'auto' }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>To:</label>
          <input type="date" className="form-control" style={{ width: 'auto' }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={() => load(fromDate, toDate)}>
            Apply Range
          </button>
        </div>
        <input
          className="form-control"
          style={{ minWidth: 220 }}
          placeholder="Search employee or dept..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {syncNotice && <div className="alert-success" style={{ marginBottom: 16 }}>{syncNotice}</div>}
      {error && <div className="alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Employees</div>
          <div className="stat-value">{employees.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Receivable Payroll</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>₹{totalReceivable.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Emp ID</th>
                <th>Employee</th>
                <th>Department</th>
                <th>Monthly Salary</th>
                <th>Working Days</th>
                <th>Present / Half / Absent</th>
                <th>Receivable Salary</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="table-empty"><span className="spinner" /> Calculating payroll...</td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty">No employees found.</td>
                </tr>
              ) : (
                employees.map((e) => (
                  <tr
                    key={e._id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/payroll/${e._id}?from=${encodeURIComponent(data?.fromDate || fromDate)}&to=${encodeURIComponent(data?.toDate || toDate)}`)}
                  >
                    <td><strong>{e.employeeId}</strong></td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--primary)' }}>{e.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {e.designation} {e.biometricLink?.linked ? '• Biometric' : '• Not Linked'}
                      </div>
                    </td>
                    <td>{e.departmentId?.name || '—'}</td>
                    <td>₹{(e.summary?.monthlySalary || 0).toLocaleString('en-IN')}</td>
                    <td>{e.summary?.totalWorkingDays || 0}</td>
                    <td>
                      <span className="badge badge-green">{e.summary?.presentDays || 0}P</span>{' '}
                      <span className="badge badge-purple">{e.summary?.paidLeaveDays || 0}PL</span>{' '}
                      <span className="badge badge-amber">{e.summary?.halfDays || 0}H</span>{' '}
                      <span className="badge badge-red">{e.summary?.absentDays || 0}A</span>
                    </td>
                    <td>
                      <strong style={{ color: 'var(--success)' }}>
                        ₹{(e.summary?.receivableSalary || 0).toLocaleString('en-IN')}
                      </strong>
                    </td>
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
