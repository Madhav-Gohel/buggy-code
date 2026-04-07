// ============================================================
//  cart.js  —  Cart & checkout logic
//  NOTE: Contains intentional bugs for bug-tracing demos
// ============================================================

const PRODUCT_CATALOG = [
  { id: 1, name: "Wireless Headphones", price: 79.99,  emoji: "🎧" },
  { id: 2, name: "Running Shoes",       price: 59.99,  emoji: "👟" },
  { id: 3, name: "Coffee Maker",        price: 49.99,  emoji: "☕" },
  { id: 4, name: "Yoga Mat",            price: 29.99,  emoji: "🧘" },
  { id: 5, name: "Mechanical Keyboard", price: 109.99, emoji: "⌨️" },
  { id: 6, name: "Backpack",            price: 44.99,  emoji: "🎒" },
];

// ---------------------------------------------------------------
// BUG #6 — JSON.parse without try/catch
// If localStorage contains corrupted data (e.g. a half-written
// value), JSON.parse throws a SyntaxError and the entire page
// script crashes from this point forward.
// ---------------------------------------------------------------
function loadCart() {
  const raw = localStorage.getItem("cart") || "[]";
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to parse cart from localStorage:", e);
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

// ---------------------------------------------------------------
// BUG #4 — Wrong discount math
// Should compute:  total * (1 - discountPercent / 100)
// Actually computes: total * discountPercent  →  wildly large/small
// ---------------------------------------------------------------
let appliedDiscount = 0;

function applyDiscount(total, discountCode) {
  const discounts = { "SAVE10": 10, "SAVE20": 20, "HALF": 50 };
  const pct = discounts[discountCode.toUpperCase()];
  if (!pct) {
    showCartToast("Invalid discount code");
    return total;
  }
  // FIXED: multiply by the correct multiplier (1 - pct/100)
  const discounted = total * (1 - pct / 100);
  showCartToast(`Discount applied! (${pct}% off)`);
  appliedDiscount = pct;
  return discounted;
}

// ---------------------------------------------------------------
// BUG #9 — Missing break in switch (fall-through)
// "standard" falls through into "express", so standard shipping
// always costs the same as express ($12.99 instead of $4.99).
// ---------------------------------------------------------------
function getShippingCost(method) {
  let cost;
  switch (method) {
    case "standard":
      cost = 4.99;
      break;
    case "express":
      cost = 12.99;
      break;
    case "overnight":
      cost = 24.99;
      break;
    default:
      cost = 0;
  }
  return cost;
}

// ---------------------------------------------------------------
// BUG #5 — NaN propagation from empty quantity input
// parseInt("") returns NaN; arithmetic with NaN produces NaN;
// the total then displays as "NaN" with no validation guard.
// ---------------------------------------------------------------
function calcSubtotal(cart) {
  return cart.reduce((sum, item) => {
    const product = PRODUCT_CATALOG.find(p => p.id === item.id);
    if (!product) return sum;
    // FIXED: validate that item.qty is a valid number
    const qty = isNaN(item.qty) ? 0 : item.qty;
    return sum + product.price * qty;
  }, 0);
}

// ---------------------------------------------------------------
// Render cart items
// ---------------------------------------------------------------
function renderCart() {
  const cart = loadCart();
  const container = document.getElementById("cart-items");
  if (!container) return;

  if (cart.length === 0) {
    container.innerHTML = `
      <div class="empty-cart">
        <div class="empty-icon">🛒</div>
        <p>Your cart is empty.</p>
        <a href="index.html" style="color:#6c47ff;font-weight:600;margin-top:1rem;display:inline-block;">
          Continue Shopping
        </a>
      </div>`;
    updateSummary(cart);
    return;
  }

  container.innerHTML = cart.map(item => {
    const product = PRODUCT_CATALOG.find(p => p.id === item.id);
    if (!product) return "";
    const lineTotal = (product.price * item.qty).toFixed(2);
    return `
      <div class="cart-item">
        <div class="cart-item-emoji">${product.emoji}</div>
        <div class="cart-item-details">
          <div class="cart-item-name">${product.name}</div>
          <div class="cart-item-price">$${product.price.toFixed(2)} each</div>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
          <input class="qty-input" type="number" value="${item.qty}" min="1"
                 data-id="${item.id}" style="width:50px;" />
          <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
        </div>
        <div class="cart-item-total">$${lineTotal}</div>
        <button class="remove-btn" data-id="${item.id}">Remove</button>
      </div>`;
  }).join("");

  updateSummary(cart);

  // ---------------------------------------------------------------
  // BUG #10 — Duplicate event listeners
  // Every time renderCart() is called (e.g. after qty change),
  // a NEW listener is added to #apply-discount without removing
  // the old one. After N renders, clicking fires N handlers.
  // ---------------------------------------------------------------
  const applyBtn = document.getElementById("apply-discount");
  if (applyBtn) {
    // FIXED: remove old listener before adding new one
    applyBtn.removeEventListener("click", handleApplyDiscount);
    applyBtn.addEventListener("click", handleApplyDiscount);
  }

  // Qty +/− buttons
  container.querySelectorAll(".qty-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = parseInt(btn.dataset.id);
      const action = btn.dataset.action;
      const cart3 = loadCart();
      const item = cart3.find(i => i.id === id);
      if (!item) return;

      if (action === "inc") {
        item.qty += 1;
      } else {
        // -------------------------------------------------------
        // BUG #8 — Negative quantity (no lower-bound guard)
        // Should be: item.qty = Math.max(1, item.qty - 1)
        // Instead allows qty to go to 0, -1, -2 ...
        // -------------------------------------------------------
        // FIXED: ensure qty never goes below 1
        item.qty = Math.max(1, item.qty - 1);
      }

      saveCart(cart3);
      renderCart();
    });
  });

  // Qty manual input
  container.querySelectorAll(".qty-input").forEach(input => {
    input.addEventListener("change", () => {
      const id = parseInt(input.dataset.id);
      // FIXED: validate that newQty is a valid number
      const newQty = parseInt(input.value);
      if (isNaN(newQty) || newQty < 1) {
        showCartToast("Please enter a valid quantity (1 or more)");
        renderCart();
        return;
      }
      const cart4 = loadCart();
      const item = cart4.find(i => i.id === id);
      if (!item) return;
      item.qty = newQty;
      saveCart(cart4);
      renderCart();
    });
  });

  // Remove buttons
  container.querySelectorAll(".remove-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      // -------------------------------------------------------
      // BUG #7 — Wrong type: btn.dataset.id is a STRING,
      // but PRODUCT_CATALOG ids are NUMBERs. The strict ===
      // comparison in filter never matches, so the item stays.
      // -------------------------------------------------------
      // FIXED: convert idFromDom to number for comparison
      const idFromDom = parseInt(btn.dataset.id);
      const cart5 = loadCart();
      const updated = cart5.filter(i => i.id !== idFromDom);
      saveCart(updated);
      renderCart();
    });
  });

  // Shipping selector
  const shippingSelect = document.getElementById("shipping-method");
  if (shippingSelect) {
    shippingSelect.addEventListener("change", () => updateSummary(loadCart()));
  }
}

function handleApplyDiscount() {
  const code = document.getElementById("discount-code").value;
  const cart2 = loadCart();
  let subtotal = calcSubtotal(cart2);
  const newTotal = applyDiscount(subtotal, code);
  document.getElementById("summary-total").textContent = "$" + newTotal.toFixed(2);
}

function updateSummary(cart) {
  const subtotal = calcSubtotal(cart);
  const shippingSelect = document.getElementById("shipping-method");
  const method = shippingSelect ? shippingSelect.value : "standard";
  const shipping = getShippingCost(method);

  const total = subtotal + shipping;

  const el = id => document.getElementById(id);
  if (el("summary-items"))    el("summary-items").textContent    = cart.reduce((s, i) => s + i.qty, 0);
  if (el("summary-subtotal")) el("summary-subtotal").textContent = "$" + (isNaN(subtotal) ? "NaN" : subtotal.toFixed(2));
  if (el("summary-shipping")) el("summary-shipping").textContent = "$" + shipping.toFixed(2);
  if (el("summary-total"))    el("summary-total").textContent    = "$" + (isNaN(total) ? "NaN" : total.toFixed(2));
}

function updateCartBadge() {
  const badge = document.getElementById("cart-count");
  if (!badge) return;
  const cart = loadCart();
  badge.textContent = cart.reduce((s, i) => s + i.qty, 0);
}

function showCartToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2500);
}

// ---------------------------------------------------------------
//  Checkout page logic
// ---------------------------------------------------------------
function renderOrderSummary() {
  const cart = loadCart();
  const list = document.getElementById("order-items-list");
  if (!list) return;

  list.innerHTML = cart.map(item => {
    const p = PRODUCT_CATALOG.find(x => x.id === item.id);
    if (!p) return "";
    return `<div class="order-item-row">
      <span><span class="item-emoji">${p.emoji}</span>${p.name} × ${item.qty}</span>
      <span>$${(p.price * item.qty).toFixed(2)}</span>
    </div>`;
  }).join("");

  const subtotal = calcSubtotal(cart);
  const shipping = getShippingCost("standard");
  const total = subtotal + shipping;

  const el = id => document.getElementById(id);
  if (el("order-subtotal")) el("order-subtotal").textContent = "$" + subtotal.toFixed(2);
  if (el("order-shipping")) el("order-shipping").textContent = "$" + shipping.toFixed(2);
  if (el("order-total"))    el("order-total").textContent    = "$" + total.toFixed(2);
}

function handlePlaceOrder() {
  const form = document.getElementById("checkout-form");
  const fields = ["full-name", "email", "address", "card-number"];

  // Basic presence check (intentionally skips format validation)
  for (const id of fields) {
    const input = document.getElementById(id);
    if (!input || !input.value.trim()) {
      showCartToast("Please fill in all fields.");
      input && input.focus();
      return;
    }
  }

  const btn = document.getElementById("place-order-btn");
  if (btn) { btn.disabled = true; btn.textContent = "Processing..."; }

  // Fake API call — will fail with network error (no server)
  fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cart: loadCart(),
      name: document.getElementById("full-name").value,
      email: document.getElementById("email").value,
    })
  })
  .then(res => res.json())
  .then(data => {
    localStorage.removeItem("cart");
    window.location.href = "index.html";
  })
  .catch(err => {
    // Surface the error so extension can catch it
    console.error("Order failed:", err);
    showCartToast("Order failed. Please try again.");
    if (btn) { btn.disabled = false; btn.textContent = "Place Order"; }
    throw err;
  });
}

// ---------------------------------------------------------------
//  Init
// ---------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();

  if (document.getElementById("cart-items")) {
    renderCart();
  }

  if (document.getElementById("order-items-list")) {
    renderOrderSummary();
    const btn = document.getElementById("place-order-btn");
    if (btn) btn.addEventListener("click", handlePlaceOrder);
  }
});