const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { defaultCategories, defaultMenuItems } = require("./menu");

const defaultDataFile = path.resolve(__dirname, "../../data/h9-data.json");
const dataFile = path.resolve(__dirname, "../..", process.env.H9_DB_FILE || defaultDataFile);

const emptyDatabase = {
  admins: [],
  workers: [],
  orders: [],
  paymentSubmissions: [],
  orderStatusHistory: [],
  riderLocations: [],
  menuCategories: [],
  menuItems: [],
};

let writeQueue = Promise.resolve();

async function ensureDatabase() {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });

  try {
    await fs.access(dataFile);
  } catch {
    await fs.writeFile(dataFile, JSON.stringify(emptyDatabase, null, 2));
  }
}

async function readDatabase() {
  await ensureDatabase();
  const raw = await fs.readFile(dataFile, "utf8");
  const database = JSON.parse(raw || "{}");

  const normalized = {
    admins: Array.isArray(database.admins) ? database.admins : [],
    workers: Array.isArray(database.workers) ? database.workers : [],
    orders: Array.isArray(database.orders) ? database.orders : [],
    paymentSubmissions: Array.isArray(database.paymentSubmissions) ? database.paymentSubmissions : [],
    orderStatusHistory: Array.isArray(database.orderStatusHistory) ? database.orderStatusHistory : [],
    riderLocations: Array.isArray(database.riderLocations) ? database.riderLocations : [],
    menuCategories: Array.isArray(database.menuCategories) ? database.menuCategories : [],
    menuItems: Array.isArray(database.menuItems) ? database.menuItems : [],
  };

  if (!normalized.menuCategories.length) {
    normalized.menuCategories = defaultCategories.map((category) => ({
      ...category,
      createdAt: now(),
      updatedAt: now(),
    }));
  }

  if (!normalized.menuItems.length) {
    normalized.menuItems = defaultMenuItems.map((item) => ({
      ...item,
      createdAt: now(),
      updatedAt: now(),
    }));
  }

  return normalized;
}

async function writeDatabase(database) {
  await fs.writeFile(dataFile, JSON.stringify(database, null, 2));
}

function now() {
  return new Date().toISOString();
}

function createId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeLogin(value) {
  return String(value || "").trim().toLowerCase();
}

function isFiniteCoordinate(value) {
  return Number.isFinite(Number(value));
}

function activeTrackingStatuses() {
  return new Set(["RIDER_ACCEPTED", "HANDOVER_TO_RIDER", "OUT_FOR_DELIVERY"]);
}

async function update(mutator) {
  writeQueue = writeQueue.then(async () => {
    const database = await readDatabase();
    const result = await mutator(database);
    await writeDatabase(database);
    return result;
  });

  return writeQueue;
}

async function findAdminByLogin(login) {
  const database = await readDatabase();
  const normalizedLogin = normalizeLogin(login);
  return (
    database.admins.find(
      (admin) => normalizeLogin(admin.username) === normalizedLogin || normalizeLogin(admin.email) === normalizedLogin
    ) || null
  );
}

async function findAdminById(id) {
  const database = await readDatabase();
  return database.admins.find((admin) => admin.id === id) || null;
}

async function createAdmin(data) {
  return update((database) => {
    const timestamp = now();
    const admin = {
      id: createId("admin"),
      name: String(data.name || "").trim(),
      email: normalizeLogin(data.email),
      username: normalizeLogin(data.username),
      passwordHash: data.passwordHash,
      active: data.active ?? true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    database.admins.push(admin);
    return admin;
  });
}

async function updateAdmin(id, patch) {
  return update((database) => {
    const admin = database.admins.find((item) => item.id === id);
    if (!admin) return null;

    Object.assign(admin, {
      ...(patch.name == null ? {} : { name: String(patch.name).trim() }),
      ...(patch.email == null ? {} : { email: normalizeLogin(patch.email) }),
      ...(patch.username == null ? {} : { username: normalizeLogin(patch.username) }),
      ...(patch.passwordHash == null ? {} : { passwordHash: patch.passwordHash }),
      ...(patch.active == null ? {} : { active: Boolean(patch.active) }),
      updatedAt: now(),
    });

    return admin;
  });
}

async function findExistingAdmin({ username, email }) {
  const database = await readDatabase();
  const normalizedUsername = normalizeLogin(username);
  const normalizedEmail = normalizeLogin(email);
  return (
    database.admins.find(
      (admin) => normalizeLogin(admin.username) === normalizedUsername || normalizeLogin(admin.email) === normalizedEmail
    ) || null
  );
}

async function listWorkers() {
  const database = await readDatabase();
  return [...database.workers].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
}

async function listAvailableRiders() {
  const database = await readDatabase();
  const activeDeliveryStatuses = new Set(["RIDER_ASSIGNED", "RIDER_ACCEPTED", "HANDOVER_TO_RIDER", "OUT_FOR_DELIVERY"]);

  return database.workers
    .filter((worker) => worker.role === "RIDER" && worker.active)
    .map((worker) => {
      const activeOrder = database.orders.find(
        (order) => order.assignedRiderId === worker.id && activeDeliveryStatuses.has(order.orderStatus)
      );

      return {
        id: worker.id,
        staffId: worker.staffId,
        name: worker.fullName,
        phone: worker.phone,
        available: !activeOrder,
        activeOrderNumber: activeOrder?.orderNumber || null,
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

async function findWorkerById(id) {
  const database = await readDatabase();
  return database.workers.find((worker) => worker.id === id) || null;
}

async function findWorkerByStaffId(staffId) {
  const database = await readDatabase();
  return database.workers.find((worker) => worker.staffId === staffId) || null;
}

async function createWorker(data) {
  return update((database) => {
    const timestamp = now();
    const worker = {
      id: createId("worker"),
      staffId: data.staffId,
      fullName: data.fullName,
      phone: data.phone || null,
      passwordHash: data.passwordHash,
      role: data.role,
      active: true,
      mustChangePassword: true,
      createdByAdminId: data.createdByAdminId,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    database.workers.push(worker);
    return worker;
  });
}

async function updateWorker(id, patch) {
  return update((database) => {
    const index = database.workers.findIndex((worker) => worker.id === id);
    if (index === -1) return null;

    database.workers[index] = {
      ...database.workers[index],
      ...patch,
      updatedAt: now(),
    };

    return database.workers[index];
  });
}

async function deleteWorker(id) {
  return update((database) => {
    const index = database.workers.findIndex((worker) => worker.id === id);
    if (index === -1) return null;

    const [deleted] = database.workers.splice(index, 1);
    return deleted;
  });
}

async function listMenuCategories({ activeOnly = false } = {}) {
  const database = await readDatabase();
  const categories = activeOnly
    ? database.menuCategories.filter((category) => category.active !== false)
    : database.menuCategories;

  return [...categories].sort((left, right) => Number(left.sortOrder || 0) - Number(right.sortOrder || 0));
}

async function listMenuItems({ availableOnly = false } = {}) {
  const database = await readDatabase();
  const categoryById = new Map(database.menuCategories.map((category) => [category.id, category]));
  const items = availableOnly ? database.menuItems.filter((item) => item.available !== false) : database.menuItems;

  return [...items]
    .map((item) => {
      const category = categoryById.get(item.categoryId);
      return {
        ...item,
        category: category?.name || item.category || "Uncategorized",
        categoryActive: category?.active !== false,
      };
    })
    .filter((item) => (availableOnly ? item.categoryActive : true))
    .sort((left, right) => {
      const leftCategory = categoryById.get(left.categoryId);
      const rightCategory = categoryById.get(right.categoryId);
      const categorySort = Number(leftCategory?.sortOrder || 0) - Number(rightCategory?.sortOrder || 0);
      if (categorySort !== 0) return categorySort;
      return left.name.localeCompare(right.name);
    });
}

async function createMenuCategory(data) {
  return update((database) => {
    const timestamp = now();
    const id = slugify(data.name);

    if (!id) return { error: "INVALID_NAME" };
    if (database.menuCategories.some((category) => category.id === id || category.name.toLowerCase() === data.name.toLowerCase())) {
      return { error: "CATEGORY_EXISTS" };
    }

    const category = {
      id,
      name: data.name.trim(),
      sortOrder: Number(data.sortOrder || database.menuCategories.length + 1),
      active: data.active ?? true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    database.menuCategories.push(category);
    return { category };
  });
}

async function updateMenuCategory(id, patch) {
  return update((database) => {
    const index = database.menuCategories.findIndex((category) => category.id === id);
    if (index === -1) return null;

    const updated = {
      ...database.menuCategories[index],
      ...(patch.name ? { name: patch.name.trim() } : {}),
      ...(patch.sortOrder == null ? {} : { sortOrder: Number(patch.sortOrder) }),
      ...(patch.active == null ? {} : { active: Boolean(patch.active) }),
      updatedAt: now(),
    };

    database.menuCategories[index] = updated;
    return { category: updated };
  });
}

async function createMenuItem(data) {
  return update((database) => {
    const category = database.menuCategories.find((item) => item.id === data.categoryId);
    if (!category) return { error: "CATEGORY_NOT_FOUND" };

    const idBase = slugify(data.name);
    if (!idBase) return { error: "INVALID_NAME" };

    let id = idBase;
    let suffix = 2;
    while (database.menuItems.some((item) => item.id === id)) {
      id = `${idBase}-${suffix}`;
      suffix += 1;
    }

    const timestamp = now();
    const item = {
      id,
      name: data.name.trim(),
      description: data.description ? data.description.trim() : "",
      categoryId: category.id,
      category: category.name,
      price: Number(data.price),
      imageUrl: data.imageUrl ? data.imageUrl.trim() : null,
      available: data.available ?? true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    database.menuItems.push(item);
    return { item };
  });
}

async function updateMenuItem(id, patch) {
  return update((database) => {
    const index = database.menuItems.findIndex((item) => item.id === id);
    if (index === -1) return null;

    const category = patch.categoryId
      ? database.menuCategories.find((item) => item.id === patch.categoryId)
      : database.menuCategories.find((item) => item.id === database.menuItems[index].categoryId);
    if (!category) return { error: "CATEGORY_NOT_FOUND" };

    const updated = {
      ...database.menuItems[index],
      ...(patch.name ? { name: patch.name.trim() } : {}),
      ...(patch.description == null ? {} : { description: String(patch.description).trim() }),
      categoryId: category.id,
      category: category.name,
      ...(patch.price == null ? {} : { price: Number(patch.price) }),
      ...(patch.imageUrl == null ? {} : { imageUrl: patch.imageUrl ? String(patch.imageUrl).trim() : null }),
      ...(patch.available == null ? {} : { available: Boolean(patch.available) }),
      updatedAt: now(),
    };

    database.menuItems[index] = updated;
    return { item: updated };
  });
}

function formatOrderDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function nextOrderNumber(database) {
  const today = formatOrderDate();
  const todaysCount = database.orders.filter((order) => order.orderNumber?.startsWith(`H9-${today}-`)).length;
  return `H9-${today}-${String(todaysCount + 1).padStart(4, "0")}`;
}

function recordOrderStatus(database, data) {
  database.orderStatusHistory.push({
    id: createId("history"),
    orderId: data.orderId,
    orderNumber: data.orderNumber,
    previousStatus: data.previousStatus || null,
    newStatus: data.newStatus,
    changedByType: data.changedByType,
    changedById: data.changedById || null,
    workerId: data.workerId || null,
    createdAt: now(),
  });
}

async function createCustomerOrder(data) {
  return update((database) => {
    const timestamp = now();
    const orderNumber = nextOrderNumber(database);
    const order = {
      id: createId("order"),
      orderNumber,
      customer: data.customer,
      orderType: data.orderType,
      items: data.items,
      subtotal: data.subtotal,
      deliveryFee: data.deliveryFee,
      total: data.total,
      paymentMethod: data.paymentMethod,
      paymentStatus: data.paymentStatus,
      orderStatus: data.orderStatus,
      deliveryAddress: data.deliveryAddress || null,
      deliveryLatitude: data.deliveryLatitude ?? null,
      deliveryLongitude: data.deliveryLongitude ?? null,
      deliveryNotes: data.deliveryNotes || null,
      assignedRiderId: null,
      assignedRiderStaffId: null,
      assignedRiderName: null,
      riderAssignedAt: null,
      riderAcceptedAt: null,
      handedOverAt: null,
      outForDeliveryAt: null,
      deliveredAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    database.orders.push(order);
    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus: null,
      newStatus: order.orderStatus,
      changedByType: "CUSTOMER",
      changedById: order.customer.phone,
    });
    return order;
  });
}

async function findOrderByNumber(orderNumber) {
  const database = await readDatabase();
  return database.orders.find((order) => order.orderNumber === orderNumber) || null;
}

async function listOrders() {
  const database = await readDatabase();
  return [...database.orders].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
}

async function getOrderTracking(orderNumber) {
  const database = await readDatabase();
  const order = database.orders.find((item) => item.orderNumber === orderNumber);
  if (!order) return null;

  const location = database.riderLocations.find((item) => item.orderId === order.id) || null;
  const canExposeRiderLocation =
    location && order.assignedRiderId === location.riderId && activeTrackingStatuses().has(order.orderStatus);

  return {
    order,
    riderLocation: canExposeRiderLocation ? location : null,
  };
}

async function createPaymentSubmission(data) {
  return update((database) => {
    const order = database.orders.find((item) => item.orderNumber === data.orderNumber);
    if (!order) return null;

    const timestamp = now();
    const previousStatus = order.orderStatus;
    const submission = {
      id: createId("payment"),
      orderId: order.id,
      orderNumber: order.orderNumber,
      senderName: data.senderName,
      senderPhone: data.senderPhone,
      submittedReference: data.submittedReference || null,
      expectedAmount: order.total,
      status: "PAYMENT_SUBMITTED",
      verifiedByWorkerId: null,
      verifiedAt: null,
      rejectionReason: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    order.paymentStatus = "PAYMENT_SUBMITTED";
    order.orderStatus = "AWAITING_PAYMENT_VERIFICATION";
    order.updatedAt = timestamp;
    database.paymentSubmissions.push(submission);
    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: "CUSTOMER",
      changedById: order.customer.phone,
    });

    return { order, submission };
  });
}

async function listPaymentSubmissions(status) {
  const database = await readDatabase();
  const submissions = status
    ? database.paymentSubmissions.filter((submission) => submission.status === status)
    : database.paymentSubmissions;

  return submissions
    .map((submission) => ({
      ...submission,
      order: database.orders.find((order) => order.id === submission.orderId) || null,
    }))
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
}

async function verifyPaymentSubmission(id, worker) {
  return update((database) => {
    const submission = database.paymentSubmissions.find((item) => item.id === id);
    if (!submission) return null;

    const order = database.orders.find((item) => item.id === submission.orderId);
    if (!order) return null;

    const timestamp = now();
    const previousStatus = order.orderStatus;
    submission.status = "PAID_VERIFIED";
    submission.verifiedByWorkerId = worker.id;
    submission.verifiedAt = timestamp;
    submission.rejectionReason = null;
    submission.updatedAt = timestamp;

    order.paymentStatus = "PAID_VERIFIED";
    order.orderStatus = "RELEASED_TO_KITCHEN";
    order.updatedAt = timestamp;

    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: worker.staffId?.startsWith("ADMIN:") ? "ADMIN" : "WORKER",
      changedById: worker.id,
      workerId: worker.staffId,
    });

    return { order, submission };
  });
}

async function rejectPaymentSubmission(id, worker, rejectionReason) {
  return update((database) => {
    const submission = database.paymentSubmissions.find((item) => item.id === id);
    if (!submission) return null;

    const order = database.orders.find((item) => item.id === submission.orderId);
    if (!order) return null;

    const timestamp = now();
    const previousStatus = order.orderStatus;
    submission.status = "PAYMENT_REJECTED";
    submission.verifiedByWorkerId = worker.id;
    submission.verifiedAt = timestamp;
    submission.rejectionReason = rejectionReason;
    submission.updatedAt = timestamp;

    order.paymentStatus = "PAYMENT_REJECTED";
    order.orderStatus = "AWAITING_PAYMENT";
    order.updatedAt = timestamp;

    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: worker.staffId?.startsWith("ADMIN:") ? "ADMIN" : "WORKER",
      changedById: worker.id,
      workerId: worker.staffId,
    });

    return { order, submission };
  });
}

async function listKitchenOrders() {
  const database = await readDatabase();
  const kitchenStatuses = new Set([
    "PAYMENT_APPROVED",
    "RELEASED_TO_KITCHEN",
    "KITCHEN_ACCEPTED",
    "PREPARING",
    "READY",
    "RIDER_ASSIGNED",
    "RIDER_ACCEPTED",
  ]);

  return database.orders
    .filter((order) => order.paymentStatus === "PAID_VERIFIED" && kitchenStatuses.has(order.orderStatus))
    .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt));
}

async function transitionKitchenOrder(orderNumber, worker, action) {
  const transitions = {
    accept: {
      allowed: ["PAYMENT_APPROVED", "RELEASED_TO_KITCHEN"],
      next: "KITCHEN_ACCEPTED",
    },
    startPreparing: {
      allowed: ["KITCHEN_ACCEPTED"],
      next: "PREPARING",
    },
    markReady: {
      allowed: ["PREPARING"],
      next: "READY",
    },
  };

  const transition = transitions[action];
  if (!transition) {
    return { error: "UNKNOWN_ACTION" };
  }

  return update((database) => {
    const order = database.orders.find((item) => item.orderNumber === orderNumber);
    if (!order) return null;

    if (order.paymentStatus !== "PAID_VERIFIED") {
      return { error: "PAYMENT_NOT_VERIFIED", order };
    }

    if (!transition.allowed.includes(order.orderStatus)) {
      return { error: "INVALID_TRANSITION", order };
    }

    const previousStatus = order.orderStatus;
    order.orderStatus = transition.next;
    order.updatedAt = now();
    order.lastKitchenWorkerId = worker.id;
    order.lastKitchenStaffId = worker.staffId;

    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: "WORKER",
      changedById: worker.id,
      workerId: worker.staffId,
    });

    return { order };
  });
}

async function assignRiderToOrder(orderNumber, kitchenWorker, riderStaffId) {
  return update((database) => {
    const order = database.orders.find((item) => item.orderNumber === orderNumber);
    if (!order) return null;

    const rider = database.workers.find((worker) => worker.staffId === riderStaffId && worker.role === "RIDER");
    if (!rider || !rider.active) {
      return { error: "RIDER_NOT_AVAILABLE", order };
    }

    if (order.paymentStatus !== "PAID_VERIFIED") {
      return { error: "PAYMENT_NOT_VERIFIED", order };
    }

    if (order.orderType !== "Delivery") {
      return { error: "PICKUP_ORDER", order };
    }

    if (order.orderStatus !== "READY") {
      return { error: "INVALID_TRANSITION", order };
    }

    const activeDeliveryStatuses = new Set(["RIDER_ASSIGNED", "RIDER_ACCEPTED", "HANDOVER_TO_RIDER", "OUT_FOR_DELIVERY"]);
    const activeOrder = database.orders.find(
      (item) => item.assignedRiderId === rider.id && activeDeliveryStatuses.has(item.orderStatus)
    );
    if (activeOrder) {
      return { error: "RIDER_BUSY", order, rider };
    }

    const previousStatus = order.orderStatus;
    const timestamp = now();
    order.orderStatus = "RIDER_ASSIGNED";
    order.assignedRiderId = rider.id;
    order.assignedRiderStaffId = rider.staffId;
    order.assignedRiderName = rider.fullName;
    order.riderAssignedAt = timestamp;
    order.updatedAt = timestamp;
    order.lastKitchenWorkerId = kitchenWorker.id;
    order.lastKitchenStaffId = kitchenWorker.staffId;

    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: "WORKER",
      changedById: kitchenWorker.id,
      workerId: kitchenWorker.staffId,
    });

    return { order, rider };
  });
}

async function handoverOrderToRider(orderNumber, kitchenWorker) {
  return update((database) => {
    const order = database.orders.find((item) => item.orderNumber === orderNumber);
    if (!order) return null;

    if (order.paymentStatus !== "PAID_VERIFIED") {
      return { error: "PAYMENT_NOT_VERIFIED", order };
    }

    if (!order.assignedRiderId) {
      return { error: "RIDER_NOT_ASSIGNED", order };
    }

    if (order.orderStatus !== "RIDER_ACCEPTED") {
      return { error: "INVALID_TRANSITION", order };
    }

    const previousStatus = order.orderStatus;
    const timestamp = now();
    order.orderStatus = "HANDOVER_TO_RIDER";
    order.handedOverAt = timestamp;
    order.updatedAt = timestamp;
    order.lastKitchenWorkerId = kitchenWorker.id;
    order.lastKitchenStaffId = kitchenWorker.staffId;

    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: "WORKER",
      changedById: kitchenWorker.id,
      workerId: kitchenWorker.staffId,
    });

    return { order };
  });
}

async function listRiderOrders(worker) {
  const database = await readDatabase();
  const activeStatuses = new Set(["RIDER_ASSIGNED", "RIDER_ACCEPTED", "HANDOVER_TO_RIDER", "OUT_FOR_DELIVERY"]);

  const riderOrders = database.orders
    .filter((order) => order.assignedRiderId === worker.id)
    .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt));

  return {
    active: riderOrders.filter((order) => activeStatuses.has(order.orderStatus)),
    completed: riderOrders.filter((order) => order.orderStatus === "DELIVERED"),
  };
}

async function transitionRiderDelivery(orderNumber, worker, action) {
  const transitions = {
    accept: {
      allowed: ["RIDER_ASSIGNED"],
      next: "RIDER_ACCEPTED",
      timestampField: "riderAcceptedAt",
    },
    startDelivery: {
      allowed: ["HANDOVER_TO_RIDER"],
      next: "OUT_FOR_DELIVERY",
      timestampField: "outForDeliveryAt",
    },
    markDelivered: {
      allowed: ["OUT_FOR_DELIVERY"],
      next: "DELIVERED",
      timestampField: "deliveredAt",
    },
  };

  const transition = transitions[action];
  if (!transition) {
    return { error: "UNKNOWN_ACTION" };
  }

  return update((database) => {
    const order = database.orders.find((item) => item.orderNumber === orderNumber);
    if (!order) return null;

    if (order.assignedRiderId !== worker.id) {
      return { error: "NOT_ASSIGNED_RIDER", order };
    }

    if (!transition.allowed.includes(order.orderStatus)) {
      return { error: "INVALID_TRANSITION", order };
    }

    const previousStatus = order.orderStatus;
    const timestamp = now();
    order.orderStatus = transition.next;
    order[transition.timestampField] = timestamp;
    order.updatedAt = timestamp;
    order.lastRiderWorkerId = worker.id;
    order.lastRiderStaffId = worker.staffId;

    recordOrderStatus(database, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousStatus,
      newStatus: order.orderStatus,
      changedByType: "WORKER",
      changedById: worker.id,
      workerId: worker.staffId,
    });

    return { order };
  });
}

async function updateRiderLocation(orderNumber, worker, data) {
  return update((database) => {
    const order = database.orders.find((item) => item.orderNumber === orderNumber);
    if (!order) return null;

    if (order.assignedRiderId !== worker.id) {
      return { error: "NOT_ASSIGNED_RIDER", order };
    }

    if (!activeTrackingStatuses().has(order.orderStatus)) {
      return { error: "DELIVERY_NOT_ACTIVE", order };
    }

    if (!isFiniteCoordinate(data.latitude) || !isFiniteCoordinate(data.longitude)) {
      return { error: "INVALID_COORDINATES", order };
    }

    const timestamp = now();
    const location = {
      id: createId("location"),
      orderId: order.id,
      orderNumber: order.orderNumber,
      riderId: worker.id,
      riderStaffId: worker.staffId,
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
      accuracy: data.accuracy == null ? null : Number(data.accuracy),
      updatedAt: timestamp,
    };

    const index = database.riderLocations.findIndex((item) => item.orderId === order.id);
    if (index === -1) {
      database.riderLocations.push(location);
    } else {
      database.riderLocations[index] = {
        ...database.riderLocations[index],
        ...location,
        id: database.riderLocations[index].id,
      };
    }

    return { order, location: index === -1 ? location : database.riderLocations[index] };
  });
}

module.exports = {
  assignRiderToOrder,
  createAdmin,
  createCustomerOrder,
  createMenuCategory,
  createMenuItem,
  createPaymentSubmission,
  createWorker,
  deleteWorker,
  ensureDatabase,
  findAdminById,
  findAdminByLogin,
  findExistingAdmin,
  findOrderByNumber,
  findWorkerById,
  findWorkerByStaffId,
  getOrderTracking,
  handoverOrderToRider,
  listAvailableRiders,
  listKitchenOrders,
  listMenuCategories,
  listMenuItems,
  listOrders,
  listPaymentSubmissions,
  listRiderOrders,
  listWorkers,
  rejectPaymentSubmission,
  transitionKitchenOrder,
  transitionRiderDelivery,
  updateMenuCategory,
  updateMenuItem,
  updateAdmin,
  updateRiderLocation,
  updateWorker,
  verifyPaymentSubmission,
};
