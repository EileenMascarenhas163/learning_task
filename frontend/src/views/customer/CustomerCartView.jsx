import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { apiRequest, state, updateState } from '../../state.js';
import { Icon } from '../../components/Icon.jsx';
import { changeCartQuantity, clearCart, removeFromCart, SHIPPING_CHARGE } from './cartService.js';

export function CustomerCartView() {
  const { appState, setView, showModal } = useApp();
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const cart = appState.cart || [];
  const cartSubtotal = cart.reduce((sum, item) => sum + Number(item.product.price || 0) * item.quantity, 0);
  const orderTotal = cartSubtotal + SHIPPING_CHARGE;
  const totalCartItems = cart.reduce((t, i) => t + i.quantity, 0);

  const categoryIconName = (category) =>
    category === 'Electronics'
      ? 'monitor'
      : category === 'Appliances'
      ? 'coffee'
      : category === 'Footwear'
      ? 'shoe'
      : 'box';

  const runCheckout = async (method) => {
    if (cart.length === 0 || checkoutLoading) return;
    setCheckoutLoading(true);
    let lastOrderId = null;

    try {
      for (const [index, item] of cart.entries()) {
        const uniqueSuffix =
          typeof globalThis.crypto?.randomUUID === 'function'
            ? globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 8)
            : `${Date.now()}${Math.floor(Math.random() * 1000000)}`;
        const orderId = `ORD${Date.now().toString(36)}${index}${item.product.product_id}${uniqueSuffix}`;
        lastOrderId = orderId;

        const orderData = {
          order_data: {
            order_id: orderId,
            customer_id: state.user.customer_id,
            status: 'placed',
            total_amount: Number(
              (Number(item.product.price || 0) * item.quantity + (index === 0 ? SHIPPING_CHARGE : 0)).toFixed(2)
            ),
          },
          payment_method: method,
          product_ids: Array(item.quantity).fill(item.product.product_id),
        };

        const createdOrder = await apiRequest('/v1/orders/', {
          method: 'POST',
          body: JSON.stringify(orderData),
        });

        await new Promise((resolve) => setTimeout(resolve, 1000));
        await apiRequest(`/v1/orders/${createdOrder.order_id}/status?status=confirmed`, {
          method: 'PUT',
        });
      }

      updateState({ cart: [] });
      setCheckoutLoading(false);

      const orderRef = lastOrderId ? lastOrderId.slice(-8).toUpperCase() : '——';
      showModal({
        title: 'Order Placed Successfully!',
        message: `Your order #${orderRef} is being processed and will be confirmed shortly. Redirecting to My Orders...`,
        type: 'success',
        confirmText: 'View Orders',
        onConfirm: () => setView('orders'),
      });

      setTimeout(() => setView('orders'), 3000);
    } catch (err) {
      setCheckoutLoading(false);
      showModal({
        title: 'Checkout Failed',
        message: 'Failed to complete order: ' + err.message,
        type: 'error',
      });
    }
  };

  const confirmPlaceOrder = () => {
    if (cart.length === 0 || checkoutLoading) return;
    showModal({
      title: 'Confirm Your Order',
      message: `You are about to place an order for ${totalCartItems} item${totalCartItems !== 1 ? 's' : ''} totalling ₹${orderTotal.toFixed(2)} (${paymentMethod}, Shipping: ₹${SHIPPING_CHARGE.toFixed(2)}). Do you want to proceed?`,
      type: 'warning',
      confirmText: 'Place Order Now',
      onConfirm: () => {
        showModal({
          title: 'Payment Confirmation',
          message:
            paymentMethod === 'Cash on Delivery'
              ? 'Cash on Delivery selected. Confirm this payment method to place the order.'
              : `Simulate payment for ${paymentMethod}? The payment will be marked completed immediately.`,
          type: 'info',
          confirmText: paymentMethod === 'Cash on Delivery' ? 'Confirm Payment Method' : 'Process Payment',
          onConfirm: () => {
            setCheckoutLoading(true);
            setTimeout(() => runCheckout(paymentMethod), 800);
          },
        });
      },
    });
  };

  return (
    <div className="checkout-page-wrapper">
      <button type="button" onClick={() => setView('order-new')} className="checkout-back-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        Continue Shopping
      </button>

      <div className="checkout-grid">
        <section className="checkout-panel">
          <div className="cart-panel-head">
            <h3 className="cart-panel-title">
              <Icon name="cart" />
              Cart
              {totalCartItems > 0 && <span className="cart-count-pill">{totalCartItems}</span>}
            </h3>
            {cart.length > 0 && (
              <button type="button" onClick={clearCart} className="cart-clear-btn">
                Clear All
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="cart-empty-box">
              <div className="cart-empty-icon-wrap">
                <Icon name="cart" />
              </div>
              <h4>Your cart is empty</h4>
              <p>Add items from the catalog to get started.</p>
              <button
                type="button"
                className="primary-button"
                onClick={() => setView('order')}
                style={{ padding: '10px 24px' }}
              >
                Browse Products
              </button>
            </div>
          ) : (
            <div className="cart-items-container">
              {cart.map((item, index) => {
                const unitPrice = Number(item.product.price || 0);
                const lineTotal = unitPrice * item.quantity;
                return (
                  <div key={item.product.product_id} className="cart-item-row">
                    <div className="cart-item-thumb">
                      <Icon name={categoryIconName(item.product.category || '')} />
                    </div>
                    <div className="cart-item-info">
                      <div className="cart-item-title">{item.product.name}</div>
                      <div className="cart-item-unit-price">₹{unitPrice.toFixed(2)} each</div>
                    </div>
                    <div className="cart-item-actions">
                      <div className="cart-stepper">
                        <button
                          type="button"
                          className="cart-step-btn"
                          onClick={() => changeCartQuantity(item.product.product_id, -1)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="cart-step-count">{item.quantity}</span>
                        <button
                          type="button"
                          className="cart-step-btn"
                          onClick={() => changeCartQuantity(item.product.product_id, 1)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <div className="cart-price-col">
                        <div className="cart-item-total">₹{lineTotal.toFixed(2)}</div>
                        <button type="button" onClick={() => removeFromCart(index)} className="cart-remove-link">
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {cart.length > 0 && (
          <section className="checkout-panel">
            <h3 className="summary-heading">Order Summary</h3>
            <div className="summary-lines">
              {cart.map((item) => (
                <div key={item.product.product_id} className="summary-line">
                  <span className="summary-line-name">
                    {item.product.name} × {item.quantity}
                  </span>
                  <span className="summary-line-val">₹{(Number(item.product.price) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="summary-divider" />

            <div className="summary-calc-row">
              <span>Subtotal</span>
              <span className="summary-line-val">₹{cartSubtotal.toFixed(2)}</span>
            </div>
            <div className="summary-calc-row">
              <span>Shipping</span>
              <span className="summary-line-val">₹{SHIPPING_CHARGE.toFixed(2)}</span>
            </div>

            <div className="summary-total-calc">
              <span className="summary-total-label">Total</span>
              <span className="summary-total-amount">₹{orderTotal.toFixed(2)}</span>
            </div>

            <div className="summary-address-card">
              <div className="summary-address-header">
                <Icon name="pin" />
                <span>Ship to</span>
              </div>
              <div className="summary-address-val">{appState.customerProfile?.address || '123 Main street, Mumbai'}</div>
            </div>

            <div className="summary-payment-box">
              <label className="payment-select-label" htmlFor="paymentMethodSelect">
                Payment Method
              </label>
              <select
                id="paymentMethodSelect"
                className="payment-dropdown"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                disabled={checkoutLoading}
              >
                {['Cash on Delivery', 'Credit Card', 'Bank Transfer', 'UPI'].map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <button type="button" className="place-order-submit-btn" disabled={checkoutLoading} onClick={confirmPlaceOrder}>
              {checkoutLoading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                  <svg className="spin-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Processing…
                </span>
              ) : (
                'Place Order Now'
              )}
            </button>

            <div className="checkout-trust-line">
              <Icon name="shield" />
              <span>Secure checkout &nbsp;·&nbsp; Free returns within 7 days</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
