import React from 'react';
import { useApp } from '../../../context/AppContext.jsx';

export function DashboardCentresGrid({ filteredCentres = [] }) {
  const { setView } = useApp();

  return (
    <section className="panel">
      <div className="panel-heading flex justify-between items-center">
        <div>
          <h3>Fulfilment Centre Load &amp; Storage Distribution</h3>
          <p>Real-time physical capacity monitoring across logistics hubs.</p>
        </div>
        <button type="button" className="primary-button text-xs py-1.5 px-3" onClick={() => setView('centers')}>
          View All Centres
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
        {filteredCentres.map((c) => {
          const pct = Math.min(100, c.capacity > 0 ? Math.round(((c.current_load || 0) / c.capacity) * 100) : 0);
          const barColor = pct >= 100 ? 'var(--danger)' : pct > 75 ? 'var(--warning)' : 'var(--success)';
          return (
            <div key={c.centre_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="flex justify-between items-center mb-1.5">
                <strong className="text-sm text-slate-800">
                  {c.centre_id} ({c.city})
                </strong>
                <span className="text-xs font-bold" style={{ color: barColor }}>
                  {pct}%
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 mb-2">
                <span>
                  Current Load: <strong>{c.current_load}</strong>
                </span>
                <span>
                  Capacity: <strong>{c.capacity} units</strong>
                </span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '99px', overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: barColor, borderRadius: '99px' }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
