/* =====================================================================
   STORAGE & VALIDATION (js/storage.js)
   Handles saving and loading data in browser localStorage:
   - Order history (validating each saved order object before rendering)
   - User theme preference (light / dark)
   - Occupied dine-in tables state
   ===================================================================== */

/**
 * Checks that a parsed object from localStorage has all required order
 * fields and valid item quantities/prices so corrupted entries are skipped.
 */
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

/** Loads saved order history from localStorage (migrates legacy key if present). */
function loadOrders() {
  try {
    const saved =
      localStorage.getItem(STORAGE_KEY);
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

/** Persists the current orders array to localStorage. */
function saveOrders(orders) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    return true;
  } catch (error) {
    console.error("Unable to save orders.", error);
    return false;
  }
}

/** Reads the user's saved theme ("dark" or "light"), or null to follow OS setting. */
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

/** Loads the list of occupied table IDs (falls back to default occupied tables). */
function loadOccupiedTables() {
  try {
    const saved = localStorage.getItem(OCCUPIED_TABLES_KEY);
    if (!saved) return [...DEFAULT_OCCUPIED_TABLES];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === "string")
      : [...DEFAULT_OCCUPIED_TABLES];
  } catch {
    return [...DEFAULT_OCCUPIED_TABLES];
  }
}

function saveOccupiedTables(tables) {
  try {
    localStorage.setItem(OCCUPIED_TABLES_KEY, JSON.stringify(tables));
  } catch {
    // Ignore storage quota or private mode errors
  }
}
