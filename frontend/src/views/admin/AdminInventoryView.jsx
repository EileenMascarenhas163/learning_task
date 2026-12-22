import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest, state, updateState } from '../../state.js';
import { AddInventoryModal } from './AddInventoryModal.jsx';
import { AdjustStockModal } from './AdjustStockModal.jsx';

export function AdminInventoryView() {
  const { appState, setView, showModal, showToast } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);
  const [adjustingItem, setAdjustingItem] = useState(null);

  const inventory = appState.adminData?.inventory || [];
  const products = appState.adminData?.products || appState.catalog || [];
  const centres = appState.adminData?.centres || [];
  const productMap = useMemo(() => new Map(products.map((p) => [p.product_id, p.name])), [products]);

  const handleDeleteInventory = (inventoryId) => {
    const item = inventory.find((i) => i.inventory_id === inventoryId);
    const prodName = item ? productMap.get(item.product_id) || item.product_id : inventoryId;

    showModal({
      title: 'Delete Inventory Record?',
      message: `Are you sure you want to delete ${inventoryId} (${prodName})? This will release warehouse capacity load.`,
      type: 'warning',
      confirmText: 'Delete Inventory',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await apiRequest(`/v1/inventory/${inventoryId}`, { method: 'DELETE' });
          showToast(`Inventory record ${inventoryId} deleted successfully!`, 'success');
          setView('inventory');
        } catch (err) {
          showModal({
            title: 'Delete Failed',
            message: 'Failed to delete inventory: ' + err.message,
            type: 'error',
          });
        }
      },
    });
  };

  const handleInventoryStatusUpdate = async (inventoryId, newStatus) => {
    try {
      await apiRequest(`/v1/inventory/${inventoryId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });

      const item = (state.adminData?.inventory || []).find((i) => i.inventory_id === inventoryId);
      if (item) item.status = newStatus;
      updateState({});

      showToast(`Status for ${inventoryId} updated to "${newStatus.toUpperCase()}"!`, 'success');
      if (newStatus === 'out-stock') {
        setTimeout(() => {
          showToast(`⚠️ ${inventoryId} is now marked as OUT-STOCK.`, 'warning');
        }, 250);
      }
    } catch (err) {
      showModal({
        title: 'Update Failed',
        message: 'Failed to update inventory status: ' + err.message,
        type: 'error',
      });
    }
  };

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3>Inventory Management ({inventory.length} Records)</h3>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button
            type="button"
            className="primary-button text-xs sm:text-sm py-2 px-4"
            style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
            onClick={() => setShowAddModal(true)}
          >
            + Add Inventory
          </button>
        </div>
      </div>

      {inventory.length > 0 ? (
        <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
          <table className="data-table min-w-[720px] w-full">
            <thead>
              <tr>
                <th>Inventory ID</th>
                <th>Product Name</th>
                <th>Centre ID</th>
                <th>Available Qty</th>
                <th>Reserved Qty</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => {
                const avail = Number(item.quantity_available) || 0;
                const isLow = avail <= 10;
                const currentStatus = (item.status || (avail === 0 ? 'out-stock' : 'in-stock')).toLowerCase();
                const productName = productMap.get(item.product_id) || item.product_id;

                return (
                  <tr key={item.inventory_id}>
                    <td>
                      <strong>{item.inventory_id}</strong>
                    </td>
                    <td>
                      <strong>{productName}</strong>
                    </td>
                    <td>
                      <code>{item.centre_id}</code>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: isLow ? 'var(--danger)' : 'var(--success)',
                            display: 'inline-block',
                          }}
                        />
                        <strong className="row-avail-qty">{avail}</strong>
                        {isLow && <span style={{ fontSize: '10px', color: 'var(--danger)', fontWeight: 700 }}>LOW</span>}
                      </div>
                    </td>
                    <td>
                      <span className="row-reserved-qty">{item.quantity_reserved || 0}</span>
                    </td>
                    <td>
                      <select
                        value={currentStatus}
                        onChange={(e) => handleInventoryStatusUpdate(item.inventory_id, e.target.value)}
                        style={{
                          padding: '5px 8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          borderRadius: '6px',
                          border: '1px solid var(--border)',
                          background: '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        <option value="in-stock">IN-STOCK</option>
                        <option value="out-stock">OUT-STOCK</option>
                      </select>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          className="primary-button"
                          style={{
                            padding: '5px 12px',
                            fontSize: '11px',
                            background: '#ffffff',
                            color: 'var(--primary)',
                            border: '1px solid var(--border)',
                            boxShadow: 'var(--shadow-xs)',
                          }}
                          onClick={() => setAdjustingItem(item)}
                        >
                          Adjust Stock
                        </button>
                        <button
                          type="button"
                          className="primary-button"
                          style={{
                            padding: '5px 10px',
                            fontSize: '11px',
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: '1px solid #fecaca',
                          }}
                          onClick={() => handleDeleteInventory(item.inventory_id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>No inventory records found.</p>
      )}

      <AddInventoryModal
        open={showAddModal}
        products={products}
        centres={centres}
        onClose={() => setShowAddModal(false)}
      />

      <AdjustStockModal
        item={adjustingItem}
        productName={adjustingItem ? productMap.get(adjustingItem.product_id) || adjustingItem.product_id : ''}
        centres={centres}
        onClose={() => setAdjustingItem(null)}
      />
    </section>
  );
}
