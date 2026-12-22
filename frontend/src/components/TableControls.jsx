import React from 'react';

export function TableControls({
  searchPlaceholder = 'Search...',
  searchValue = '',
  onSearch,
  filterLabel = 'Filter',
  filterValue = '',
  filterOptions = [],
  onFilter,
  page = 1,
  hasMore = false,
  onPrev,
  onNext,
}) {
  return (
    <div className="table-toolbar">
      <div className="table-toolbar-filters">
        <div className="table-search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="table-search-input"
            placeholder={searchPlaceholder}
            value={searchValue || ''}
            onChange={(e) => onSearch?.(e.target.value)}
          />
        </div>

        {filterOptions.length > 0 && (
          <select
            className="table-filter-select"
            value={filterValue || ''}
            onChange={(e) => onFilter?.(e.target.value)}
          >
            <option value="">{filterLabel}: All</option>
            {filterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="table-pagination-group">
        <span className="table-page-badge">Page {page}</span>
        <button type="button" className="table-page-btn" onClick={onPrev} disabled={page <= 1}>
          ← Previous
        </button>
        <button type="button" className="table-page-btn" onClick={onNext} disabled={!hasMore}>
          Next →
        </button>
      </div>
    </div>
  );
}
