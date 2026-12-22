import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getRouteForView, getViewFromPath, useApp } from '../context/AppContext.jsx';
import { Icon } from './Icon.jsx';

export function Sidebar() {
  const { appState, mobileNavOpen, toggleMobileNav, setSupportChatOpen } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const role = appState.user?.role || 'customer';
  const activeView = getViewFromPath(location.pathname);

  const menu =
    role === 'admin'
      ? [
          { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
          { id: 'inventory', label: 'Inventory', icon: 'box' },
          { id: 'products', label: 'Products', icon: 'tag' },
          { id: 'orders', label: 'Orders', icon: 'cart' },
          { id: 'shipments', label: 'Shipments', icon: 'truck' },
          { id: 'centers', label: 'Centres', icon: 'building' },
        ]
      : role === 'support'
      ? [{ id: 'ticket', label: 'Support Tickets', icon: 'shield' }]
      : [
          { id: 'dashboard', label: 'Overview', icon: 'home' },
       //   { id: 'order-new', label: 'Place Order', icon: 'plus' },
          { id: 'orders', label: 'My Orders', icon: 'cart' },
        ];

  const userInitial = (appState.user?.name || appState.user?.username || 'U')[0].toUpperCase();
  const userName =
    appState.user?.name ||
    (role === 'admin' ? 'Operations Admin' : role === 'support' ? 'Support Team' : 'Valued Customer');
  const roleLabel = role === 'admin' ? 'Operations Admin' : role === 'support' ? 'Customer Support' : 'Store Customer';
  const portalLabel = role === 'admin' ? 'Fulfilment Operations' : role === 'support' ? 'Support Desk' : ' ';

  return (
    <aside id="app-sidebar" className={`sidebar ${mobileNavOpen ? 'is-open' : ''}`} aria-label="Main Navigation">
      <div className="sidebar-brand-area">
        <div className="flex items-center gap-3 min-w-0">
          <span className="brand-mark">R</span>
          <div className="min-w-0">
            <strong className="sidebar-brand-title block truncate">RetailCo</strong>
            <div className="sidebar-portal-label truncate">{portalLabel}</div>
          </div>
        </div>

        <button
          type="button"
          className="mobile-close-btn md:hidden"
          onClick={() => toggleMobileNav(false)}
          aria-label="Close navigation"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <nav className="sidebar-nav-container">
        {menu.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeView === item.id ? 'active' : ''}`}
            onClick={() => {
              navigate(getRouteForView(role, item.id));
              toggleMobileNav(false);
            }}
          >
            <span className="nav-icon">
              <Icon name={item.icon} />
            </span>
            <span className="truncate">{item.label}</span>
          </button>
        ))}
        {role === 'customer' && (
          <button
            type="button"
            className="nav-item"
            onClick={() => {
              setSupportChatOpen((prev) => !prev);
              toggleMobileNav(false);
            }}
          >
            <span className="nav-icon">
              <Icon name="shield" />
            </span>
            <span className="truncate">Support AI</span>
          </button>
        )}
      </nav>

      <div className="sidebar-user-footer">
        <div className="sidebar-user-avatar">{userInitial}</div>
        <div className="min-w-0 flex-1">
          <div className="sidebar-user-name truncate">{userName}</div>
          <div className="sidebar-user-role truncate">{roleLabel}</div>
        </div>
        <div className="sidebar-user-status-dot flex-shrink-0" title="Active session" />
      </div>
    </aside>
  );
}
