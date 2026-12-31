export default function CycleRangeBar({
  fromDate,
  toDate,
  setFromDate,
  setToDate,
  currentCycle,
  previousCycle,
  onApply,
  disabled = false,
}) {
  const isCurrent =
    currentCycle && fromDate === currentCycle.fromDate && toDate === currentCycle.toDate;
  const isPrevious =
    previousCycle && fromDate === previousCycle.fromDate && toDate === previousCycle.toDate;

  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      {previousCycle && (
        <button
          type="button"
          className={`btn btn-sm ${isPrevious ? 'btn-primary' : 'btn-secondary'}`}
          disabled={disabled}
          onClick={() => {
            setFromDate(previousCycle.fromDate);
            setToDate(previousCycle.toDate);
            onApply(previousCycle.fromDate, previousCycle.toDate);
          }}
        >
          Previous ({previousCycle.fromDate} → {previousCycle.toDate})
        </button>
      )}
      {currentCycle && (
        <button
          type="button"
          className={`btn btn-sm ${isCurrent ? 'btn-primary' : 'btn-secondary'}`}
          disabled={disabled}
          onClick={() => {
            setFromDate(currentCycle.fromDate);
            setToDate(currentCycle.toDate);
            onApply(currentCycle.fromDate, currentCycle.toDate);
          }}
        >
          Current ({currentCycle.fromDate} → {currentCycle.toDate})
        </button>
      )}
      <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>From:</label>
      <input
        type="date"
        className="form-control"
        style={{ width: 'auto' }}
        value={fromDate}
        onChange={(e) => setFromDate(e.target.value)}
      />
      <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>To:</label>
      <input
        type="date"
        className="form-control"
        style={{ width: 'auto' }}
        value={toDate}
        onChange={(e) => setToDate(e.target.value)}
      />
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={disabled || !fromDate || !toDate}
        onClick={() => onApply(fromDate, toDate)}
      >
        Apply Custom
      </button>
    </div>
  );
}
