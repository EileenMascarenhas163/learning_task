import React from 'react';
import { Icon } from '../../../components/Icon.jsx';

export function DashboardKpiCards({
  totalRevenue,
  activeOrderCount,
  aov,
  lostRevenue,
  cancelledOrderCount,
  networkPct,
  totalLoad,
  totalCap,
  regionLabel,
  inventoryValuation,
  totalInventoryUnits,
  activeShipmentsCount,
}) {
  const loadColor = networkPct > 85 ? 'var(--danger)' : networkPct > 60 ? 'var(--warning)' : 'var(--success)';

  return (
    <div className="kpi-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
      <div className="kpi-card">
        <div className="flex justify-between items-start">
          <div>
            <h4>FILTERED REVENUE</h4>
            <div className="value" style={{ color: 'var(--primary)' }}>
              ₹{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Across {activeOrderCount} active orders
            </div>
          </div>
          <span className="kpi-icon"><Icon name="money" /></span>
        </div>
      </div>

      <div className="kpi-card">
        <div className="flex justify-between items-start">
          <div>
            <h4>AVERAGE ORDER VALUE</h4>
            <div className="value" style={{ color: '#059669' }}>₹{aov.toFixed(2)}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Net spend per order</div>
          </div>
          <span className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><Icon name="box" /></span>
        </div>
      </div>

      <div className="kpi-card">
        <div className="flex justify-between items-start">
          <div>
            <h4>CANCELLED LOSS</h4>
            <div className="value" style={{ color: 'var(--danger)' }}>₹{lostRevenue.toFixed(2)}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {cancelledOrderCount} orders cancelled
            </div>
          </div>
          <span className="kpi-icon" style={{ background: '#fee2e2', color: '#dc2626' }}><Icon name="box" /></span>
        </div>
      </div>

      <div className="kpi-card">
        <div className="flex justify-between items-start">
          <div>
            <h4> CAPACITY</h4>
            <div className="value" style={{ color: loadColor }}>{networkPct}%</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {totalLoad} / {totalCap} units ({regionLabel})
            </div>
          </div>
          <span className="kpi-icon" style={{ background: '#fef3c7', color: '#d97706' }}><Icon name="truck" /></span>
        </div>
      </div>

      <div className="kpi-card">
        <div className="flex justify-between items-start">
          <div>
            <h4>INVENTORY VALUATION</h4>
            <div className="value" style={{ color: '#6366f1' }}>
              ₹{inventoryValuation.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {totalInventoryUnits} units in selected scope
            </div>
          </div>
          <span className="kpi-icon" style={{ background: '#e0e7ff', color: '#4f46e5' }}><Icon name="box" /></span>
        </div>
      </div>

      <div className="kpi-card">
        <div className="flex justify-between items-start">
          <div>
            <h4>ACTIVE SHIPMENTS</h4>
            <div className="value" style={{ color: 'var(--accent)' }}>{activeShipmentsCount}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>In warehouse or in transit</div>
          </div>
          <span className="kpi-icon accent"><Icon name="truck" /></span>
        </div>
      </div>
    </div>
  );
}
