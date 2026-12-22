import React from 'react';

export function DashboardFilterBar({
  filters,
  totalOrders,
  filteredCount,
  centreCities,
  productCategories,
  onFilterChange,
  onReset,
}) {
  const hasActiveFilters =
    filters.region !== 'all' ||
    filters.category !== 'all' ||
    filters.dateRange !== 'all';

  return (
    <div className="panel mb-6 p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            Filters
          </span>
          <span className="text-xs text-slate-500">
            Showing {filteredCount} of {totalOrders} orders
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full md:w-auto">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Region / City</label>
            <select
              className="cm-input text-xs py-1.5"
              style={{ width: '100%' }}
              value={filters.region}
              onChange={(e) => onFilterChange('region', e.target.value)}
            >
              <option value="all">All Regions</option>
              {centreCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Category</label>
            <select
              className="cm-input text-xs py-1.5"
              style={{ width: '100%' }}
              value={filters.category}
              onChange={(e) => onFilterChange('category', e.target.value)}
            >
              <option value="all">All Categories</option>
              {productCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Time Horizon</label>
            <select
              className="cm-input text-xs py-1.5"
              style={{ width: '100%' }}
              value={filters.dateRange}
              onChange={(e) => onFilterChange('dateRange', e.target.value)}
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <button type="button" className="text-xs text-rose-600 font-bold hover:underline self-end md:self-center" onClick={onReset}>
            ✕ Reset Filters
          </button>
        )}
      </div>
    </div>
  );
}
