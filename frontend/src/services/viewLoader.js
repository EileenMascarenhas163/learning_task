import { apiRequest, state, updateState } from '../state.js';

const PAGE_SIZE = 10;

export function ensureAdminPaginationState() {
  if (!state.adminPagination) {
    state.adminPagination = {
      orders: { page: 1, search: '', status: '' },
      products: { page: 1, search: '', category: '' },
      inventory: { page: 1, search: '', status_filter: '' },
      shipments: { page: 1, search: '', status: '' },
    };
  }
}

function buildAdminQuery(section) {
  const cfg = state.adminPagination[section] || { page: 1 };
  const params = new URLSearchParams({ skip: (cfg.page - 1) * PAGE_SIZE, limit: PAGE_SIZE });
  Object.entries(cfg).forEach(([key, val]) => {
    if (key !== 'page' && val) params.append(key, val);
  });
  return params.toString();
}

async function loadAdminView(view) {
  if (!state.adminData) state.adminData = {};
  state.adminDataError = '';

  try {
    if (view === 'dashboard') {
      const [orders, inventory, shipments, products, centres, customers] = await Promise.all([
        apiRequest('/v1/orders/?skip=0&limit=10'),
        apiRequest('/v1/inventory/?skip=0&limit=10'),
        apiRequest('/v1/shipments/?skip=0&limit=10'),
        apiRequest('/v1/products/?skip=0&limit=10'),
        apiRequest('/v1/center/'),
        apiRequest('/v1/customers/').catch(() => []),
      ]);
      Object.assign(state.adminData, { orders: orders || [], inventory: inventory || [], shipments: shipments || [], products: products || [], centres: centres || [], customers: customers || [] });
    } else if (view === 'orders') {
      state.adminData.orders = await apiRequest(`/v1/orders/?${buildAdminQuery('orders')}`);
    } else if (view === 'inventory') {
      const [inventory, products, centres] = await Promise.all([
        apiRequest(`/v1/inventory/?${buildAdminQuery('inventory')}`),
        apiRequest('/v1/products/?skip=0&limit=100'),
        apiRequest('/v1/center/'),
      ]);
      Object.assign(state.adminData, { inventory: inventory || [], products: products || [], centres: centres || [] });
    } else if (view === 'products') {
      state.adminData.products = await apiRequest(`/v1/products/?${buildAdminQuery('products')}`);
    } else if (view === 'shipments') {
      state.adminData.shipments = await apiRequest(`/v1/shipments/?${buildAdminQuery('shipments')}`);
    } else if (view === 'centers') {
      state.adminData.centres = await apiRequest('/v1/center/');
    }
  } catch (err) {
    state.adminDataError = err.message || 'Unable to load admin data.';
    console.error('Failed to fetch admin data:', err);
  }
}

async function loadCustomerView(view) {
  const customerId = state.user?.customer_id;

  if (['dashboard', 'order-new', 'cart', 'orders', 'track'].includes(view)) {
    try {
      const [catalog, inventory] = await Promise.all([
        apiRequest('/v1/products/?skip=0&limit=100'),
        apiRequest('/v1/inventory/?skip=0&limit=100'),
      ]);
      state.catalog = catalog || [];
      state.inventory = inventory || [];
      state.catalogError = '';
    } catch (e) {
      state.catalogError = e.message || 'Unable to load catalog.';
      state.catalog = [];
      state.inventory = [];
    }
  }

  if (view === 'profile' && customerId) {
    state.customerProfile = await apiRequest(`/v1/customers/${customerId}`).catch(() => null);
  }

  if ((view === 'dashboard' || view === 'orders') && customerId) {
    state.orders = await apiRequest(`/v1/orders/?customer_id=${customerId}&skip=0&limit=100`).catch(() => []);
  }

  if (view === 'track' && customerId) {
    const orders = await apiRequest(`/v1/orders/?customer_id=${customerId}&skip=0&limit=100`).catch(() => []);
    state.orders = orders || [];
    state.customerTrackingList = await Promise.all(
      state.orders.map(async (order) => {
        const shipments = await apiRequest(`/v1/shipments/by-order/${order.order_id}`).catch(() => []);
        return { order, shipment: shipments?.[0] || null };
      })
    );
  }
}

export async function loadViewDataForRole(view) {
  state.activeView = view;
  localStorage.setItem('retailco_active_view', view);
  ensureAdminPaginationState();
  updateState({ activeView: view });

  if (!state.token) return;

  const role = state.user?.role;
  if (role === 'admin') {
    await loadAdminView(view);
  } else if (role === 'support') {
    state.supportTickets = await apiRequest('/api/v1/tickets/?skip=0&limit=50').catch(() => []);
  } else if (role === 'customer') {
    await loadCustomerView(view);
  }

  updateState({});
}
