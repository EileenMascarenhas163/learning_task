import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Icon } from '../../components/Icon.jsx';
import { addToCart, getAvailableStock, getCartTotals, SHIPPING_CHARGE } from './cartService.js';

function getLocalizedStockInfo(productId, inventory, customerCity) {
  const city = (customerCity || '').trim().toLowerCase();
  const prodInvs = (inventory || []).filter((item) => item.product_id === productId);
  const totalStock = prodInvs.reduce((tot, i) => tot + Number(i.quantity_available || 0), 0);

  if (totalStock <= 0) {
    return { status: 'oos', text: 'Out of Stock', badgeClass: 'product-stock-badge--oos', hint: 'Currently unavailable across all hubs' };
  }

  const localStock = prodInvs
    .filter((i) => (i.centre?.city || '').trim().toLowerCase() === city)
    .reduce((tot, i) => tot + Number(i.quantity_available || 0), 0);

  if (city && localStock > 0) {
    return {
      status: 'local',
      text: `${totalStock} in stock`,
      badgeClass: 'product-stock-badge--in',
      hint: `Fast delivery from local hub (${localStock} available)`,
    };
  }
  if (city) {
    return {
      status: 'fallback',
      text: `${totalStock} available`,
      badgeClass: 'product-stock-badge--in',
      hint: `Ships from regional partner hub (${totalStock} available)`,
    };
  }

  return {
    status: 'in',
    text: `${totalStock} in stock`,
    badgeClass: 'product-stock-badge--in',
    hint: 'Ready for tracked delivery',
  };
}

export function CustomerPlaceOrderView() {
  const { appState, setView } = useApp();
  const [recentlyAddedId, setRecentlyAddedId] = useState(null);

  const products = appState.catalog || [];
  const inventory = appState.inventory || [];
  const customerCity = appState.customerProfile?.city || '';
  const cart = appState.cart || [];
  const { totalCartItems, cartSubtotal } = getCartTotals();

  const handleAdd = (productId) => {
    if (addToCart(productId)) {
      setRecentlyAddedId(productId);
      setTimeout(() => setRecentlyAddedId(null), 400);
    }
  };

  return (
    <div className="catalog-page-wrapper">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <span className="catalog-count-badge">{products.length} Products Available</span>
          {totalCartItems > 0 && (
            <button type="button" className="catalog-cart-cta" onClick={() => setView('cart')}>
              <span>View Cart</span>
              <span className="catalog-cart-cta-badge">{totalCartItems}</span>
            </button>
          )}
        </div>
      </div>

      {appState.catalogError && <p className="catalog-error">{appState.catalogError}</p>}

      <div className="product-grid">
        {products.map((p) => {
          const available = getAvailableStock(p.product_id);
          const cartItem = cart.find((item) => item.product.product_id === p.product_id);
          const inCart = cartItem ? cartItem.quantity : 0;
          const stockInfo = getLocalizedStockInfo(p.product_id, inventory, customerCity);
          const isOOS = available <= 0;

          return (
            <div key={p.product_id} className="product-card">
              <div className="product-img-placeholder">
                <Icon name="tag" />
                {inCart > 0 && (
                  <span className="product-in-cart-badge" title={`${inCart} in your cart`}>
                    {inCart}
                  </span>
                )}
              </div>
              <div className="product-card-body">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="product-cat">{p.category || 'General'}</span>
                  <span className={`product-stock-badge ${stockInfo.badgeClass}`}>{stockInfo.text}</span>
                </div>
                <h4 className="product-title" title={p.name}>
                  {p.name}
                </h4>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>{stockInfo.hint}</div>
                <div className="product-footer">
                  <div>
                    <div className="product-price-label">Price</div>
                    <div className="product-price">₹{Number(p.price || 0).toFixed(2)}</div>
                  </div>
                  <button
                    type="button"
                    data-product-btn={p.product_id}
                    className={`btn-add-cart text-xs py-2 px-3.5 ${recentlyAddedId === p.product_id ? 'btn-add-cart--added' : ''}`}
                    disabled={isOOS}
                    onClick={() => handleAdd(p.product_id)}
                  >
                    {inCart > 0 ? `In Cart (${inCart})` : '+ Add'}
                  </button>
                </div>
                <div className="product-stock-row">
                  <span
                    className="product-stock-dot"
                    style={{
                      background: isOOS ? 'var(--danger)' : stockInfo.status === 'fallback' ? '#f59e0b' : 'var(--success)',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {totalCartItems > 0 && (
        <aside className="catalog-floating-banner" role="region" aria-label="Shopping Cart Summary">
          <div className="catalog-floating-banner-inner">
            <div className="catalog-floating-left">
              <div className="catalog-floating-icon-wrap" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="catalog-floating-title">
                  {totalCartItems} item{totalCartItems !== 1 ? 's' : ''} in your cart
                </div>
                <div className="catalog-floating-sub">
                  <strong>₹{cartSubtotal.toFixed(2)}</strong> + ₹{SHIPPING_CHARGE} delivery
                </div>
              </div>
            </div>
            <button
              type="button"
              className="catalog-floating-btn"
              onClick={() => setView('cart')}
              aria-label="Go to cart and checkout"
            >
              <span>View Cart &amp; Checkout</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
