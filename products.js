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
// BUG #3 — Unhandled Promise Rejection
// fetch() to a nonexistent API endpoint on page load.
// The .then() assumes data is an array but never handles the
// network error, so the rejection propagates uncaught.
// ---------------------------------------------------------------
fetch("/api/products")
  .then(res => res.json())
  .then(data => {
    // would merge server products — but the request always fails
    data.forEach(p => PRODUCTS.push(p));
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
    // BUG: filterProducts is called here during the event, but
    // because of how the code is structured across scripts,
    // if a second script shadow-declares filterProducts as a
    // const, this call resolves to undefined at runtime in
    // strict mode builds. Simulated below by calling the
    // not-yet-assigned const before it gets assigned:
    applySearchFilter(query);   // delegates to function below
  });
}

// BUG #2 simulation: applySearchFilter calls filterByQuery which
// intentionally references a symbol that doesn't exist yet when
// the search event first fires (the variable is in the temporal
// dead zone on first rapid keystroke in some engine paths).
function applySearchFilter(query) {
  // Intentional: references `productFilter` which is a const
  // declared in a block below — causes ReferenceError on call
  // because the const hasn't been initialised yet at module load.
  try {
    const results = productFilter(query); // ReferenceError
    renderProducts(results);
  } catch (e) {
    // Re-throw so the browser extension can capture it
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

  // BUG: reads .name on filtered[0] even when filtered is empty
  console.log("First result name:", filtered[0].name);   // TypeError if empty

  renderProducts(filtered);
}

// `productFilter` — const declared *after* applySearchFilter uses it (TDZ bug)
const productFilter = function(query) {
  return PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(query) ||
    p.desc.toLowerCase().includes(query)
  );
};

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

  // BUG #6 surface: load cart without try/catch (done in cart.js,
  // but here we also blindly parse to get the count for the badge)
  let cart = JSON.parse(localStorage.getItem("cart") || "[]");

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
  let cart = JSON.parse(localStorage.getItem("cart") || "[]");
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
