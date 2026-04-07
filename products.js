// ============================================================
//  products.js  —  Product data & listing logic
//  NOTE: Contains intentional bugs for bug-tracing demos
// ============================================================

const PRODUCTS = [
  { id: 1, name: "Wireless Headphones", category: "electronics", price: 79.99,  emoji: "🎧", desc: "Premium sound, 30-hour battery." },
  { id: 2, name: "Running Shoes",       category: "apparel",     price: 59.99,  emoji: "👟", desc: "Lightweight, breathable mesh upper." },
  { id: 3, name: "Coffee Maker",        category: "home",        price: 49.99,  emoji: "☕", desc: "12-cup programmable drip coffee maker." },
  { id: 4, name: "Yoga Mat",            category: "sports",      price: 29.99,  emoji: "🧘", desc: "Non-slip surface, 6mm thick." },
  { id: 5, name: "Mechanical Keyboard", category: "electronics", price: 109.99, emoji: "⌨️", desc: "RGB backlit, tactile switches." },
  { id: 6, name: "Backpack",            category: "apparel",     price: 44.99,  emoji: "🎒", desc: "Water-resistant, 30L capacity." },
];

let currentCategory = "all";

// ---------------------------------------------------------------
// BUG #2 simulation: productFilter const declared BEFORE use
// to avoid temporal dead zone issues
// ---------------------------------------------------------------
const productFilter = function(query) {
  return PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(query) ||
    p.desc.toLowerCase().includes(query)
  );
};

// ---------------------------------------------------------------
// BUG #3 — Unhandled Promise Rejection
// fetch() to a nonexistent API endpoint on page load.
// The .then() assumes data is an array but never handles the
// network error, so the rejection propagates uncaught.
// ---------------------------------------------------------------
fetch("/api/products")
  .then(res => res.json())
  .then(data => {
    // would merge server products — but the request always fails
    if (Array.isArray(data)) {
      data.forEach(p => PRODUCTS.push(p));
    }
  })
  .catch(err => {
    // FIXED: handle the error gracefully
    console.error("Failed to fetch products from API:", err);
  });

// ---------------------------------------------------------------
// BUG #2 — ReferenceError (called before declaration)
// The search input wires up immediately at parse time, but
// `filterProducts` is a regular function expression defined
// further down, so it's undefined here (no hoisting for
// const/let arrow functions in this pattern).
// ---------------------------------------------------------------
function initSearch() {
  const searchInput = document.getElementById("search");
  if (!searchInput) return;

  searchInput.addEventListener("input", function () {
    const query = searchInput.value.toLowerCase();
    // FIXED: productFilter is now declared before this function
    applySearchFilter(query);
  });
}

function applySearchFilter(query) {
  try {
    const results = productFilter(query);
    renderProducts(results);
  } catch (e) {
    // Re-throw so the browser extension can capture it
    console.error("Search filter error:", e);
    throw e;
  }
}

// ---------------------------------------------------------------
// BUG #1 — TypeError: Cannot read properties of undefined
// When a category filter produces zero matching products,
// the code tries to read `.name` on the undefined zeroth element.
// ---------------------------------------------------------------
function filterByCategory(category) {
  currentCategory = category;

  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.category === category);
  });

  let filtered = category === "all"
    ? [...PRODUCTS]
    : PRODUCTS.filter(p => p.category === category);

  // FIXED: check if filtered array has items before accessing [0]
  if (filtered.length > 0) {
    console.log("First result name:", filtered[0].name);
  } else {
    console.log("No products found in category:", category);
  }

  renderProducts(filtered);
}

// ---------------------------------------------------------------
//  Rendering
// ---------------------------------------------------------------
function renderProducts(products) {
  const grid = document.getElementById("product-grid");
  if (!grid) return;

  if (products.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;color:#aaa;">
      <div style="font-size:3rem;margin-bottom:1rem;">🔍</div>
      <p>No products found.</p>
    </div>`;
    return;
  }

  grid.innerHTML = products.map(p => `
    <div class="product-card">
      <div class="product-image">${p.emoji}</div>
      <div class="product-info">
        <div class="product-category">${p.category}</div>
        <div class="product-name">${p.name}</div>
        <div class="product-desc">${p.desc}</div>
        <div class="product-footer">
          <span class="product-price">$${p.price.toFixed(2)}</span>
          <button class="add-to-cart" data-id="${p.id}">Add to Cart</button>
        </div>
      </div>
    </div>
  `).join("");

  // Wire up "Add to Cart" buttons
  grid.querySelectorAll(".add-to-cart").forEach(btn => {
    btn.addEventListener("click", () => addToCart(parseInt(btn.dataset.id)));
  });
}

function addToCart(productId) {
  const product = PRODUCTS.find(p => p.id === productId);
  if (!product) return;

  // FIXED: load cart with try/catch to handle corrupted data
  let cart;
  try {
    cart = JSON.parse(localStorage.getItem("cart") || "[]");
  } catch (e) {
    console.error("Failed to parse cart from localStorage:", e);
    cart = [];
  }

  const existing = cart.find(i => i.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: productId, qty: 1 });
  }

  localStorage.setItem("cart", JSON.stringify(cart));
  updateCartBadge();
  showToast(`${product.emoji} ${product.name} added to cart!`);
}

function updateCartBadge() {
  const badge = document.getElementById("cart-count");
  if (!badge) return;
  let cart;
  try {
    cart = JSON.parse(localStorage.getItem("cart") || "[]");
  } catch (e) {
    console.error("Failed to parse cart from localStorage:", e);
    cart = [];
  }
  const total = cart.reduce((sum, i) => sum + i.qty, 0);
  badge.textContent = total;
}

function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2500);
}

// ---------------------------------------------------------------
//  Init
// ---------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  renderProducts(PRODUCTS);
  updateCartBadge();
  initSearch();

  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => filterByCategory(btn.dataset.category));
  });
});