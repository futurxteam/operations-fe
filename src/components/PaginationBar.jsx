export default function PaginationBar({
  page = 1,
  limit = 30,
  total = 0,
  totalPages = 1,
  onPageChange,
  onLimitChange,
}) {
  const safeTotalPages = Math.max(1, totalPages || Math.ceil(total / limit) || 1);
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="pagination-bar">
      <div className="pagination-info">
        Showing <strong>{start}–{end}</strong> of <strong>{total}</strong>
      </div>

      <div className="pagination-controls">
        {onLimitChange && (
          <label className="pagination-limit">
            <span>Rows</span>
            <select
              className="form-control"
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
            >
              {[15, 30, 50, 100].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        )}

        <div className="pagination-pages">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Prev
          </button>
          <span className="pagination-page-label">
            Page {page} / {safeTotalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page >= safeTotalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
