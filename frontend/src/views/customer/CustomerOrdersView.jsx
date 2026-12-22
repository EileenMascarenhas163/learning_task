import React from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { updateState } from '../../state.js';

export function CustomerOrdersView() {
  const { appState, setView } = useApp();

  const orders = [...(appState.orders || [])].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );
  const products = appState.catalog || [];

  const getOrderProducts = (order) => {
    const quantities = (order.product_ids || []).reduce((result, productId) => {
      result[productId] = (result[productId] || 0) + 1;
      return result;
    }, {});

    return Object.entries(quantities).map(([productId, quantity]) => {
      const product = products.find((item) => item.product_id === productId);
      const unitPrice = Number(product?.price || 0);
      return {
        productId,
        name: product?.name || 'Product details unavailable',
        quantity,
        unitPrice,
        lineTotal: unitPrice * quantity,
      };
    });
  };

  const trackSpecificOrder = (orderId) => {
    updateState({ selectedTrackingOrderId: orderId });
    setView('track');
  };

  return (
    <section className="panel">
      <div className="panel-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3>My Order History</h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">Track and review your past orders.</p>
        </div>
         <button
          type="button"
          className="primary-button text-xs sm:text-sm py-2 px-4 whitespace-nowrap self-start sm:self-auto cursor-pointer"
          onClick={() => setView('order-new')}
        >
          + Place New Order
        </button> 
      </div>

      {orders.length > 0 ? (
        <div className="overflow-x-auto w-full -mx-4 sm:mx-0 px-4 sm:px-0">
          <table className="data-table min-w-[660px] w-full">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Products</th>
                <th>Date</th>
                <th>Total Amount</th>
                <th>Status</th>
                {/* <th>Actions</th> */}
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const orderProducts = getOrderProducts(order);
                const orderDate = order.created_at ? new Date(order.created_at).toLocaleDateString() : 'N/A';
                const totalAmount = Number(order.total_amount || 0).toFixed(2);

                return (
                  <tr key={order.order_id}>
                    <td>
                      <code className="font-bold text-xs">{order.order_id}</code>
                    </td>
                    <td>
                      {orderProducts.length > 0 ? (
                        orderProducts.map((item) => (
                          <div key={item.productId} className="mb-1.5 last:mb-0">
                            <strong className="block text-slate-800 text-xs sm:text-sm">{item.name}</strong>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              <span>{item.productId}</span> &bull; {item.quantity} &times; ₹{item.unitPrice.toFixed(2)} ={' '}
                              <strong className="text-slate-700">₹{item.lineTotal.toFixed(2)}</strong>
                            </div>
                          </div>
                        ))
                      ) : (
                        <span className="text-slate-400 text-xs">No product details</span>
                      )}
                    </td>
                    <td className="text-xs sm:text-sm text-slate-600 whitespace-nowrap">{orderDate}</td>
                    <td className="font-bold text-slate-900 font-mono text-xs sm:text-sm whitespace-nowrap">₹{totalAmount}</td>
                    <td>
                      <span className={`status-chip ${order.status}`}>{order.status}</span>
                    </td>
                    <td>
                      {/* <button
                        type="button"
                        className="primary-button text-xs py-1.5 px-3 whitespace-nowrap"
                        onClick={() => trackSpecificOrder(order.order_id)}
                        aria-label={`Track shipment for order ${order.order_id}`}
                      >
                        Track Order &rarr;
                      </button> */}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state p-10 text-center">
          <p className="text-slate-500 text-sm mb-4">You haven't placed any orders yet.</p>
          <button
            type="button"
            className="primary-button text-xs sm:text-sm py-2 px-5 inline-block mx-auto cursor-pointer"
            onClick={() => setView('order-new')}
          >
            Start Shopping
          </button>
        </div>
      )}
    </section>
  );
}
