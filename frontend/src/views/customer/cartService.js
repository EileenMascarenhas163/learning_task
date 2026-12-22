import { state, updateState } from '../../state.js';

export const SHIPPING_CHARGE = 80;

export function getCartTotals() {
  const cart = state.cart || [];
  const totalCartItems = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (sum, item) => sum + Number(item.product.price || 0) * item.quantity,
    0
  );
  const orderTotal = totalCartItems > 0 ? cartSubtotal + SHIPPING_CHARGE : 0;
  return { totalCartItems, cartSubtotal, orderTotal };
}

export function saveCart(cart) {
  updateState({ cart: [...cart] });
}

export function getAvailableStock(productId) {
  const inventory = state.inventory || [];
  return inventory
    .filter((inv) => inv.product_id === productId)
    .reduce((total, inv) => total + Number(inv.quantity_available || 0), 0);
}

export function addToCart(productId) {
  const product = (state.catalog || []).find((p) => p.product_id === productId);
  if (!product) return false;

  const available = getAvailableStock(productId);
  const currentCart = [...(state.cart || [])];
  const existingIdx = currentCart.findIndex((item) => item.product.product_id === productId);
  const currentQty = existingIdx >= 0 ? currentCart[existingIdx].quantity : 0;
  if (currentQty >= available) return false;

  if (existingIdx >= 0) {
    currentCart[existingIdx] = { ...currentCart[existingIdx], quantity: currentQty + 1 };
  } else {
    currentCart.push({ product, quantity: 1 });
  }

  saveCart(currentCart);
  return true;
}

export function changeCartQuantity(productId, delta) {
  const currentCart = [...(state.cart || [])];
  const idx = currentCart.findIndex((item) => item.product.product_id === productId);
  if (idx < 0) return;

  const available = getAvailableStock(productId);
  const nextQty = Math.max(0, Math.min(available, currentCart[idx].quantity + delta));
  if (nextQty <= 0) {
    currentCart.splice(idx, 1);
  } else {
    currentCart[idx] = { ...currentCart[idx], quantity: nextQty };
  }
  saveCart(currentCart);
}

export function removeFromCart(index) {
  const currentCart = [...(state.cart || [])];
  currentCart.splice(index, 1);
  saveCart(currentCart);
}

export function clearCart() {
  saveCart([]);
}
