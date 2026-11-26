const serviceFee = 10;

const defaultCategories = [
  { id: "signature-chicken", name: "Signature Chicken", sortOrder: 1, active: true },
  { id: "flavour-series", name: "Flavour Series", sortOrder: 2, active: true },
  { id: "combo-meals", name: "Combo Meals", sortOrder: 3, active: true },
  { id: "rice-meals", name: "Rice Meals", sortOrder: 4, active: true },
  { id: "sides", name: "Sides", sortOrder: 5, active: true },
  { id: "drinks", name: "Drinks", sortOrder: 6, active: true },
  { id: "specials", name: "Specials", sortOrder: 7, active: true },
];

const defaultMenuItems = [
  {
    id: "gold-crunch-burger",
    name: "Pepper Chicken",
    description: "Fresh kpakposhito pepper sauce tossed with crispy chicken.",
    categoryId: "signature-chicken",
    category: "Signature Chicken",
    price: 50,
    imageUrl: null,
    available: true,
  },
  {
    id: "h9-zinger-stack",
    name: "Honey Pepper Chicken",
    description: "Sweet heat glaze, crispy coating, and H9 house spice.",
    categoryId: "signature-chicken",
    category: "Signature Chicken",
    price: 55,
    imageUrl: null,
    available: true,
  },
  {
    id: "golden-wings",
    name: "Garlic Butter Chicken",
    description: "Golden chicken tossed in warm garlic butter and herbs.",
    categoryId: "signature-chicken",
    category: "Signature Chicken",
    price: 60,
    imageUrl: null,
    available: true,
  },
  {
    id: "spicy-duo-box",
    name: "H9 Feast Box",
    description: "Chicken, chips, dips, and drinks for a premium H9 meal.",
    categoryId: "combo-meals",
    category: "Combo Meals",
    price: 120,
    imageUrl: null,
    available: true,
  },
  {
    id: "h9-classic-bucket",
    name: "8 Pieces Bucket",
    description: "Crispy golden pieces served with H9 pepper sauce.",
    categoryId: "combo-meals",
    category: "Combo Meals",
    price: 150,
    imageUrl: null,
    available: true,
  },
  {
    id: "loaded-fries",
    name: "Chips Large",
    description: "Fresh hot chips with H9 seasoning.",
    categoryId: "sides",
    category: "Sides",
    price: 20,
    imageUrl: null,
    available: true,
  },
  {
    id: "orange-fizz",
    name: "Coke 500ml",
    description: "Cold refreshment for your order.",
    categoryId: "drinks",
    category: "Drinks",
    price: 10,
    imageUrl: null,
    available: true,
  },
  {
    id: "black-gold-shake",
    name: "Jollof Rice",
    description: "H9 jollof rice with signature sauce.",
    categoryId: "rice-meals",
    category: "Rice Meals",
    price: 35,
    imageUrl: null,
    available: true,
  },
];

function buildOrderItemsFromMenu(menuItems = [], cartItems = []) {
  return cartItems.map((cartItem) => {
    const menuItem = menuItems.find((item) => item.id === cartItem.id && item.available !== false);
    if (!menuItem) {
      throw new Error(`Menu item is unavailable: ${cartItem.id}`);
    }

    const qty = Math.max(1, Number(cartItem.qty || 1));
    return {
      menuItemId: menuItem.id,
      nameSnapshot: menuItem.name,
      priceSnapshot: menuItem.price,
      categorySnapshot: menuItem.category,
      qty,
      lineTotal: menuItem.price * qty,
    };
  });
}

function calculateOrderTotals(items, orderType) {
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const deliveryFee = orderType === "Delivery" && subtotal > 0 ? serviceFee : 0;
  return {
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
  };
}

module.exports = {
  buildOrderItemsFromMenu,
  calculateOrderTotals,
  defaultCategories,
  defaultMenuItems,
  serviceFee,
};
