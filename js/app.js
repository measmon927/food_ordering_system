/* =====================================================================
   APPLICATION STATE & CONTROLLER (js/app.js)
   Manages the central `state` object, page/view switching, user actions
   (cart, checkout, table selection, food detail modal), and event listeners.
   ===================================================================== */
const savedOrders = loadOrders();

const state = {
  view: "home",
  category: "All items",
  search: "",
  fulfillment: "Dine-in",
  paymentMethod: "Cash",
  selectedTable: "",
  occupiedTables: loadOccupiedTables(),
  detailDishId: null,
  detailQty: 1,
  cart: [],
  orders: savedOrders,
  selectedOrderId: savedOrders[0]?.id || null,
  showConfirmation: false,
};

// ==================== HEADER & NAVIGATION ====================
function updateHeaderScroll() {
  const header = document.getElementById("site-header");
  if (header) {
    header.classList.toggle("is-scrolled", window.scrollY > 10);
  }
}

function closeMobileNav() {
  const nav = document.getElementById("nav-links");
  const toggle = document.getElementById("mobile-nav-toggle");
  if (nav) nav.classList.remove("is-open");
  if (toggle) toggle.setAttribute("aria-expanded", "false");
}

/**
 * Switches between single-page views (home, menu, checkout, history, about)
 * by toggling the `.is-hidden` class and refreshing the active view's UI.
 */
function switchView(viewName) {
  if (!VIEW_NAMES.has(viewName)) return;

  state.view = viewName;
  closeMobileNav();

  for (const name of VIEW_NAMES) {
    const section = document.getElementById(`view-${name}`);
    if (section) {
      section.classList.toggle("is-hidden", name !== viewName);
    }
  }

  document.querySelectorAll(".nav-link[data-nav]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === viewName);
  });

  if (viewName === "menu") renderMenu();
  if (viewName === "checkout") renderCheckout();
  if (viewName === "history") renderHistory();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==================== STATE MUTATIONS ====================
function addToCart(id, qty = 1) {
  if (!getMenuItem(id) || !Number.isInteger(qty) || qty <= 0) return;

  const existing = state.cart.find((entry) => entry.id === id);
  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({ id, qty });
  }
  renderCart();
}

function updateQty(id, delta) {
  if (!getMenuItem(id) || (delta !== 1 && delta !== -1)) return;

  const existing = state.cart.find((entry) => entry.id === id);
  if (!existing) return;

  existing.qty += delta;
  if (existing.qty <= 0) {
    state.cart = state.cart.filter((entry) => entry.id !== id);
  }
  renderCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter((entry) => entry.id !== id);
  renderCart();
}

function setFulfillment(type) {
  if (!ORDER_TYPES[type]) return;

  state.fulfillment = type;
  if (state.view === "checkout") renderCheckout();
}

function setPaymentMethod(method) {
  if (!PAYMENT_METHODS.has(method)) return;

  state.paymentMethod = method;
  renderCheckout();
}

function setCategory(category) {
  state.category = category;
  document.querySelectorAll(".category-pill").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.category === category);
  });
  const select = document.getElementById("category-select");
  if (select) select.value = category;
  renderMenu();
}

function flashAddButton(btn) {
  clearTimeout(btn._addTimer);
  btn.textContent = "បានបន្ថែម ✓";
  btn._addTimer = setTimeout(() => {
    btn.textContent = "+ បន្ថែម";
  }, 700);
}

function selectTable(tableId) {
  if (state.occupiedTables.includes(tableId)) return;
  state.selectedTable = state.selectedTable === tableId ? "" : tableId;
  renderTables();
}

function resetTables() {
  state.occupiedTables = [...DEFAULT_OCCUPIED_TABLES];
  state.selectedTable = "";
  saveOccupiedTables(state.occupiedTables);
  renderTables();
}

function openFoodDetail(id) {
  if (!getMenuItem(id)) return;
  state.detailDishId = id;
  state.detailQty = 1;
  renderFoodDetail();
}

function closeFoodDetail() {
  state.detailDishId = null;
  document.getElementById("food-detail-modal").classList.add("is-hidden");
}

function updateDetailQty(delta) {
  state.detailQty = Math.max(1, state.detailQty + delta);
  renderFoodDetail();
}

// ==================== EVENT LISTENERS ====================
window.addEventListener("scroll", updateHeaderScroll, { passive: true });

document.getElementById("theme-toggle-btn").addEventListener("click", () => {
  const current =
    document.documentElement.getAttribute("data-theme") === "dark"
      ? "dark"
      : "light";
  const next = current === "dark" ? "light" : "dark";
  saveTheme(next);
  applyTheme(next);
});

document.getElementById("mobile-nav-toggle").addEventListener("click", () => {
  const nav = document.getElementById("nav-links");
  const toggle = document.getElementById("mobile-nav-toggle");
  const isOpen = nav.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(isOpen));
});

// Fallback SVG if an image fails to load
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (
      img.tagName === "IMG" &&
      img.dataset.fallbackCat &&
      !img.dataset.fallbackApplied
    ) {
      img.dataset.fallbackApplied = "true";
      img.src = getFallbackImage(img.dataset.fallbackCat);
    }
  },
  true,
);

document.addEventListener("click", (e) => {
  if (!e.target.closest("#site-header")) {
    closeMobileNav();
  }

  const navBtn = e.target.closest("[data-nav]");
  if (navBtn) {
    e.preventDefault();
    if (navBtn.dataset.nav !== "history") {
      state.showConfirmation = false;
    }
    switchView(navBtn.dataset.nav);
    return;
  }

  const addBtn = e.target.closest("[data-add-id]");
  if (addBtn) {
    addToCart(addBtn.dataset.addId);
    flashAddButton(addBtn);
    return;
  }

  const detailCard = e.target.closest("[data-detail-id]");
  if (detailCard) {
    openFoodDetail(detailCard.dataset.detailId);
    return;
  }

  const tableBtn = e.target.closest("[data-table-id]");
  if (tableBtn) {
    selectTable(tableBtn.dataset.tableId);
    return;
  }

  const qtyBtn = e.target.closest("[data-qty-id]");
  if (qtyBtn) {
    updateQty(qtyBtn.dataset.qtyId, Number(qtyBtn.dataset.delta));
    return;
  }

  const removeBtn = e.target.closest("[data-remove-id]");
  if (removeBtn) {
    removeFromCart(removeBtn.dataset.removeId);
    return;
  }

  const fulfillmentBtn = e.target.closest("[data-fulfillment]");
  if (fulfillmentBtn) {
    setFulfillment(fulfillmentBtn.dataset.fulfillment);
    return;
  }

  const paymentBtn = e.target.closest("[data-payment]");
  if (paymentBtn) {
    setPaymentMethod(paymentBtn.dataset.payment);
    return;
  }

  const orderRow = e.target.closest("[data-order-id]");
  if (orderRow) {
    state.selectedOrderId = orderRow.dataset.orderId;
    renderHistory();
    if (window.innerWidth <= 1120) {
      document
        .getElementById("receipt-card")
        .scrollIntoView({ behavior: "smooth" });
    }
  }
});

document.getElementById("category-pills").addEventListener("click", (e) => {
  const pill = e.target.closest(".category-pill");
  if (!pill) return;
  setCategory(pill.dataset.category);
});

document.getElementById("category-select").addEventListener("change", (e) => {
  setCategory(e.target.value);
});

document.getElementById("menu-search").addEventListener("input", (e) => {
  state.search = e.target.value;
  renderMenu();
});

document
  .getElementById("continue-checkout-btn")
  .addEventListener("click", () => {
    switchView("checkout");
  });

document
  .getElementById("mobile-view-cart-btn")
  .addEventListener("click", () => {
    document
      .getElementById("cart-sidebar")
      .scrollIntoView({ behavior: "smooth" });
  });

document.getElementById("checkout-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const errorBox = document.getElementById("checkout-error");
  errorBox.classList.add("is-hidden");

  if (state.cart.length === 0) {
    errorBox.textContent =
      "Please add at least one item before placing an order.";
    errorBox.classList.remove("is-hidden");
    return;
  }

  const name = document.getElementById("customer-name").value.trim();
  const phone = document.getElementById("customer-phone").value.trim();
  const notes = document.getElementById("order-notes").value.trim();
  const table = document.getElementById("table-number").value.trim();
  const address = document.getElementById("delivery-address").value.trim();

  if (!name) {
    errorBox.textContent = "Please enter your full name.";
    errorBox.classList.remove("is-hidden");
    document.getElementById("customer-name").focus();
    return;
  }

  if (!phone) {
    errorBox.textContent = "Please enter your phone number.";
    errorBox.classList.remove("is-hidden");
    document.getElementById("customer-phone").focus();
    return;
  }

  if (state.fulfillment === "Delivery" && !address) {
    errorBox.textContent =
      "Please enter a delivery address for delivery orders.";
    errorBox.classList.remove("is-hidden");
    document.getElementById("delivery-address").focus();
    return;
  }

  const newOrderId = getNextOrderId();
  const orderItems = [];
  for (const entry of state.cart) {
    const item = getMenuItem(entry.id);
    if (!item || !Number.isInteger(entry.qty) || entry.qty <= 0) {
      errorBox.textContent =
        "Your cart contains an invalid item. Please rebuild your order.";
      errorBox.classList.remove("is-hidden");
      return;
    }
    orderItems.push({ name: item.name, qty: entry.qty, price: item.price });
  }

  const newOrder = {
    id: newOrderId,
    date: formatCurrentTimestamp(),
    customer: name,
    phone,
    notes,
    table: state.fulfillment === "Dine-in" ? table : "",
    address: state.fulfillment === "Delivery" ? address : "",
    fulfillment: state.fulfillment,
    payment: getPaymentLabel(),
    items: orderItems,
  };
  const nextOrders = [newOrder, ...state.orders];

  if (!saveOrders(nextOrders)) {
    errorBox.textContent = "Could not save this order. Please try again.";
    errorBox.classList.remove("is-hidden");
    return;
  }

  if (state.fulfillment === "Dine-in" && table) {
    if (!state.occupiedTables.includes(table)) {
      state.occupiedTables = [...state.occupiedTables, table];
      saveOccupiedTables(state.occupiedTables);
    }
    state.selectedTable = "";
  }

  state.orders = nextOrders;
  state.cart = [];
  state.selectedOrderId = newOrderId;
  state.showConfirmation = true;

  e.target.reset();
  renderCart();
  switchView("history");
});

document.getElementById("reset-tables-btn").addEventListener("click", resetTables);

document.getElementById("detail-close-btn").addEventListener("click", closeFoodDetail);

document.getElementById("food-detail-modal").addEventListener("click", (e) => {
  if (e.target.id === "food-detail-modal") {
    closeFoodDetail();
  }
});

document.getElementById("detail-qty-minus").addEventListener("click", () => {
  updateDetailQty(-1);
});

document.getElementById("detail-qty-plus").addEventListener("click", () => {
  updateDetailQty(1);
});

document.getElementById("detail-add-btn").addEventListener("click", () => {
  if (!state.detailDishId) return;
  addToCart(state.detailDishId, state.detailQty);
  closeFoodDetail();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.detailDishId) {
    closeFoodDetail();
  } else if (
    (e.key === "Enter" || e.key === " ") &&
    e.target.matches("[data-detail-id]")
  ) {
    e.preventDefault();
    openFoodDetail(e.target.dataset.detailId);
  }
});

document.getElementById("print-receipt-btn").addEventListener("click", () => {
  window.print();
});

/* =====================================================================
   STARTUP INITIALIZATION
   Runs once on page load: applies saved/system theme, updates header style,
   and renders the initial menu grid, cart sidebar, and order history.
   ===================================================================== */
initTheme();
updateHeaderScroll();
renderMenu();
renderCart();
renderHistory();
