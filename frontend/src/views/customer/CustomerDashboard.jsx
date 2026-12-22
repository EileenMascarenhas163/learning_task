import React from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Icon } from '../../components/Icon.jsx';
import { addToCart } from './cartService.js';

export function CustomerDashboard() {
  const { appState, setView, showModal } = useApp();
  const catalog = appState.catalog || [];
  const featured = catalog.slice(0, 4);
  const orders = appState.orders || [];

  const categoryIconName = (category) =>
    category === 'Electronics'
      ? 'monitor'
      : category === 'Appliances'
      ? 'coffee'
      : category === 'Footwear'
      ? 'shoe'
      : 'box';

  return (
    <>
      <div className="storefront-hero p-5 sm:p-8 md:p-10 lg:p-12 mb-6 sm:mb-8">
        <div className="z-10 max-w-xl">
          <span className="hero-tag">Official RetailCo Store</span>
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-extrabold text-white leading-tight mb-3">
            Discover Quality Products
            <br className="hidden sm:inline" /> Delivered Directly to You
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed mb-5">
            Browse high-performance electronics, appliances, and accessories with same-day fulfilment from our global centres.
          </p>
          <div className="hero-cta-group flex flex-col sm:flex-row gap-3">
            <button type="button" className="hero-primary-btn justify-center" onClick={() => setView('order-new')}>
              <Icon name="cart" /> Start Shopping
            </button>
            <button type="button" className="hero-secondary-btn justify-center" onClick={() => setView('orders')}>
              <Icon name="box" /> Track My Orders
            </button>
          </div>
        </div>
        <div className="hero-product-icons hidden lg:flex">
          <Icon name="monitor" /> <Icon name="coffee" /> <Icon name="shoe" />
        </div>
      </div>

      <div className="perks-strip grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <div className="perk-card">
          <div className="perk-icon"><Icon name="truck" /></div>
          <div>
            <strong>Express Delivery</strong>
            <small>Fast fulfilment from warehouse</small>
          </div>
        </div>
        <div className="perk-card">
          <div className="perk-icon"><Icon name="shield" /></div>
          <div>
            <strong>Quality Guaranteed</strong>
            <small>100% verified authentic goods</small>
          </div>
        </div>
        <div className="perk-card">
          <div className="perk-icon"><Icon name="pin" /></div>
          <div>
            <strong>Live Tracking</strong>
            <small>Real-time order checkpoints</small>
          </div>
        </div>
        <div className="perk-card">
          <div className="perk-icon"><Icon name="card" /></div>
          <div>
            <strong>Secure Checkout</strong>
            <small>Encrypted safe transactions</small>
          </div>
        </div>
      </div>

      {orders.length > 0 && (
        <div className="order-alert-strip flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-5 mb-6 sm:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="perk-icon flex-shrink-0"><Icon name="box" /></div>
            <div className="min-w-0">
              <strong className="text-sm sm:text-base truncate block">Latest Order #{orders[0].order_id}</strong>
              <div className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Status: <span className={`status-chip ${orders[0].status}`}>{orders[0].status}</span> • Total: ₹
                {Number(orders[0].total_amount || 0).toFixed(2)}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="hero-secondary-btn text-xs sm:text-sm py-2 px-4 whitespace-nowrap self-stretch sm:self-auto justify-center"
            onClick={() => setView('track')}
          >
            View Tracking Details →
          </button>
        </div>
      )}

      <div className="mb-6 sm:mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">Shop by Department</h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Curated collections from certified suppliers.</p>
          </div>
          <button
            type="button"
            className="text-button text-xs sm:text-sm text-indigo-600 font-bold self-start sm:self-auto cursor-pointer"
            onClick={() => setView('order-new')}
          >
            Browse All Products →
          </button>
        </div>

        <div className="category-grid grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: 'monitor', title: 'Electronics', sub: 'Keyboards & Accessories' },
            { icon: 'coffee', title: 'Home & Kitchen', sub: 'Coffee & Everyday Needs' },
            { icon: 'shoe', title: 'Footwear', sub: 'Sneakers & Running' },
            { icon: 'bag', title: 'Travel & Bags', sub: 'Everyday Gear' },
          ].map((cat) => (
            <div key={cat.title} className="category-card" onClick={() => setView('order')}>
              <div className="cat-icon"><Icon name={cat.icon} /></div>
              <h4>{cat.title}</h4>
              <span>{cat.sub}</span>
            </div>
          ))}
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3>Featured Deals</h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Popular products ready for dispatch.</p>
          </div>
          <button
            type="button"
            className="primary-button text-xs sm:text-sm py-2 px-4 whitespace-nowrap self-start sm:self-auto"
            onClick={() => setView('order-new')}
          >
            View Full Storefront
          </button>
        </div>

        <div className="product-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {featured.length > 0 ? (
            featured.map((p) => (
              <div key={p.product_id} className="product-card flex flex-col">
                <div className="product-img-placeholder">
                  <Icon name={categoryIconName(p.category)} />
                </div>
                <div className="product-card-body flex flex-col flex-1 p-4">
                  <span className="product-cat">{p.category || 'General'}</span>
                  <div className="product-title font-bold text-sm text-slate-900 mt-2 mb-3 line-clamp-2">{p.name}</div>
                  <div className="product-footer flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-auto pt-3 border-t border-slate-100">
                    <span className="product-price text-base font-extrabold text-slate-900">
                      ₹{Number(p.price).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      className="btn-add-cart w-full sm:w-auto justify-center text-xs py-2 px-3"
                      onClick={() => {
                        addToCart(p.product_id);
                        showModal({
                          title: 'Added to Cart',
                          message: `${p.name} has been added to your cart!`,
                          type: 'success',
                        });
                      }}
                    >
                      + Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div style={{ gridColumn: '1 / -1', padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Visit the{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setView('order-new');
                }}
                style={{ color: 'var(--primary)', fontWeight: 700 }}
              >
                Place Order
              </a>{' '}
              tab to view the complete catalog.
            </div>
          )}
        </div>
      </section>
    </>
  );
}
