import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest, state, updateState } from '../../state.js';

export function AdjustStockModal({ item, productName, centres = [], onClose }) {
  const { showModal, showToast } = useApp();
  const [mode, setMode] = useState('add');
  const [qtyStr, setQtyStr] = useState('');
  const [resStr, setResStr] = useState(String(Number(item?.quantity_reserved) || 0));
  const [status, setStatus] = useState((item?.status || 'in-stock').toUpperCase());
  const [userTouchedStatus, setUserTouchedStatus] = useState(false);

  if (!item) return null;

  const centre = centres.find((c) => c.centre_id === item.centre_id);
  const currAvail = Number(item.quantity_available) || 0;
  const currRes = Number(item.quantity_reserved) || 0;
  const currTotalUnits = currAvail + currRes;
  const centreLoad = centre ? Number(centre.current_load || 0) : 0;
  const centreCap = centre ? Number(centre.capacity || 0) : 0;

  const parsedVal = qtyStr === '' ? 0 : Math.max(0, parseInt(qtyStr, 10) || 0);
  let calcAvail = currAvail;
  if (mode === 'add') calcAvail = currAvail + parsedVal;
  else if (mode === 'remove') calcAvail = Math.max(0, currAvail - parsedVal);
  else if (mode === 'set') calcAvail = qtyStr === '' ? currAvail : parsedVal;

  const calcRes = resStr !== '' ? Math.max(0, parseInt(resStr, 10) || 0) : currRes;
  const suggestedStatus = calcAvail <= 0 ? 'OUT-STOCK' : 'IN-STOCK';
  const effectiveStatus = userTouchedStatus ? status : suggestedStatus;

  const newTotalUnits = calcAvail + calcRes;
  const deltaUnits = newTotalUnits - currTotalUnits;
  const projectedCentreLoad = Math.max(0, centreLoad + deltaUnits);
  const exceedsCapacity = Boolean(centre && deltaUnits > 0 && projectedCentreLoad > centreCap);
  const invalidRemove = mode === 'remove' && currAvail - parsedVal < 0;
  const isDisabled = exceedsCapacity || invalidRemove;

  const qtyLabel =
    mode === 'add' ? 'Quantity to Add (+)' : mode === 'remove' ? 'Quantity to Remove (-)' : 'New Absolute Quantity';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isDisabled) return;

    const payload = {
      quantity_available: calcAvail,
      quantity_reserved: calcRes,
      status: effectiveStatus.toLowerCase(),
    };

    try {
      await apiRequest(`/v1/inventory/${item.inventory_id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      const target = (state.adminData?.inventory || []).find((i) => i.inventory_id === item.inventory_id);
      if (target) {
        target.quantity_available = calcAvail;
        target.quantity_reserved = calcRes;
        target.status = payload.status;
      }

      try {
        state.adminData.centres = await apiRequest('/v1/center/');
      } catch (err) {
        console.warn('Could not re-fetch centres:', err);
      }

      updateState({});
      onClose();
      showToast(`Stock adjusted for ${item.inventory_id}! Centre load updated.`, 'success');
    } catch (err) {
      showModal({
        title: 'Stock Adjustment Failed',
        message: 'Failed to adjust stock: ' + err.message,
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
      <div className="custom-modal-dialog" role="dialog" aria-modal="true" style={{ maxWidth: '560px' }}>
        <div className="custom-modal-header">
          <h3 className="custom-modal-title">
            Adjust Stock — {item.inventory_id} / {productName}
          </h3>
          <button type="button" className="custom-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="custom-modal-body">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <div className="cm-form-group" style={{ marginBottom: 0 }}>
                <label className="cm-label">Inventory ID</label>
                <input type="text" className="cm-input cm-readonly" value={item.inventory_id} readOnly tabIndex={-1} />
              </div>
              <div className="cm-form-group" style={{ marginBottom: 0 }}>
                <label className="cm-label">Product</label>
                <input type="text" className="cm-input cm-readonly" value={productName} readOnly tabIndex={-1} />
              </div>
              <div className="cm-form-group" style={{ marginBottom: 0 }}>
                <label className="cm-label">Fulfilment Centre</label>
                <input
                  type="text"
                  className="cm-input cm-readonly"
                  value={`${item.centre_id}${centre ? ` (${centre.city})` : ''}`}
                  readOnly
                  tabIndex={-1}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4 p-3 rounded bg-slate-50 border border-slate-200">
              <div>
                <span className="text-xs text-slate-500 block">Current Available Qty</span>
                <strong className="text-base text-slate-800">{currAvail} units</strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Current Reserved Qty</span>
                <strong className="text-base text-slate-800">{currRes} units</strong>
              </div>
            </div>

            <div className="cm-form-group mb-3">
              <label className="cm-label">Adjustment Mode</label>
              <div className="flex gap-4 items-center mt-1">
                {[
                  { value: 'add', label: 'Add Stock (+)' },
                  { value: 'remove', label: 'Remove Stock (-)' },
                  { value: 'set', label: 'Set Absolute' },
                ].map((opt) => (
                  <label key={opt.value} className="inline-flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer">
                    <input
                      type="radio"
                      name="adj-mode"
                      value={opt.value}
                      checked={mode === opt.value}
                      onChange={() => setMode(opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="cm-form-group mb-3">
              <label className="cm-label">{qtyLabel}</label>
              <input
                type="number"
                className="cm-input"
                min="0"
                placeholder="0"
                value={qtyStr}
                onChange={(e) => setQtyStr(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="cm-form-group mb-3">
              <label className="cm-label">Update Reserved Quantity (Optional)</label>
              <input
                type="number"
                className="cm-input"
                min="0"
                value={resStr}
                onChange={(e) => setResStr(e.target.value)}
              />
            </div>

            <div className="cm-form-group mb-3">
              <label className="cm-label">Inventory Status</label>
              <select
                className="cm-input"
                value={effectiveStatus}
                onChange={(e) => {
                  setUserTouchedStatus(true);
                  setStatus(e.target.value);
                }}
              >
                <option value="IN-STOCK">IN-STOCK</option>
                <option value="OUT-STOCK">OUT-STOCK</option>
              </select>
            </div>

            <div className="p-3 rounded border border-slate-200 bg-slate-50 text-xs text-slate-700 flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span>
                  New Available Qty: <strong>{calcAvail} units</strong>
                </span>
                <span>
                  New Reserved Qty: <strong>{calcRes} units</strong>
                </span>
              </div>
              <div>
                Suggested Status:{' '}
                <span
                  className={`status-chip ${suggestedStatus === 'OUT-STOCK' ? 'out-stock' : 'in-stock'}`}
                  style={{ marginLeft: '4px', fontSize: '11px' }}
                >
                  {suggestedStatus}
                </span>
              </div>
              {centre && (
                <div className="pt-2 mt-1 border-t border-slate-200">
                  <span>
                    Centre <strong>{centre.centre_id}</strong> Load: {centreLoad} →{' '}
                    <strong style={{ color: projectedCentreLoad > centreCap ? 'var(--danger)' : 'var(--text-main)' }}>
                      {projectedCentreLoad}
                    </strong>{' '}
                    / {centreCap} units
                  </span>
                </div>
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
              disabled={isDisabled}
              style={isDisabled ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
            >
              Confirm Adjustment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
