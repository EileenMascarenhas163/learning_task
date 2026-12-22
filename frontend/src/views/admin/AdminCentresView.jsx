import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest, state, updateState } from '../../state.js';

export function AdminCentresView() {
  const { appState, setView, showModal, showToast } = useApp();
  const [editingCentre, setEditingCentre] = useState(null);
  const [deletingCentre, setDeletingCentre] = useState(null);

  const centres = appState.adminData?.centres || [];

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingCentre) return;

    const city = editingCentre.city.trim();
    const capacity = parseInt(editingCentre.capacity, 10);
    const currentLoad = parseInt(editingCentre.current_load, 10);
    const location = (editingCentre.location || '').trim();

    if (!city || city.length < 2) {
      showModal({ title: 'Invalid City', message: 'City name must be at least 2 characters long.', type: 'error' });
      return;
    }
    if (isNaN(capacity) || capacity < 0) {
      showModal({ title: 'Invalid Capacity', message: 'Capacity must be a non-negative number.', type: 'error' });
      return;
    }
    if (isNaN(currentLoad) || currentLoad < 0) {
      showModal({ title: 'Invalid Current Load', message: 'Current load must be a non-negative number.', type: 'error' });
      return;
    }
    if (currentLoad > capacity) {
      showModal({
        title: 'Capacity Exceeded',
        message: `Current load (${currentLoad} units) cannot exceed warehouse capacity (${capacity} units).`,
        type: 'error',
      });
      return;
    }

    const payload = { city, capacity, current_load: currentLoad, location: location || null };
    try {
      const updated = await apiRequest(`/v1/center/${editingCentre.centre_id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      const targetCentre = (state.adminData?.centres || []).find((x) => x.centre_id === editingCentre.centre_id);
      if (targetCentre) {
        Object.assign(targetCentre, updated || payload);
      }
      updateState({});
      setEditingCentre(null);
      showToast('✅ Fulfilment centre updated successfully!', 'success');
    } catch (err) {
      showModal({
        title: 'Update Failed',
        message: 'Failed to update fulfilment centre: ' + err.message,
        type: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCentre) return;
    try {
      await apiRequest(`/v1/center/${deletingCentre.centre_id}`, { method: 'DELETE' });
      if (state.adminData?.centres) {
        state.adminData.centres = state.adminData.centres.filter(
          (c) => c.centre_id !== deletingCentre.centre_id
        );
      }
      updateState({});
      setDeletingCentre(null);
      showToast('🗑️ Fulfilment centre deleted successfully.', 'danger');
    } catch (err) {
      showModal({
        title: 'Delete Failed',
        message: 'Failed to delete fulfilment centre: ' + err.message,
        type: 'error',
      });
    }
  };

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3>Fulfilment Centres ({centres.length} Locations)</h3>
        </div>
      </div>

      {centres.length > 0 ? (
        <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
          <table className="data-table min-w-[660px] w-full">
            <thead>
              <tr>
                <th>Centre ID</th>
                <th>City</th>
                <th>Capacity</th>
                <th>Current Load</th>
                <th>Location</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {centres.map((c) => {
                const pct = Math.min(100, Math.round(((c.current_load || 0) / (c.capacity || 1)) * 100));
                const loadColor = pct > 85 ? 'var(--danger)' : pct > 60 ? 'var(--warning)' : 'var(--success)';

                return (
                  <tr key={c.centre_id}>
                    <td>
                      <strong>{c.centre_id}</strong>
                    </td>
                    <td>
                      <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{c.city}</span>
                    </td>
                    <td>{c.capacity} units</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <strong>{c.current_load} units</strong>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>{pct}%</span>
                      </div>
                      <div style={{ width: '110px', height: '5px', background: '#e2e8f0', borderRadius: '99px', overflow: 'hidden', marginTop: '5px' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: loadColor, borderRadius: '99px' }} />
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.location || 'N/A'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="primary-button"
                          style={{
                            padding: '5px 12px',
                            fontSize: '11px',
                            background: '#ffffff',
                            color: 'var(--text-main)',
                            border: '1px solid var(--border)',
                            boxShadow: 'var(--shadow-xs)',
                          }}
                          onClick={() =>
                            setEditingCentre({
                              centre_id: c.centre_id,
                              city: c.city || '',
                              capacity: c.capacity ?? 0,
                              current_load: c.current_load ?? 0,
                              location: c.location || '',
                            })
                          }
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="primary-button"
                          style={{
                            padding: '5px 12px',
                            fontSize: '11px',
                            background: '#f0fdf4',
                            color: '#166534',
                            border: '1px solid #bbf7d0',
                          }}
                          onClick={() => setView('inventory')}
                        >
                          Manage Stock
                        </button>
                        <button
                          type="button"
                          className="primary-button"
                          style={{
                            padding: '5px 12px',
                            fontSize: '11px',
                            background: '#ffffff',
                            color: 'var(--danger)',
                            border: '1px solid var(--border)',
                            boxShadow: 'var(--shadow-xs)',
                          }}
                          onClick={() => setDeletingCentre(c)}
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
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          <p>No fulfilment centres found.</p>
        </div>
      )}

      {editingCentre && (
        <div
          id="active-custom-modal"
          className="custom-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingCentre(null);
          }}
        >
          <div className="custom-modal-dialog" role="dialog" aria-modal="true">
            <div className="custom-modal-header">
              <h3 className="custom-modal-title">Edit Fulfilment Centre — {editingCentre.centre_id}</h3>
              <button
                type="button"
                className="custom-modal-close"
                onClick={() => setEditingCentre(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="custom-modal-body">
                <div className="cm-form-group">
                  <label className="cm-label">Centre ID</label>
                  <input type="text" className="cm-input cm-readonly" value={editingCentre.centre_id} readOnly tabIndex={-1} />
                </div>

                <div className="cm-form-group">
                  <label className="cm-label">City</label>
                  <input
                    type="text"
                    className="cm-input"
                    value={editingCentre.city}
                    onChange={(e) => setEditingCentre((prev) => ({ ...prev, city: e.target.value }))}
                    required
                  />
                </div>

                <div className="cm-form-group">
                  <label className="cm-label">Capacity (units)</label>
                  <input
                    type="number"
                    className="cm-input"
                    min="0"
                    value={editingCentre.capacity}
                    onChange={(e) => setEditingCentre((prev) => ({ ...prev, capacity: e.target.value }))}
                    required
                  />
                </div>

                <div className="cm-form-group">
                  <label className="cm-label">Current Load (units)</label>
                  <input
                    type="number"
                    className="cm-input"
                    min="0"
                    value={editingCentre.current_load}
                    onChange={(e) => setEditingCentre((prev) => ({ ...prev, current_load: e.target.value }))}
                    required
                  />
                </div>

                <div className="cm-form-group">
                  <label className="cm-label">
                    Location <span className="cm-label-optional">(optional)</span>
                  </label>
                  <input
                    type="text"
                    className="cm-input"
                    value={editingCentre.location}
                    onChange={(e) => setEditingCentre((prev) => ({ ...prev, location: e.target.value }))}
                    placeholder="e.g. Bhiwandi Logistics Park"
                  />
                </div>
              </div>

              <div className="custom-modal-footer">
                <button type="button" className="btn-cancel-gray" onClick={() => setEditingCentre(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-save-purple">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingCentre && (
        <div
          id="active-custom-modal"
          className="custom-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingCentre(null);
          }}
        >
          <div className="custom-modal-dialog custom-modal-sm" role="dialog" aria-modal="true">
            <div className="custom-modal-header">
              <h3 className="custom-modal-title">Delete Fulfilment Centre?</h3>
              <button
                type="button"
                className="custom-modal-close"
                onClick={() => setDeletingCentre(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="custom-modal-body">
              <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.5, margin: 0 }}>
                Are you sure you want to delete centre{' '}
                <strong>
                  {deletingCentre.centre_id} ({deletingCentre.city})
                </strong>
                ? This action cannot be undone.
              </p>
            </div>
            <div className="custom-modal-footer">
              <button type="button" className="btn-cancel-gray" onClick={() => setDeletingCentre(null)}>
                Cancel
              </button>
              <button type="button" className="btn-delete-red" onClick={handleConfirmDelete}>
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
