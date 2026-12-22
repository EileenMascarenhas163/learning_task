import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest } from '../../state.js';
import { Icon } from '../../components/Icon.jsx';
import { TableControls } from '../../components/TableControls.jsx';

const CATEGORIES = ['Electronics', 'Appliances', 'Footwear', 'Accessories', 'Others'];

export function AdminProductsView() {
  const { appState, setView, showModal, showToast, handleAdminPageChange, handleAdminSearch, handleAdminFilter } = useApp();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const products = appState.adminData?.products || [];
  const categoryOptions = CATEGORIES.map((cat) => ({ label: cat, value: cat }));
  const pagination = appState.adminPagination?.products || { page: 1, search: '', category: '' };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);

    const payload = {
      name: data.name.trim(),
      category: data.category || 'General',
      price: parseFloat(data.price),
      weight: data.weight ? parseFloat(data.weight) : null,
      description: data.description ? data.description.trim() : null,
      image_url: data.image_url ? data.image_url.trim() : null,
    };

    if (!payload.name) {
      showModal({ title: 'Invalid Product', message: 'Product name cannot be empty.', type: 'error' });
      return;
    }
    if (!Number.isFinite(payload.price) || payload.price <= 0) {
      showModal({ title: 'Invalid Product', message: 'Price must be greater than 0.', type: 'error' });
      return;
    }

    try {
      await apiRequest('/v1/products/', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setShowAddForm(false);
      await setView('products');
      showToast(`Product "${payload.name}" created successfully!`, 'success');
    } catch (err) {
      showModal({ title: 'Creation Failed', message: err.message, type: 'error' });
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    const name = editingProduct.name.trim();
    const price = parseFloat(editingProduct.price);
    const weight = editingProduct.weight !== '' && editingProduct.weight != null ? parseFloat(editingProduct.weight) : null;

    if (!name) {
      showModal({ title: 'Invalid Name', message: 'Product name cannot be empty.', type: 'error' });
      return;
    }
    if (isNaN(price) || price <= 0) {
      showModal({ title: 'Invalid Price', message: 'Price must be greater than 0.', type: 'error' });
      return;
    }

    setEditSaving(true);
    try {
      await apiRequest(`/v1/products/${editingProduct.product_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, category: editingProduct.category, price, weight }),
      });
      setEditingProduct(null);
      await setView('products');
      showToast(`Product "${name}" updated successfully!`, 'success');
    } catch (err) {
      showModal({ title: 'Update Failed', message: err.message, type: 'error' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteProduct = (productId, productName) => {
    showModal({
      title: 'Confirm Delete',
      message: `Are you sure you want to delete ${productName}? This action cannot be undone.`,
      type: 'warning',
      confirmText: 'Delete Product',
      onConfirm: async () => {
        try {
          await apiRequest(`/v1/products/${productId}`, { method: 'DELETE' });
          await setView('products');
          showToast('Product deleted successfully.', 'danger');
        } catch (err) {
          showModal({ title: 'Delete Failed', message: 'Failed to delete product: ' + err.message, type: 'error' });
        }
      },
    });
  };

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3>Product Catalog</h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">Manage global product catalog and pricing.</p>
        </div>
        <button
          type="button"
          className="primary-button text-xs sm:text-sm py-2 px-4 whitespace-nowrap"
          style={{ background: showAddForm ? 'var(--text-muted)' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
          onClick={() => setShowAddForm((prev) => !prev)}
        >
          {showAddForm ? '✕ Close Form' : '+ Add New Product'}
        </button>
      </div>

      <TableControls
        searchPlaceholder="Search by Product Name or ID..."
        searchValue={pagination.search}
        onSearch={(val) => handleAdminSearch('products', val)}
        filterLabel="Category"
        filterValue={pagination.category}
        filterOptions={categoryOptions}
        onFilter={(val) => handleAdminFilter('products', 'category', val)}
        page={pagination.page}
        hasMore={products.length === 10}
        onPrev={() => handleAdminPageChange('products', -1)}
        onNext={() => handleAdminPageChange('products', 1)}
      />

      {showAddForm && (
        <div className="p-4 sm:p-6 mb-6 rounded-xl border border-slate-200 bg-slate-50/70 shadow-xs">
          <h4 className="mb-4 text-sm sm:text-base font-bold text-slate-900">Add New Product to Catalog</h4>
          <form onSubmit={handleCreateProduct}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <label className="field">
                <span>Product Name</span>
                <input name="name" type="text" placeholder="Gaming Headset" required />
              </label>
              <label className="field">
                <span>Category</span>
                <select name="category" required defaultValue="" style={{ cursor: 'pointer' }}>
                  <option value="" disabled>
                    Select Category
                  </option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Price (₹)</span>
                <input name="price" type="number" step="0.01" min="0" placeholder="1499.00" required />
              </label>
              <label className="field">
                <span>Weight (kg)</span>
                <input name="weight" type="number" step="0.01" min="0.01" placeholder="0.45" />
              </label>
            </div>
            <button className="primary-button text-xs sm:text-sm py-2.5 px-6" type="submit">
              Save Product
            </button>
          </form>
        </div>
      )}

      <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
        <table className="data-table min-w-[700px] w-full">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Category</th>
              <th>Price</th>
              <th>Weight</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No products found matching your search.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.product_id}>
                  <td>
                    <code>{p.product_id}</code>
                  </td>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>
                    <span className="status-chip placed">{p.category || 'General'}</span>
                  </td>
                  <td style={{ fontWeight: 700 }}>₹{Number(p.price).toFixed(2)}</td>
                  <td>{p.weight != null ? `${p.weight} kg` : 'N/A'}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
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
                        onClick={() => setEditingProduct({ ...p, price: p.price ?? '', weight: p.weight ?? '' })}
                      >
                        <Icon name="tag" /> Edit
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        style={{
                          padding: '5px 12px',
                          fontSize: '11px',
                          background: 'var(--danger-light)',
                          color: 'var(--danger-text)',
                          border: '1px solid #fca5a5',
                          boxShadow: 'var(--shadow-xs)',
                        }}
                        onClick={() => handleDeleteProduct(p.product_id, p.name)}
                      >
                        <Icon name="box" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editingProduct && (
        <div
          id="active-custom-modal"
          className="custom-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingProduct(null);
          }}
        >
          <div className="custom-modal-dialog" role="dialog" aria-modal="true" style={{ maxWidth: '520px' }}>
            <div className="custom-modal-header">
              <h3 className="custom-modal-title">Edit Product - {editingProduct.name}</h3>
              <button
                type="button"
                className="custom-modal-close"
                onClick={() => setEditingProduct(null)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="custom-modal-body">
                <div className="cm-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="cm-form-group">
                    <label htmlFor="cm-edit-product-id" className="cm-label">Product ID</label>
                    <input
                      type="text"
                      id="cm-edit-product-id"
                      className="cm-input cm-readonly"
                      value={editingProduct.product_id}
                      readOnly
                      tabIndex={-1}
                    />
                  </div>
                  <div className="cm-form-group">
                    <label htmlFor="cm-edit-name" className="cm-label">Product Name</label>
                    <input
                      type="text"
                      id="cm-edit-name"
                      className="cm-input"
                      value={editingProduct.name}
                      onChange={(e) => setEditingProduct((prev) => ({ ...prev, name: e.target.value }))}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>

                <div className="cm-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="cm-form-group">
                    <label htmlFor="cm-edit-category" className="cm-label">Category</label>
                    <select
                      id="cm-edit-category"
                      className="cm-select"
                      style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid var(--border)', padding: '0 10px' }}
                      value={editingProduct.category || 'General'}
                      onChange={(e) => setEditingProduct((prev) => ({ ...prev, category: e.target.value }))}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      {editingProduct.category && !CATEGORIES.includes(editingProduct.category) && (
                        <option value={editingProduct.category}>{editingProduct.category}</option>
                      )}
                    </select>
                  </div>
                  <div className="cm-form-group">
                    <label htmlFor="cm-edit-price" className="cm-label">Price (₹)</label>
                    <div className="cm-input-affix-wrap">
                      <span className="cm-input-prefix">₹</span>
                      <input
                        type="number"
                        id="cm-edit-price"
                        className="cm-input"
                        step="0.01"
                        min="0.01"
                        value={editingProduct.price}
                        onChange={(e) => setEditingProduct((prev) => ({ ...prev, price: e.target.value }))}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="cm-form-group" style={{ marginBottom: '12px' }}>
                  <label htmlFor="cm-edit-weight" className="cm-label">Weight</label>
                  <div className="cm-input-affix-wrap">
                    <input
                      type="number"
                      id="cm-edit-weight"
                      className="cm-input has-suffix"
                      step="0.01"
                      min="0"
                      value={editingProduct.weight}
                      onChange={(e) => setEditingProduct((prev) => ({ ...prev, weight: e.target.value }))}
                      placeholder="0.00"
                    />
                    <span className="cm-input-suffix">kg</span>
                  </div>
                </div>
              </div>

              <div className="custom-modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="cm-btn cm-btn-secondary" onClick={() => setEditingProduct(null)}>
                  Cancel
                </button>
                <button type="submit" className="cm-btn cm-btn-primary" disabled={editSaving}>
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
