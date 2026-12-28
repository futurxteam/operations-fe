export function PdcaBadge({ stage }) {
  const map = {
    PLAN: 'badge-blue',
    DO: 'badge-purple',
    CHECK: 'badge-amber',
    ACT: 'badge-green',
  };
  return <span className={`badge ${map[stage] || 'badge-slate'}`}>{stage}</span>;
}

export function EisenhowerBadge({ quadrant }) {
  const map = {
    Q1: 'badge-red',
    Q2: 'badge-blue',
    Q3: 'badge-amber',
    Q4: 'badge-slate',
  };
  return <span className={`badge ${map[quadrant] || 'badge-slate'}`}>{quadrant}</span>;
}

export function StatusBadge({ status }) {
  const map = {
    NOT_STARTED: 'badge-slate',
    IN_PROGRESS: 'badge-blue',
    ON_HOLD: 'badge-amber',
    SUBMITTED_FOR_REVIEW: 'badge-purple',
    COMPLETED: 'badge-green',
    REOPENED: 'badge-red',
    SCHEDULED: 'badge-blue',
    CANCELLED: 'badge-red',
    DRAFT: 'badge-slate',
    SUBMITTED: 'badge-amber',
    APPROVED: 'badge-green',
    REJECTED: 'badge-red',
  };
  return <span className={`badge ${map[status] || 'badge-slate'}`}>{status?.replace(/_/g, ' ')}</span>;
}
