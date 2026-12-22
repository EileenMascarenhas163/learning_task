import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { refreshAccessToken, state, subscribeState, updateState } from '../state.js';
import { initSessionTimer } from '../auth.js';
import { ensureAdminPaginationState, loadViewDataForRole } from '../services/viewLoader.js';
import { Modal } from '../components/Modal.jsx';
import { ToastContainer } from '../components/Toast.jsx';

const AppContext = createContext(null);

export function getRouteForView(role, view) {
  if (role === 'support') return '/support/ticket';
  const base = role === 'admin' ? '/admin' : '/customer';
  return !view || view === 'dashboard' ? base : `${base}/${view}`;
}

export function getViewFromPath(pathname) {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  return parts.length <= 1 ? 'dashboard' : parts[1];
}

export function AppProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [appState, setAppState] = useState(() => ({ ...state }));
  const [modal, setModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authChecking, setAuthChecking] = useState(() => Boolean(state.user && !state.token));
  const searchDebounceRef = useRef(null);

  useEffect(() => subscribeState((next) => setAppState({ ...next })), []);

  const showModal = useCallback((config = {}) => setModal(config), []);
  const closeModal = useCallback(() => setModal(null), []);
  const dismissToast = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const showToast = useCallback((options, type = 'success') => {
    const message = (typeof options === 'object' && options !== null ? options.message : String(options || '')).trim();
    const toastType = (typeof options === 'object' && options?.type) || type;
    const duration = (typeof options === 'object' && options?.duration) || 3500;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setToasts((prev) => [...prev, { id, message, type: toastType }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), duration);
  }, []);

  const toggleMobileNav = useCallback((open) => {
    setMobileNavOpen((prev) => {
      const next = open !== undefined ? open : !prev;
      document.body.style.overflow = next && window.innerWidth <= 800 ? 'hidden' : '';
      return next;
    });
  }, []);

  const toggleAuth = useCallback((e) => {
    if (e) e.preventDefault();
    setAuthMode((prev) => (prev === 'signup' ? 'login' : 'signup'));
  }, []);

  const setView = useCallback(
    async (view) => {
      const targetPath = getRouteForView(state.user?.role, view);
      if (location.pathname !== targetPath) {
        navigate(targetPath);
      } else {
        await loadViewDataForRole(view);
      }
    },
    [location.pathname, navigate]
  );

  const updateAdminTable = useCallback(async (section, patch, debounce = false) => {
    ensureAdminPaginationState();
    const cfg = state.adminPagination[section];
    if (!cfg) return;
    Object.assign(cfg, patch);
    updateState({});

    if (debounce) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = setTimeout(() => loadViewDataForRole(state.activeView), 300);
    } else {
      await loadViewDataForRole(state.activeView);
    }
  }, []);

  const handleAdminPageChange = useCallback(
    (section, delta) => {
      ensureAdminPaginationState();
      const cfg = state.adminPagination[section];
      if (!cfg) return;
      const nextPage = Math.max(1, cfg.page + delta);
      if (nextPage !== cfg.page) updateAdminTable(section, { page: nextPage });
    },
    [updateAdminTable]
  );

  const handleAdminSearch = useCallback(
    (section, term) => updateAdminTable(section, { search: term.trim(), page: 1 }, true),
    [updateAdminTable]
  );

  const handleAdminFilter = useCallback(
    (section, filterKey, value) => updateAdminTable(section, { [filterKey]: value, page: 1 }),
    [updateAdminTable]
  );

  useEffect(() => {
    window.showModal = showModal;
    window.showToast = showToast;
  }, [showModal, showToast]);

  useEffect(() => {
    if (state.user && !state.token) {
      refreshAccessToken().then((newToken) => {
        if (newToken) initSessionTimer(newToken);
        else updateState({ user: null, token: '', activeView: 'dashboard' });
        setAuthChecking(false);
      });
    } else {
      if (state.token) initSessionTimer(state.token);
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!appState.token || !appState.user) return;
    const role = appState.user.role;
    const p = location.pathname;
    if ((role === 'admin' && p.startsWith('/admin')) || (role === 'support' && p.startsWith('/support')) || (role === 'customer' && p.startsWith('/customer'))) {
      loadViewDataForRole(getViewFromPath(p));
    }
  }, [location.pathname, appState.token, appState.user]);

  return (
    <AppContext.Provider
      value={{
        appState,
        setView,
        showModal,
        closeModal,
        showToast,
        mobileNavOpen,
        toggleMobileNav,
        supportChatOpen,
        setSupportChatOpen,
        authMode,
        toggleAuth,
        authChecking,
        handleAdminPageChange,
        handleAdminSearch,
        handleAdminFilter,
      }}
    >
      {children}
      <Modal modal={modal} onClose={closeModal} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
