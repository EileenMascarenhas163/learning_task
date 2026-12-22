import React from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest } from '../../state.js';
import { TableControls } from '../../components/TableControls.jsx';

const SHIPMENT_STATUSES = ['created', 'in-transit', 'delivered', 'cancelled'];

export function AdminShipmentsView() {
  const { appState, setView, showModal, showToast, handleAdminPageChange, handleAdminSearch, handleAdminFilter } = useApp();
  const shipments = appState.adminData?.shipments || [];
  const pagination = appState.adminPagination?.shipments || { page: 1, search: '', status: '' };

  const statusOptions = [
    { label: 'Created', value: 'created' },
    { label: 'In Transit', value: 'in-transit' },
    { label: 'Delivered', value: 'delivered' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  const handleShipmentStatusUpdate = async (shipmentId, newStatus) => {
    try {
      await apiRequest(`/v1/shipments/${shipmentId}/status?status=${encodeURIComponent(newStatus)}`, {
        method: 'PUT',
      });
      showToast(`Shipment #${shipmentId} updated to ${newStatus}.`, 'success');
      setView('shipments');
    } catch (err) {
      showModal({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3>Shipments Overview</h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">Live tracking and carrier coordination.</p>
        </div>
        <button
          type="button"
          className="primary-button text-xs sm:text-sm py-2 px-3.5 whitespace-nowrap self-start sm:self-auto"
          onClick={() => setView('shipments')}
        >
          ↻ Refresh Shipments
        </button>
      </div>

      <TableControls
        searchPlaceholder="Search by Shipment, Order, or Tracking ID..."
        searchValue={pagination.search}
        onSearch={(val) => handleAdminSearch('shipments', val)}
        filterLabel="Status"
        filterValue={pagination.status}
        filterOptions={statusOptions}
        onFilter={(val) => handleAdminFilter('shipments', 'status', val)}
        page={pagination.page}
        hasMore={shipments.length === 10}
        onPrev={() => handleAdminPageChange('shipments', -1)}
        onNext={() => handleAdminPageChange('shipments', 1)}
      />

      <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
        <table className="data-table min-w-[760px] w-full">
          <thead>
            <tr>
              <th>Shipment ID</th>
              <th>Order ID</th>
              <th>Carrier</th>
              <th>Tracking Number</th>
              <th>Status</th>
              <th>Estimated Delivery</th>
            </tr>
          </thead>
          <tbody>
            {shipments.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No shipments found.
                </td>
              </tr>
            ) : (
              shipments.map((s) => (
                <tr key={s.shipment_id}>
                  <td>
                    <strong>#{s.shipment_id}</strong>
                  </td>
                  <td>
                    <code>{s.order_id}</code>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600 }}>{s.carrier || 'Pending assignment'}</span>
                  </td>
                  <td>
                    <code>{s.tracking_number || 'N/A'}</code>
                  </td>
                  <td>
                    <select
                      value={s.status}
                      onChange={(e) => handleShipmentStatusUpdate(s.shipment_id, e.target.value)}
                      style={{
                        padding: '5px 8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: '1px solid var(--border)',
                        background: '#ffffff',
                        cursor: 'pointer',
                      }}
                    >
                      {SHIPMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {s.estimated_delivery_date ? new Date(s.estimated_delivery_date).toLocaleDateString() : 'Pending'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
