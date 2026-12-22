import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest, state, updateState } from '../../state.js';

export function AddInventoryModal({ open, products = [], centres = [], onClose }) {
  const { setView, showModal, showToast } = useApp();
  const [inventoryId] = useState(() => 'INV' + Math.random().toString(36).substring(2, 9).toUpperCase());
  const [productId, setProductId] = useState('');
  const [centreId, setCentreId] = useState('');
  const [qtyStr, setQtyStr] = useState('10');
  const [status, setStatus] = useState('in-stock');

  const selectedCentre = useMemo(() => centres.find((c) => c.centre_id === centreId), [centres, centreId]);
  const qty = parseInt(qtyStr, 10) || 0;
  const currLoad = selectedCentre ? Number(selectedCentre.current_load || 0) : 0;
  const capacity = selectedCentre ? Number(selectedCentre.capacity || 0) : 0;
  const remainingCap = Math.max(0, capacity - currLoad);
  const newLoad = currLoad + qty;
  const isAtMax = Boolean(selectedCentre && currLoad >= capacity);
  const exceeds = Boolean(selectedCentre && newLoad > capacity);

  const existingItem = useMemo(
    () =>
      (state.adminData?.inventory || []).find(
        (i) => i.product_id === productId && i.centre_id === centreId
      ),
    [productId, centreId]
  );

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedCentre && currLoad + qty > capacity) {
      showModal({
        title: 'Capacity Reached',
        message: `This fulfilment centre cannot accept ${qty} units. It is at ${currLoad}/${capacity} units capacity.`,
        type: 'error',
      });
      return;
    }

    try {
      await apiRequest('/v1/inventory/', {
        method: 'POST',
        body: JSON.stringify({
          inventory_id: inventoryId,
          product_id: productId,
          centre_id: centreId,
          quantity_available: qty,
          quantity_reserved: 0,
          status,
        }),
      });

      try {
        const latestCentres = await apiRequest('/v1/center/');
        state.adminData.centres = latestCentres;
        updateState({});
      } catch (err) {
        console.warn('Could not re-fetch centres', err);
      }

      onClose();
      showToast('Inventory updated successfully! Centre load updated.', 'success');
      setView('inventory');
    } catch (err) {
      showModal({
        title: 'Failed to Add Inventory',
        message: err.message,
        type: 'error',
      });
    }
  };

  return (
    <div
      id="active-custom-modal"
      className="custom-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="custom-modal-dialog" role="dialog" aria-modal="true" style={{ maxWidth: '520px' }}>
        <div className="custom-modal-header">
          <h3 className="custom-modal-title">+ Add New Inventory</h3>
          <button type="button" className="custom-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="custom-modal-body">
            <div className="cm-form-group mb-3">
              <label className="cm-label">Inventory ID (Auto-Generated)</label>
              <input type="text" className="cm-input cm-readonly" value={inventoryId} readOnly tabIndex={-1} />
            </div>

            <div className="cm-form-group mb-3">
              <label className="cm-label">Select Product</label>
              <select className="cm-input" value={productId} onChange={(e) => setProductId(e.target.value)} required>
                <option value="">-- Choose Product --</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.name} ({p.product_id})
                  </option>
                ))}
              </select>
            </div>

            <div className="cm-form-group mb-3">
              <label className="cm-label">Select Fulfilment Centre</label>
              <select className="cm-input" value={centreId} onChange={(e) => setCentreId(e.target.value)} required>
                <option value="">-- Choose Fulfilment Centre --</option>
                {centres.map((c) => {
                  const load = Number(c.current_load || 0);
                  const cap = Number(c.capacity || 0);
                  const isFull = cap > 0 && load >= cap;
                  return (
                    <option key={c.centre_id} value={c.centre_id}>
                      {c.centre_id} - {c.city} ({load}/{cap} units){isFull ? ' [FULL - 100%]' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="cm-form-group" style={{ marginBottom: 0 }}>
                <label className="cm-label">Initial Quantity</label>
                <input
                  type="number"
                  className="cm-input"
                  min="0"
                  value={qtyStr}
                  onChange={(e) => {
                    const v = e.target.value;
                    setQtyStr(v);
                    setStatus((parseInt(v, 10) || 0) === 0 ? 'out-stock' : 'in-stock');
                  }}
                  required
                />
              </div>
              <div className="cm-form-group" style={{ marginBottom: 0 }}>
                <label className="cm-label">Status</label>
                <select className="cm-input" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="in-stock">IN-STOCK</option>
                  <option value="out-stock">OUT-STOCK</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs text-slate-600 mt-2">
              {!selectedCentre ? (
                'Select a product and fulfilment centre to inspect current and updated capacity load.'
              ) : (
                <>
                  {existingItem && (
                    <div className="mb-2 p-2 rounded bg-amber-50 border border-amber-200 text-amber-800">
                      ℹ️ <strong>Existing Allocation ({existingItem.inventory_id}):</strong> This product already exists at
                      this centre ({existingItem.quantity_available} units available). Submitting will{' '}
                      <strong>restock</strong> this allocation by +{qty} units!
                    </div>
                  )}
                  <div>
                    <strong>Centre:</strong> {centreId}
                  </div>
                  <div>
                    Current Load: <strong>{currLoad}</strong> / {capacity} (
                    {capacity > 0 ? Math.round((currLoad / capacity) * 100) : 0}%)
                  </div>
                  <div>
                    Load after adding inventory:{' '}
                    <strong style={{ color: exceeds ? 'var(--danger)' : 'var(--success)' }}>
                      {newLoad} / {capacity} ({capacity > 0 ? Math.round((newLoad / capacity) * 100) : 0}%)
                    </strong>
                  </div>
                  {isAtMax && (
                    <p style={{ color: 'var(--danger)', fontWeight: 'bold', marginTop: '4px' }}>
                      ⛔ Warehouse is at 100% capacity! No more stock can be added.
                    </p>
                  )}
                  {!isAtMax && exceeds && (
                    <p style={{ color: 'var(--danger)', fontWeight: 'bold', marginTop: '4px' }}>
                      ⚠️ Exceeds capacity! Only {remainingCap} units can be added.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="custom-modal-footer">
            <button type="button" className="btn-cancel-gray" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn-confirm-green"
              disabled={isAtMax || exceeds}
              style={isAtMax || exceeds ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
            >
              Create Inventory
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
