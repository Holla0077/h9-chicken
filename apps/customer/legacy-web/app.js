const money = new Intl.NumberFormat("en-GH", {
  style: "currency",
  currency: "GHS",
});

const categories = ["Buckets", "Burgers", "Sides", "Drinks"];
const statuses = ["All", "Pending", "Preparing", "Ready", "Delivered", "Cancelled"];
const serviceFee = 3;

const products = [
  {
    id: "h9-classic-bucket",
    name: "H9 Classic Bucket",
    category: "Buckets",
    price: 98,
    time: "25 min",
    description: "Eight pieces of crispy golden chicken with fries, pepper sauce, and two dips.",
  },
  {
    id: "spicy-duo-box",
    name: "Spicy Duo Box",
    category: "Buckets",
    price: 64,
    time: "20 min",
    description: "Four hot wings, two chicken pieces, two fries, and a smoky orange dip.",
  },
  {
    id: "gold-crunch-burger",
    name: "Gold Crunch Burger",
    category: "Burgers",
    price: 42,
    time: "18 min",
    description: "Crunchy chicken fillet, cheddar, slaw, pickles, and H9 signature sauce.",
  },
  {
    id: "h9-zinger-stack",
    name: "H9 Zinger Stack",
    category: "Burgers",
    price: 46,
    time: "18 min",
    description: "A fiery double-crunch fillet with pepper mayo, lettuce, and toasted bun.",
  },
  {
    id: "loaded-fries",
    name: "Loaded Chicken Fries",
    category: "Sides",
    price: 34,
    time: "12 min",
    description: "Crispy fries topped with chicken bites, cheese sauce, and house spice.",
  },
  {
    id: "golden-wings",
    name: "Golden Wings",
    category: "Sides",
    price: 38,
    time: "15 min",
    description: "Six glazed wings with orange heat, fresh herbs, and creamy ranch.",
  },
  {
    id: "orange-fizz",
    name: "Orange Fizz",
    category: "Drinks",
    price: 14,
    time: "5 min",
    description: "Bright citrus soda served cold with a clean, crisp finish.",
  },
  {
    id: "black-gold-shake",
    name: "Black Gold Shake",
    category: "Drinks",
    price: 22,
    time: "7 min",
    description: "Vanilla shake with caramel drizzle and toasted biscuit crunch.",
  },
];

const state = {
  category: categories[0],
  selectedProduct: products[0],
  selectedQty: 1,
  statusFilter: "All",
  cart: read("h9Cart", []),
  orders: read("h9Orders", seedOrders()),
};

const els = {
  views: document.querySelectorAll(".view"),
  navButtons: document.querySelectorAll(".bottom-nav button"),
  categoryTabs: document.querySelector("#categoryTabs"),
  productGrid: document.querySelector("#productGrid"),
  cartCount: document.querySelector("#cartCount"),
  detailImage: document.querySelector("#detailImage"),
  detailCategory: document.querySelector("#detailCategory"),
  detailTitle: document.querySelector("#detailTitle"),
  detailDescription: document.querySelector("#detailDescription"),
  detailPrice: document.querySelector("#detailPrice"),
  detailTime: document.querySelector("#detailTime"),
  detailQty: document.querySelector("#detailQty"),
  addToCartButton: document.querySelector("#addToCartButton"),
  cartItems: document.querySelector("#cartItems"),
  subtotalAmount: document.querySelector("#subtotalAmount"),
  serviceAmount: document.querySelector("#serviceAmount"),
  totalAmount: document.querySelector("#totalAmount"),
  checkoutButton: document.querySelector("#checkoutButton"),
  checkoutForm: document.querySelector("#checkoutForm"),
  confirmationMessage: document.querySelector("#confirmationMessage"),
  statusFilter: document.querySelector("#statusFilter"),
  adminOrders: document.querySelector("#adminOrders"),
  toast: document.querySelector("#toast"),
};

function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function seedOrders() {
  return [
    {
      id: "H9-2401",
      createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
      status: "Preparing",
      customer: {
        name: "Ama Mensah",
        phone: "024 000 1001",
        fulfillment: "Delivery",
        location: "Airport Hills, near Gate 3",
        payment: "Manual mobile money",
      },
      items: [
        { id: "spicy-duo-box", name: "Spicy Duo Box", price: 64, qty: 1 },
        { id: "orange-fizz", name: "Orange Fizz", price: 14, qty: 2 },
      ],
      total: 95,
    },
  ];
}

function productImage(id) {
  return `assets/h9-chicken-hero.png#${id}`;
}

function showView(name) {
  els.views.forEach((view) => view.classList.toggle("active", view.id === `${name}View`));
  els.navButtons.forEach((button) => button.classList.toggle("active", button.dataset.view === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "cart") renderCart();
  if (name === "admin") renderAdmin();
}

function renderCategories() {
  els.categoryTabs.innerHTML = categories
    .map((category) => {
      const active = category === state.category ? " active" : "";
      return `<button class="chip${active}" type="button" data-category="${category}">${category}</button>`;
    })
    .join("");
}

function renderProducts() {
  const filtered = products.filter((product) => product.category === state.category);
  els.productGrid.innerHTML = filtered
    .map(
      (product) => `
      <button class="product-card" type="button" data-product="${product.id}">
        <img src="${productImage(product.id)}" alt="${product.name}" />
        <span>
          <span class="small-pill">${product.time}</span>
          <h3>${product.name}</h3>
          <p>${product.description}</p>
          <footer>
            <span>${money.format(product.price)}</span>
            <span>View</span>
          </footer>
        </span>
      </button>
    `
    )
    .join("");
}

function openProduct(id) {
  const product = products.find((item) => item.id === id);
  if (!product) return;
  state.selectedProduct = product;
  state.selectedQty = 1;
  els.detailImage.src = productImage(product.id);
  els.detailImage.alt = product.name;
  els.detailCategory.textContent = product.category;
  els.detailTitle.textContent = product.name;
  els.detailDescription.textContent = product.description;
  els.detailPrice.textContent = money.format(product.price);
  els.detailTime.textContent = product.time;
  els.detailQty.textContent = state.selectedQty;
  showView("detail");
}

function addToCart() {
  const product = state.selectedProduct;
  const current = state.cart.find((item) => item.id === product.id);
  if (current) {
    current.qty += state.selectedQty;
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      qty: state.selectedQty,
    });
  }
  write("h9Cart", state.cart);
  renderCartSummary();
  toast(`${state.selectedQty} x ${product.name} added to bag`);
}

function renderCartSummary() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  els.cartCount.textContent = count;
}

function cartTotals() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const service = subtotal > 0 ? serviceFee : 0;
  return { subtotal, service, total: subtotal + service };
}

function renderCart() {
  if (!state.cart.length) {
    els.cartItems.innerHTML = `<div class="empty-state">Your bag is empty. Add H9 favorites from the menu.</div>`;
  } else {
    els.cartItems.innerHTML = state.cart
      .map(
        (item) => `
        <article class="cart-row">
          <img class="cart-thumb" src="${productImage(item.id)}" alt="${item.name}" />
          <div>
            <h3>${item.name}</h3>
            <p>${item.qty} x ${money.format(item.price)}</p>
          </div>
          <button class="remove-button" type="button" data-remove="${item.id}" aria-label="Remove ${item.name}">X</button>
        </article>
      `
      )
      .join("");
  }

  const totals = cartTotals();
  els.subtotalAmount.textContent = money.format(totals.subtotal);
  els.serviceAmount.textContent = money.format(totals.service);
  els.totalAmount.textContent = money.format(totals.total);
  els.checkoutButton.disabled = state.cart.length === 0;
  renderCartSummary();
}

function removeFromCart(id) {
  state.cart = state.cart.filter((item) => item.id !== id);
  write("h9Cart", state.cart);
  renderCart();
}

function placeOrder(form) {
  if (!state.cart.length) {
    toast("Add an item before checkout");
    showView("home");
    return;
  }

  const data = new FormData(form);
  const totals = cartTotals();
  const order = {
    id: `H9-${Math.floor(1000 + Math.random() * 9000)}`,
    createdAt: new Date().toISOString(),
    status: "Pending",
    customer: {
      name: data.get("name"),
      phone: data.get("phone"),
      fulfillment: data.get("fulfillment"),
      location: data.get("location"),
      payment: data.get("payment"),
    },
    items: state.cart.map((item) => ({ ...item })),
    total: totals.total,
  };

  state.orders.unshift(order);
  state.cart = [];
  write("h9Orders", state.orders);
  write("h9Cart", state.cart);
  form.reset();
  renderCartSummary();
  els.confirmationMessage.textContent = `${order.id} is now Pending. Staff can update it from the admin dashboard.`;
  showView("confirmation");
}

function renderStatusFilters() {
  els.statusFilter.innerHTML = statuses
    .map((status) => {
      const active = status === state.statusFilter ? " active" : "";
      return `<button class="chip${active}" type="button" data-status-filter="${status}">${status}</button>`;
    })
    .join("");
}

function renderAdmin() {
  renderStatusFilters();
  const orders =
    state.statusFilter === "All"
      ? state.orders
      : state.orders.filter((order) => order.status === state.statusFilter);

  if (!orders.length) {
    els.adminOrders.innerHTML = `<div class="empty-state">No orders match this status yet.</div>`;
    return;
  }

  els.adminOrders.innerHTML = orders
    .map(
      (order) => `
      <article class="order-card">
        <div class="order-head">
          <div>
            <h3>${order.id}</h3>
            <p class="eyebrow">${timeAgo(order.createdAt)}</p>
          </div>
          <span class="status-badge status-${order.status}">${order.status}</span>
        </div>
        <ul>
          ${order.items.map((item) => `<li>${item.qty} x ${item.name}</li>`).join("")}
        </ul>
        <div class="order-meta">
          <span>
            <strong>${order.customer.name}</strong><br />
            ${order.customer.phone}<br />
            ${order.customer.fulfillment}: ${order.customer.location}<br />
            ${order.customer.payment}
          </span>
          <strong>${money.format(order.total)}</strong>
        </div>
        <div class="order-actions">
          <select data-order-status="${order.id}" aria-label="Update status for ${order.id}">
            ${statuses
              .filter((status) => status !== "All")
              .map((status) => `<option value="${status}" ${status === order.status ? "selected" : ""}>${status}</option>`)
              .join("")}
          </select>
        </div>
      </article>
    `
    )
    .join("");
}

function updateOrderStatus(id, status) {
  const order = state.orders.find((item) => item.id === id);
  if (!order) return;
  order.status = status;
  write("h9Orders", state.orders);
  renderAdmin();
  toast(`${id} marked ${status}`);
}

function timeAgo(dateString) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(dateString).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} hr ago`;
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => els.toast.classList.remove("show"), 2200);
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) showView(viewButton.dataset.view);

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) {
    state.category = categoryButton.dataset.category;
    renderCategories();
    renderProducts();
  }

  const productButton = event.target.closest("[data-product]");
  if (productButton) openProduct(productButton.dataset.product);

  const qtyButton = event.target.closest("[data-qty]");
  if (qtyButton) {
    state.selectedQty = Math.max(1, state.selectedQty + Number(qtyButton.dataset.qty));
    els.detailQty.textContent = state.selectedQty;
  }

  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) removeFromCart(removeButton.dataset.remove);

  const statusButton = event.target.closest("[data-status-filter]");
  if (statusButton) {
    state.statusFilter = statusButton.dataset.statusFilter;
    renderAdmin();
  }

  if (event.target.closest("[data-scroll-menu]")) {
    document.querySelector("#menuSection").scrollIntoView({ behavior: "smooth", block: "start" });
  }
});

document.addEventListener("change", (event) => {
  const select = event.target.closest("[data-order-status]");
  if (select) updateOrderStatus(select.dataset.orderStatus, select.value);
});

els.addToCartButton.addEventListener("click", addToCart);
els.checkoutButton.addEventListener("click", () => showView("checkout"));
els.checkoutForm.addEventListener("submit", (event) => {
  event.preventDefault();
  placeOrder(event.currentTarget);
});

renderCategories();
renderProducts();
renderCart();
renderAdmin();
showView("home");
