import { updateState, API_ROOT, state, getUserCartKey, refreshAccessToken } from './state.js';

let sessionTimer = null;

async function attemptSilentRefreshOrExpire() {
  const newToken = await refreshAccessToken();
  if (newToken) {
    initSessionTimer(newToken);
    return;
  }
  handleSessionExpiry();
}

export function initSessionTimer(token) {
  if (sessionTimer) clearTimeout(sessionTimer);
  if (!token) return;

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (!payload.exp) return;

    const expiresInMs = payload.exp * 1000 - Date.now();
    if (expiresInMs <= 0) {
      attemptSilentRefreshOrExpire();
      return;
    }

    sessionTimer = setTimeout(() => {
      attemptSilentRefreshOrExpire();
    }, expiresInMs);
  } catch (err) {
    console.error('Invalid token payload', err);
  }
}

export function handleSessionExpiry() {
  handleLogout();
  window.showModal({
    title: 'Session Expired',
    message: 'Your session has expired for security reasons. Please log in again.',
    type: 'warning',
    confirmText: 'Log In',
  });
}

export async function handleLogin(e, expectedPortal = null) {
  e.preventDefault();
  const formData = new FormData(e.target);
  const { username, password } = Object.fromEntries(formData);

  try {
    const response = await fetch(`${API_ROOT}/api/v1/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username, password }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Invalid credentials');
    }

    const data = await response.json();
    const payload = JSON.parse(atob(data.access_token.split('.')[1]));

    const loggedUser = {
      username: payload.sub,
      role: payload.role,
      name: payload.name,
      customer_id: payload.customer_id,
    };

    if (expectedPortal === 'admin' && loggedUser.role !== 'admin') {
      fetch(`${API_ROOT}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
      throw new Error('Access denied: Admin credentials are required for the Admin Portal.');
    }
    if (expectedPortal === 'support' && loggedUser.role !== 'support') {
      fetch(`${API_ROOT}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
      throw new Error('Access denied: Support credentials are required for the Support Portal.');
    }
    if (expectedPortal === 'customer' && loggedUser.role !== 'customer') {
      fetch(`${API_ROOT}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
      throw new Error('Please sign in through your role-specific portal (/admin/login or /support/login).');
    }

    // Load THIS specific user's saved cart from localStorage
    const userCartKey = getUserCartKey(loggedUser);
    const userSavedCart = JSON.parse(localStorage.getItem(userCartKey)) || [];

    updateState({
      token: data.access_token,
      user: loggedUser,
      activeView: 'dashboard',
      customerProfile: null,
      cart: userSavedCart,
      orders: [],
    });

    initSessionTimer(data.access_token);

    if (window.renderApp) window.renderApp();
  } catch (err) {
    window.showModal({
      title: 'Login Failed',
      message: err.message || 'Please check your email and password.',
      type: 'error',
    });
  }
}

export async function handleSignup(e) {
  e.preventDefault();
  const formData = new FormData(e.target);
  const data = Object.fromEntries(formData);

  const name = data.name.trim();
  const email = data.email.trim();
  const phoneNumber = data.phone_number.trim();
  const address = data.address.trim();
  const city = (data.city || '').trim();

  if (name.length < 2) {
    window.showModal({ title: 'Invalid Signup', message: 'Name must be at least 2 characters.', type: 'error' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    window.showModal({ title: 'Invalid Signup', message: 'Please enter a valid email address.', type: 'error' });
    return;
  }
  if (!/^\d{10}$/.test(phoneNumber)) {
    window.showModal({ title: 'Invalid Signup', message: 'Phone number must contain exactly 10 digits.', type: 'error' });
    return;
  }
  if (address.length < 5) {
    window.showModal({ title: 'Invalid Signup', message: 'Address must be at least 5 characters.', type: 'error' });
    return;
  }
  if (data.password.length < 8) {
    window.showModal({ title: 'Invalid Signup', message: 'Password must be at least 8 characters.', type: 'error' });
    return;
  }

  data.name = name;
  data.email = email;
  data.phone_number = phoneNumber;
  data.address = address;
  data.city = city;

  try {
    const res = await fetch(`${API_ROOT}/v1/customers/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Signup failed');
    }

    window.showModal({
      title: 'Account Created',
      message: 'Your account has been created successfully! You can now log in.',
      type: 'success',
      confirmText: 'Proceed to Login',
      onConfirm: () => {
        if (window.toggleAuth) window.toggleAuth();
      },
    });
  } catch (err) {
    window.showModal({
      title: 'Signup Error',
      message: err.message,
      type: 'error',
    });
  }
}

export function handleLogout() {
  if (sessionTimer) clearTimeout(sessionTimer);

  // Clear the HTTP-only refresh cookie on the backend
  fetch(`${API_ROOT}/api/v1/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {});

  // Preserve the current user's cart in localStorage before clearing active memory state
  if (state.user && state.cart) {
    const userCartKey = getUserCartKey(state.user);
    localStorage.setItem(userCartKey, JSON.stringify(state.cart));
  }

  // Clear in-memory session and user identity only (preserves user data in localStorage)
  updateState({
    user: null,
    token: '',
    activeView: 'dashboard',
    customerProfile: null,
    cart: [],
    orders: [],
  });

  if (window.renderApp) window.renderApp();
}