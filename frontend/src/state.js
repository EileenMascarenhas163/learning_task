export function getUserCartKey(user) {
  const id = user?.customer_id || user?.username;
  return id ? `retailco_cart_${id}` : 'retailco_cart_guest';
}

const initialUser = JSON.parse(localStorage.getItem('retailco_user')) || null;

// Remove any legacy access token previously persisted in localStorage
localStorage.removeItem('retailco_token');

export let state = {
  user: initialUser,
  token: '',
  activeView: localStorage.getItem('retailco_active_view') || 'dashboard',
  customerProfile: null,
  catalog: [],
  cart: JSON.parse(localStorage.getItem(getUserCartKey(initialUser))) || [],
};

const stateListeners = new Set();

export function subscribeState(listener) {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

export function updateState(newState) {
  state = { ...state, ...newState };

  if (newState.user !== undefined) {
    if (newState.user) {
      localStorage.setItem('retailco_user', JSON.stringify(newState.user));
    } else {
      localStorage.removeItem('retailco_user');
    }
  }

  if (newState.activeView !== undefined) {
    localStorage.setItem('retailco_active_view', newState.activeView);
  }

  // Persist cart to the specific active user's key (preserves each user's cart in localStorage)
  if (newState.cart !== undefined) {
    const key = getUserCartKey(state.user);
    localStorage.setItem(key, JSON.stringify(newState.cart));
  }

  // When logging out, detach in-memory cart/session without deleting the user's saved cart from localStorage
  if (newState.token === '' || newState.user === null) {
    state.cart = [];
    state.customerProfile = null;
    state.orders = [];
    localStorage.removeItem('retailco_active_view');
  }

  stateListeners.forEach((listener) => listener({ ...state }));
}

export const API_ROOT = '';

let refreshPromise = null;

export async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_ROOT}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.access_token) return null;
      updateState({ token: data.access_token });
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest(path, options = {}, _retried = false) {
  const headers = {
    'Content-Type': 'application/json',
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_ROOT}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  // Attempt silent refresh once on 401 before expiring the session
  if (response.status === 401) {
    if (!_retried) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        return apiRequest(path, options, true);
      }
    }
    updateState({ user: null, token: '', activeView: 'dashboard' });
    if (window.renderApp) window.renderApp();
    window.showModal({
      title: 'Session Expired',
      message: 'Your session has expired. Please log in again to continue.',
      type: 'warning',
      confirmText: 'Sign In',
    });
    throw new Error('Session expired');
  }

  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'Request failed');
  return data;
}