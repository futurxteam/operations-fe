import { useEffect, useState } from 'react';
import { api } from '../api';
import { PdcaBadge, EisenhowerBadge, StatusBadge } from './Badges';
import PaginationBar from './PaginationBar';

export default function ReportsView() {
  const [tasks, setTasks] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [exporting, setExporting] = useState('');
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ pdcaStage: '', eisenhowerQuadrant: '', overdue: '' });

  async function load(nextPage = page, nextLimit = limit) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        ...Object.fromEntries(Object.entries(filters).filter(([, v]) => Boolean(v))),
      }).toString();
      const res = await api.get(`/reports/tasks?${qs}`);
      setTasks(res.tasks || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page, limit);
  }, [page, limit, filters.pdcaStage, filters.eisenhowerQuadrant, filters.overdue]);

  async function exportReport(format) {
    setExporting(format);
    try {
      const qs = new URLSearchParams({
        format,
        ...Object.fromEntries(Object.entries(filters).filter(([, v]) => Boolean(v))),
      }).toString();
      const ext = format === 'excel' ? 'xlsx' : format;
      await api.downloadFile(`/reports/export?${qs}`, `pdca-tasks-report.${ext}`);
    } finally {
      setExporting('');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Operational Reports & Exports</h2>
          <p>Filter PDCA, Eisenhower, and overdue tasks and export to PDF, Excel, or CSV</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary" disabled={Boolean(exporting)} onClick={() => exportReport('csv')}>
            {exporting === 'csv' ? <><span className="spinner" /> Exporting...</> : 'Export CSV'}
          </button>
          <button className="btn btn-secondary" disabled={Boolean(exporting)} onClick={() => exportReport('excel')}>
            {exporting === 'excel' ? <><span className="spinner" /> Exporting...</> : 'Export Excel'}
          </button>
          <button className="btn btn-primary" disabled={Boolean(exporting)} onClick={() => exportReport('pdf')}>
            {exporting === 'pdf' ? <><span className="spinner" /> Exporting...</> : 'Export PDF'}
          </button>
        </div>
      </div>

      <div className="card filter-bar">
        <select className="form-control filter-select" value={filters.pdcaStage} onChange={(e) => { setPage(1); setFilters({ ...filters, pdcaStage: e.target.value }); }}>
          <option value="">All PDCA</option>
          <option value="PLAN">PLAN</option>
          <option value="DO">DO</option>
          <option value="CHECK">CHECK</option>
          <option value="ACT">ACT</option>
        </select>
        <select className="form-control filter-select" value={filters.eisenhowerQuadrant} onChange={(e) => { setPage(1); setFilters({ ...filters, eisenhowerQuadrant: e.target.value }); }}>
          <option value="">All Quadrants</option>
          <option value="Q1">Q1</option>
          <option value="Q2">Q2</option>
          <option value="Q3">Q3</option>
          <option value="Q4">Q4</option>
        </select>
        <select className="form-control filter-select" value={filters.overdue} onChange={(e) => { setPage(1); setFilters({ ...filters, overdue: e.target.value }); }}>
          <option value="">All Deadlines</option>
          <option value="true">Overdue Only</option>
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Owner</th>
                <th>Department</th>
                <th>PDCA</th>
                <th>Eisenhower</th>
                <th>Status</th>
                <th>Deadline</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="table-empty"><span className="spinner" /> Loading reports...</td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">No report rows match the selected filters.</td>
                </tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t._id}>
                    <td><strong>{t.taskCode}</strong></td>
                    <td>{t.title}</td>
                    <td>{t.primaryOwnerId?.name}</td>
                    <td>{t.departmentId?.name || '—'}</td>
                    <td><PdcaBadge stage={t.pdcaStage} /></td>
                    <td><EisenhowerBadge quadrant={t.eisenhowerQuadrant} /></td>
                    <td><StatusBadge status={t.status} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(t.deadline).toLocaleDateString()}</td>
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
