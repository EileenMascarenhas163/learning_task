import React from 'react';
import { useLocation } from 'react-router-dom';
import { getViewFromPath, useApp } from '../context/AppContext.jsx';
import { handleLogout } from '../auth.js';
import { Icon } from './Icon.jsx';

export function TopBar() {
  const { appState, setView, toggleMobileNav } = useApp();
  const location = useLocation();
  const activeView = getViewFromPath(location.pathname);

  const titles = {
    dashboard: appState.user?.role === 'admin' ? ' Dashboard' : ' ',
    profile: ' Profile',
    Orders: '',
    cart: 'Cart & Checkout',
    orders: appState.user?.role === 'admin' ? 'Order Fulfillment Management' : 'My Order History',
    track: ' Tracking',
    inventory: 'Inventory Management',
    products: 'Product Catalog',
    shipments: 'Shipments & Logistics',
    centers: 'Fulfilment Centres',
    ticket: 'Support Tickets',
  };

  const title = titles[activeView] || activeView.toUpperCase();
  const initial = appState.user?.name
    ? appState.user.name[0].toUpperCase()
    : appState.user?.username
    ? appState.user.username[0].toUpperCase()
    : 'U';
  const roleName =
    appState.user?.role === 'admin'
      ? 'Fulfilment Operations'
      : appState.user?.role === 'support'
      ? 'Support Desk'
      : ' ';

  const isCustomer = appState.user?.role === 'customer';
  const cartCount = isCustomer
    ? (appState.cart || []).reduce((total, item) => total + item.quantity, 0)
    : 0;
  const showCart = isCustomer && cartCount > 0;

  return (
    <header className="topbar flex items-center justify-between gap-3 w-full">
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
        <button
          type="button"
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-xs cursor-pointer flex-shrink-0 transition-colors"
          onClick={() => toggleMobileNav(true)}
          aria-label="Open navigation menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div className="min-w-0">
          <h1 className="text-base sm:text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight truncate leading-tight">
            {title}
          </h1>
          <div className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5 truncate">{roleName}</div>
        </div>
      </div>

      <div className="top-actions flex items-center gap-2 sm:gap-3 flex-shrink-0">
        {showCart && (
          <button
            type="button"
            className={`cart-icon-btn ${cartCount > 0 ? 'cart-icon-btn--active' : ''}`}
            onClick={() => setView('cart')}
            title={`View cart (${cartCount} item${cartCount !== 1 ? 's' : ''})`}
            aria-label={`Shopping cart with ${cartCount} item${cartCount !== 1 ? 's' : ''}`}
            id="topbar-cart-btn"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            <span className="cart-badge" aria-live="polite">
              {cartCount}
            </span>
          </button>
        )}
        <button
          type="button"
          className="logout-btn flex items-center gap-1.5 py-2 px-3 sm:px-3.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors shadow-xs cursor-pointer"
          onClick={handleLogout}
          title="Logout of current session"
        >
          <Icon name="logout" />
          <span className="hidden sm:inline">Logout</span>
        </button>
        <div className="avatar flex-shrink-0" title={appState.user?.name || appState.user?.username || 'User'}>
          {initial}
        </div>
      </div>
    </header>
  );
}
