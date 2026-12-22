import React from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest } from '../../state.js';
import { TableControls } from '../../components/TableControls.jsx';

export function AdminOrdersView() {
  const { appState, setView, showModal, handleAdminPageChange, handleAdminSearch, handleAdminFilter } = useApp();
  const orders = [...(appState.adminData?.orders || [])];
  const pagination = appState.adminPagination?.orders || { page: 1, search: '', status: '' };

  const handleOrderStatusUpdate = async (orderId, newStatus) => {
    try {
      await apiRequest(`/v1/orders/${orderId}/status?status=${encodeURIComponent(newStatus)}`, {
        method: 'PUT',
      });
      showModal({ title: 'Success', message: `Order #${orderId} updated to ${newStatus}.`, type: 'success' });
      setView('orders');
    } catch (err) {
      showModal({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  const statusOptions = [
    { label: 'Placed', value: 'placed' },
    { label: 'Confirmed', value: 'confirmed' },
    { label: 'Shipped', value: 'shipped' },
    { label: 'Delivered', value: 'delivered' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3>Orders Management</h3>
        </div>
        <button
          type="button"
          className="primary-button text-xs sm:text-sm py-2 px-3.5 whitespace-nowrap self-start sm:self-auto"
          onClick={() => setView('orders')}
        >
          ↻ Refresh Orders
        </button>
      </div>

      <TableControls
        searchPlaceholder="Search by Order ID or Customer ID..."
        searchValue={pagination.search}
        onSearch={(val) => handleAdminSearch('orders', val)}
        filterLabel="Status"
        filterValue={pagination.status}
        filterOptions={statusOptions}
        onFilter={(val) => handleAdminFilter('orders', 'status', val)}
        page={pagination.page}
        hasMore={orders.length === 10}
        onPrev={() => handleAdminPageChange('orders', -1)}
        onNext={() => handleAdminPageChange('orders', 1)}
      />

      {appState.adminDataError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {appState.adminDataError}
        </div>
      )}

      <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
        <table className="data-table min-w-[760px] w-full">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Products</th>
              <th style={{ textAlign: 'center' }}>Qty</th>
              <th>Status</th>
              <th>Payment</th>
              <th>Amount</th>
              <th style={{ textAlign: 'right' }}>Date</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No orders found matching your search/filter criteria.
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const productCounts = (order.product_ids || []).reduce((acc, id) => {
                  acc[id] = (acc[id] || 0) + 1;
                  return acc;
                }, {});
                const totalQty = (order.product_ids || []).length;

                return (
                  <tr key={order.order_id}>
                    <td>
                      <strong>#{order.order_id}</strong>
                    </td>
                    <td>
                      <code>{order.customer_id}</code>
                    </td>
                    <td>
                      {Object.entries(productCounts).map(([id, qty]) => (
                        <div key={id} style={{ whiteSpace: 'nowrap', marginBottom: '2px' }}>
                          <code>{id}</code>{' '}
                          <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>x{qty}</span>
                        </div>
                      ))}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{totalQty}</td>
                    <td>
                      <select
                        value={order.status}
                        onChange={(e) => handleOrderStatusUpdate(order.order_id, e.target.value)}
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
                        {['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'].map((s) => (
                          <option key={s} value={s}>
                            {s.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {order.payment_status ? order.payment_status.toUpperCase() : 'N/A'}
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>{order.payment_method || ''}</div>
                    </td>
                    <td style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                      ₹{Number(order.total_amount || 0).toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '12px' }}>
                      {order.created_at ? new Date(order.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
