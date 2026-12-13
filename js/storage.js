// ==================== STORAGE & VALIDATION ====================
function isValidOrder(order) {
  return (
    order &&
    typeof order === "object" &&
    typeof order.id === "string" &&
    typeof order.date === "string" &&
    typeof order.customer === "string" &&
    typeof order.phone === "string" &&
    typeof order.notes === "string" &&
    typeof order.table === "string" &&
    typeof order.address === "string" &&
    typeof order.fulfillment === "string" &&
    Boolean(ORDER_TYPES[order.fulfillment]) &&
    typeof order.payment === "string" &&
    Array.isArray(order.items) &&
    order.items.length > 0 &&
    order.items.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.name === "string" &&
        Number.isInteger(item.qty) &&
        item.qty > 0 &&
        Number.isFinite(item.price) &&
        item.price >= 0,
    )
  );
}

function loadOrders() {
  try {
    const saved =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      console.error("Saved orders data is not an array.");
      return [];
    }

    const validOrders = parsed.filter(isValidOrder);
    if (validOrders.length !== parsed.length) {
      console.error("Some saved orders were invalid and were ignored.");
    }
    return validOrders;
  } catch (error) {
    console.error("Unable to load saved orders.", error);
    return [];
  }
}

function saveOrders(orders) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    return true;
  } catch (error) {
    console.error("Unable to save orders.", error);
    return false;
  }
}

function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage quota or private mode errors
  }
}
