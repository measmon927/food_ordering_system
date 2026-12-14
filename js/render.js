/* =====================================================================
   UI RENDERING & FORMATTING (js/render.js)
   Each render*() function reads from `state` (js/app.js) and `MENU_ITEMS`
   (js/menu-data.js) and updates a specific section of the DOM.
   ===================================================================== */

/** Formats a numeric price as "$X.XX". */
function formatMoney(value) {
  return "$" + value.toFixed(2);
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function getMenuItem(id) {
  return MENU_ITEMS.find((item) => item.id === id);
}

function getCartTotals() {
  let itemCount = 0;
  let subtotal = 0;

  for (const entry of state.cart) {
    const item = getMenuItem(entry.id);
    if (!item || !Number.isInteger(entry.qty) || entry.qty <= 0) continue;
    itemCount += entry.qty;
    subtotal += item.price * entry.qty;
  }

  const tax = +(subtotal * TAX_RATE).toFixed(2);
  const service = 0;
  const total = +(subtotal + tax + service).toFixed(2);

  return { itemCount, subtotal, tax, service, total };
}

function getOrderTotals(order) {
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.qty,
    0,
  );
  const tax = +(subtotal * TAX_RATE).toFixed(2);
  const service = 0;
  const total = +(subtotal + tax + service).toFixed(2);
  return { subtotal, tax, service, total };
}

function formatCurrentTimestamp() {
  const now = new Date();
  const datePart = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
}

function getPaymentLabel() {
  if (state.paymentMethod === "Cash") {
    return (ORDER_TYPES[state.fulfillment] || ORDER_TYPES["Dine-in"]).cashHint;
  }
  return state.paymentMethod;
}

function getNextOrderId() {
  const usedIds = new Set(state.orders.map((order) => order.id));
  let maxSuffix = 0;

  for (const order of state.orders) {
    const match = /^ORD-(\d+)$/.exec(order.id);
    if (match) {
      maxSuffix = Math.max(maxSuffix, Number(match[1]));
    }
  }

  let suffix = maxSuffix + 1;
  let id = `ORD-${String(suffix).padStart(3, "0")}`;
  while (usedIds.has(id)) {
    suffix += 1;
    id = `ORD-${String(suffix).padStart(3, "0")}`;
  }
  return id;
}

function getFallbackImage(category) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">
      <rect width="400" height="240" fill="#f7e8df"/>
      <circle cx="200" cy="108" r="38" fill="#ad3823" opacity="0.14"/>
      <text x="200" y="114" text-anchor="middle" font-family="Georgia, serif" font-size="18" font-weight="700" fill="#ad3823">${escapeHtml(category)}</text>
      <text x="200" y="158" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#62545b">Mlup Khmer</text>
    </svg>
  `.trim();
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

// ==================== THEME RENDERING ====================
const systemThemeQuery = window.matchMedia
  ? window.matchMedia("(prefers-color-scheme: dark)")
  : null;

/** Applies "dark" or "light" theme to <html>, updates the toggle icon/label, and meta bar color. */
function applyTheme(theme) {
  const activeTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", activeTheme);

  const icon = document.getElementById("theme-icon");
  const label = document.getElementById("theme-label");
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  if (icon) {
    icon.className =
      activeTheme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
  }
  if (label) {
    label.textContent = activeTheme === "dark" ? "ពន្លឺ · Light" : "ងងឹត · Dark";
  }
  if (metaTheme) {
    metaTheme.setAttribute(
      "content",
      activeTheme === "dark" ? "#0B1914" : "#183B2E",
    );
  }
}

function initTheme() {
  const saved = getSavedTheme();
  if (saved) {
    applyTheme(saved);
  } else {
    applyTheme(systemThemeQuery && systemThemeQuery.matches ? "dark" : "light");
  }

  if (systemThemeQuery) {
    const onSystemChange = (event) => {
      if (!getSavedTheme()) {
        applyTheme(event.matches ? "dark" : "light");
      }
    };
    if (systemThemeQuery.addEventListener) {
      systemThemeQuery.addEventListener("change", onSystemChange);
    } else if (systemThemeQuery.addListener) {
      systemThemeQuery.addListener(onSystemChange);
    }
  }
}

// ==================== VIEW RENDERING ====================
/** Filters MENU_ITEMS by active category and search query, then builds the #dish-grid cards. */
function renderMenu() {
  const query = state.search.trim().toLowerCase();
  const filtered = MENU_ITEMS.filter((item) => {
    const matchesCategory =
      state.category === "All items" || item.category === state.category;
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      (item.khmerName && item.khmerName.toLowerCase().includes(query)) ||
      (item.khmerCategory && item.khmerCategory.toLowerCase().includes(query)) ||
      item.category.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  document.getElementById("dish-count").textContent =
    `បង្ហាញ ${filtered.length} មុខម្ហូប`;

  const grid = document.getElementById("dish-grid");
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">មិនមានមុខម្ហូបត្រូវនឹងការស្វែងរកទេ។ សូមសាកល្បងពាក្យផ្សេងទៀត។</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="dish-card" data-detail-id="${item.id}" tabindex="0" aria-label="${escapeHtml(item.name)} details">
        <img class="dish-photo" src="${item.image}" alt="${escapeHtml(item.name)}" data-fallback-cat="${escapeHtml(item.category)}">
        <div class="dish-body">
          <p class="dish-category">${escapeHtml(item.khmerCategory)}</p>
          <h3 class="dish-title">${escapeHtml(item.name)}</h3>
          <p class="dish-khmer">${escapeHtml(item.khmerName || "")}</p>
          <p class="dish-desc">${escapeHtml(item.description)}</p>
          <div class="dish-footer">
            <span class="dish-price">${formatMoney(item.price)}</span>
            <button type="button" class="btn-add" data-add-id="${item.id}">+ បន្ថែម</button>
          </div>
        </div>
      </article>
    `,
    )
    .join("");
}

/** Updates the right-hand cart sidebar, mobile bottom bar, and item quantity controls. */
function renderCart() {
  const { itemCount, subtotal, tax, service, total } = getCartTotals();

  document.getElementById("mobile-bar-count").textContent =
    `${itemCount} មុខក្នុងកន្ត្រក`;
  document.getElementById("mobile-bar-total").textContent =
    `${formatMoney(total)} សរុប`;

  document.getElementById("sidebar-item-count").textContent =
    `${itemCount} មុខ`;
  document.getElementById("sidebar-subtotal").textContent =
    formatMoney(subtotal);
  document.getElementById("sidebar-tax").textContent = formatMoney(tax);
  document.getElementById("sidebar-service").textContent = formatMoney(service);
  document.getElementById("sidebar-total").textContent = formatMoney(total);

  const cartContainer = document.getElementById("cart-items");
  const continueBtn = document.getElementById("continue-checkout-btn");

  if (state.cart.length === 0) {
    cartContainer.innerHTML = `<p class="cart-empty">កន្ត្រករបស់អ្នកនៅទទេ។ សូមបន្ថែមមុខម្ហូបពីម៉ឺនុយ។</p>`;
    continueBtn.disabled = true;
    return;
  }

  continueBtn.disabled = false;
  cartContainer.innerHTML = state.cart
    .map((entry, idx) => {
      const item = getMenuItem(entry.id);
      if (!item) return "";
      return `
        <div class="cart-item">
          ${idx > 0 ? '<div class="divider"></div>' : ""}
          <div class="cart-item-row">
            <img class="cart-thumb" src="${item.image}" alt="${escapeHtml(item.name)}" data-fallback-cat="${escapeHtml(item.category)}">
            <div class="cart-item-info">
              <p class="cart-item-name">${escapeHtml(item.name)}</p>
              <p class="cart-item-unit">${formatMoney(item.price)} each</p>
            </div>
            <span class="cart-item-total">${formatMoney(item.price * entry.qty)}</span>
          </div>
          <div class="cart-item-actions">
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="-1" aria-label="Decrease quantity">−</button>
              <span class="qty-num">${entry.qty}</span>
              <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="1" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="remove-btn" data-remove-id="${item.id}">លុប</button>
          </div>
        </div>
      `;
    })
    .join("");
}

/** Renders all 8 dining tables, marking occupied ones disabled and highlighting the active table. */
function renderTables() {
  const occupiedSet = new Set(state.occupiedTables);
  const availableCount = DINING_TABLES.filter(
    (t) => !occupiedSet.has(t.id),
  ).length;

  document.getElementById("available-table-count").textContent =
    `${availableCount} ទំនេរ · ${availableCount} available`;

  if (state.selectedTable && occupiedSet.has(state.selectedTable)) {
    state.selectedTable = "";
  }
  document.getElementById("table-number").value = state.selectedTable;

  document.getElementById("table-grid").innerHTML = DINING_TABLES.map((t) => {
    const isOccupied = occupiedSet.has(t.id);
    const isSelected = !isOccupied && state.selectedTable === t.id;
    const classes = [
      "table-btn",
      isOccupied ? "is-occupied" : "",
      isSelected ? "is-selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const statusText = isOccupied ? "មានភ្ញៀវ · Occupied" : "ទំនេរ · Available";

    return `
      <button type="button" class="${classes}" data-table-id="${escapeHtml(t.id)}" ${isOccupied ? "disabled" : ""}>
        <strong>${escapeHtml(t.label)}</strong>
        <small>${escapeHtml(t.seats)}</small>
        <span class="table-status-tag">${statusText}</span>
      </button>
    `;
  }).join("");
}

/* =====================================================================
   FOOD DETAIL MODAL RENDERING
   Populates the popup card with per-dish ingredients, spice level, style,
   and category serving/prep metadata before removing .is-hidden.
   ===================================================================== */
function renderFoodDetail() {
  const modal = document.getElementById("food-detail-modal");
  const item = getMenuItem(state.detailDishId);

  if (!item) {
    modal.classList.add("is-hidden");
    return;
  }

  const info = CATEGORY_DETAILS[item.category] || CATEGORY_DETAILS.Mains;
  const dishInfo = (typeof DISH_DETAILS !== "undefined" && DISH_DETAILS[item.id]) || {};
  const photo = document.getElementById("detail-photo");
  photo.dataset.fallbackCat = item.category;
  delete photo.dataset.fallbackApplied;
  photo.src = item.image;
  photo.alt = item.name;

  document.getElementById("detail-category").textContent =
    `${item.khmerCategory} · ${item.category}`;
  document.getElementById("detail-title").textContent = item.name;
  document.getElementById("detail-khmer").textContent = item.khmerName || "";
  document.getElementById("detail-price").textContent = formatMoney(item.price);
  document.getElementById("detail-desc").textContent = item.description;
  document.getElementById("detail-ingredients").textContent =
    dishInfo.ingredients || "Fresh local herbs, seasonal produce, and Khmer spices";
  document.getElementById("detail-prep").textContent = info.prepTime;
  document.getElementById("detail-serving").textContent = info.serving;
  document.getElementById("detail-spice").textContent = dishInfo.spice || info.spice || "Mild";
  document.getElementById("detail-style").textContent = dishInfo.style || info.style;
  document.getElementById("detail-qty").textContent = String(state.detailQty);
  document.getElementById("detail-add-label").textContent =
    `+ បន្ថែមទៅកន្ត្រក · ${formatMoney(item.price * state.detailQty)}`;

  modal.classList.remove("is-hidden");
}

/** Syncs checkout totals, fulfillment fields (Dine-in table / Delivery address), payment choice, and items. */
function renderCheckout() {
  const { itemCount, subtotal, tax, service, total } = getCartTotals();
  const typeInfo = ORDER_TYPES[state.fulfillment] || ORDER_TYPES["Dine-in"];

  document.getElementById("checkout-error").classList.add("is-hidden");
  document.getElementById("checkout-summary-meta").textContent =
    `${itemCount} ${itemCount === 1 ? "item" : "items"} · ${state.fulfillment}`;
  document.getElementById("checkout-subtotal").textContent =
    formatMoney(subtotal);
  document.getElementById("checkout-tax").textContent = formatMoney(tax);
  document.getElementById("checkout-service").textContent =
    formatMoney(service);
  document.getElementById("checkout-total").textContent = formatMoney(total);
  document.getElementById("place-order-label").textContent =
    `បញ្ជាទិញឥឡូវ · ${formatMoney(total)}`;
  document.getElementById("place-order-btn").disabled = state.cart.length === 0;

  document.querySelectorAll(".fulfillment-card").forEach((card) => {
    const selected = card.dataset.fulfillment === state.fulfillment;
    card.classList.toggle("is-selected", selected);
    card.querySelector(".radio-dot").textContent = selected ? "●" : "○";
  });

  document
    .getElementById("dinein-table-group")
    .classList.toggle("is-hidden", state.fulfillment !== "Dine-in");
  document
    .getElementById("delivery-address-group")
    .classList.toggle("is-hidden", state.fulfillment !== "Delivery");
  document.getElementById("cash-payment-hint").textContent = typeInfo.cashHint;

  if (state.fulfillment === "Dine-in") {
    renderTables();
  }

  document.querySelectorAll(".payment-option").forEach((option) => {
    const selected = option.dataset.payment === state.paymentMethod;
    option.classList.toggle("is-selected", selected);
    option.querySelector(".radio-dot").textContent = selected ? "●" : "○";
  });

  const list = document.getElementById("checkout-items");
  if (state.cart.length === 0) {
    list.innerHTML = `
      <p class="cart-empty">កន្ត្រកទទេ។ សូមត្រឡប់ទៅម៉ឺនុយដើម្បីជ្រើសរើសមុខម្ហូប។</p>
      <button type="button" class="btn-outline" data-nav="menu">ត្រឡប់ទៅម៉ឺនុយ</button>
    `;
    return;
  }

  list.innerHTML = state.cart
    .map((entry) => {
      const item = getMenuItem(entry.id);
      if (!item) return "";
      return `
        <div class="checkout-item-row">
          <img class="checkout-thumb" src="${item.image}" alt="${escapeHtml(item.name)}" data-fallback-cat="${escapeHtml(item.category)}">
          <div class="checkout-item-info">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${entry.qty} × ${formatMoney(item.price)}</span>
          </div>
          <span class="checkout-item-price">${formatMoney(item.price * entry.qty)}</span>
        </div>
      `;
    })
    .join("");
}

/** Renders the saved order history list and displays the printable receipt for the selected order. */
function renderHistory() {
  const banner = document.getElementById("confirmation-banner");
  const emptyBox = document.getElementById("history-empty");
  const layout = document.getElementById("history-layout");

  if (state.orders.length === 0) {
    banner.classList.add("is-hidden");
    emptyBox.classList.remove("is-hidden");
    layout.classList.add("is-hidden");
    return;
  }

  emptyBox.classList.add("is-hidden");
  layout.classList.remove("is-hidden");

  const selectedOrder =
    state.orders.find((o) => o.id === state.selectedOrderId) || state.orders[0];
  state.selectedOrderId = selectedOrder.id;

  const latestOrder = state.orders[0];
  if (state.showConfirmation && latestOrder) {
    const typeInfo =
      ORDER_TYPES[latestOrder.fulfillment] || ORDER_TYPES["Dine-in"];
    banner.classList.remove("is-hidden");
    document.getElementById("confirmation-text").textContent =
      `ការបញ្ជាទិញជោគជ័យ! អរគុណ ${latestOrder.customer}!`;
    document.getElementById("confirmation-meta").textContent =
      `${latestOrder.id} · ${typeInfo.bannerNote}`;
  } else {
    banner.classList.add("is-hidden");
  }

  document.getElementById("orders-count-pill").textContent =
    `${state.orders.length} ការបញ្ជាទិញ`;

  const rowsContainer = document.getElementById("orders-rows");
  rowsContainer.innerHTML = state.orders
    .map((order) => {
      const { total } = getOrderTotals(order);
      const isSelected = order.id === selectedOrder.id;
      return `
        <button type="button" class="order-row ${isSelected ? "is-selected" : ""}" data-order-id="${escapeHtml(order.id)}">
          <strong>${escapeHtml(order.id)}</strong>
          <span>${escapeHtml(order.date)}</span>
          <span>${escapeHtml(order.fulfillment)}</span>
          <strong>${formatMoney(total)}</strong>
          <span><span class="status-pill is-completed">រក្សាទុក</span></span>
        </button>
      `;
    })
    .join("");

  const metaLines = [
    ["Order number", selectedOrder.id],
    ["Date & time", selectedOrder.date],
    ["Customer", selectedOrder.customer],
    ["Phone", selectedOrder.phone],
    ["Order type", selectedOrder.fulfillment],
  ];

  if (selectedOrder.fulfillment === "Dine-in" && selectedOrder.table) {
    metaLines.push(["Table", selectedOrder.table]);
  }
  if (selectedOrder.fulfillment === "Delivery" && selectedOrder.address) {
    metaLines.push(["Delivery address", selectedOrder.address]);
  }
  if (selectedOrder.notes) {
    metaLines.push(["Order notes", selectedOrder.notes]);
  }
  metaLines.push(["Payment method", selectedOrder.payment]);

  document.getElementById("receipt-meta").innerHTML = metaLines
    .filter(([, value]) => Boolean(value))
    .map(
      ([label, value]) =>
        `<div class="receipt-line"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`,
    )
    .join("");

  document.getElementById("receipt-items").innerHTML = selectedOrder.items
    .map(
      (item) => `
      <div class="receipt-line">
        <span>${item.qty} × ${escapeHtml(item.name)}</span>
        <strong>${formatMoney(item.price * item.qty)}</strong>
      </div>
    `,
    )
    .join("");

  const receiptTotals = getOrderTotals(selectedOrder);
  document.getElementById("receipt-totals").innerHTML = `
    <div class="total-row"><span>Subtotal</span><strong>${formatMoney(receiptTotals.subtotal)}</strong></div>
    <div class="total-row"><span>Tax (8%)</span><strong>${formatMoney(receiptTotals.tax)}</strong></div>
    <div class="total-row"><span>Service charge</span><strong>${formatMoney(receiptTotals.service)}</strong></div>
    <div class="divider"></div>
    <div class="total-row total-row-grand-lg">
      <strong>Total</strong>
      <strong class="text-accent">${formatMoney(receiptTotals.total)}</strong>
    </div>
  `;
}
