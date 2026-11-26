const express = require("express");
const { hashPassword, signAdminToken, verifyPassword } = require("../lib/auth");
const database = require("../lib/database");
const { asyncHandler, sendError } = require("../lib/http");
const { requireAdmin } = require("../middleware/admin-auth");
const { generateStaffId } = require("../lib/staff-id");

const router = express.Router();

const workerRoles = new Set(["FINANCIAL_ACCOUNTANT", "KITCHEN_CREW", "RIDER"]);

function normalizeLogin(value) {
  return String(value || "").trim().toLowerCase();
}

function logAdminAuthDiagnostic({ admin, login, passwordVerified, reason }) {
  console.info("[admin-auth]", {
    login: normalizeLogin(login),
    adminFound: Boolean(admin),
    adminActive: admin ? Boolean(admin.active) : false,
    passwordVerified: Boolean(passwordVerified),
    reason,
  });
}

function publicMenuItem(item) {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    categoryId: item.categoryId,
    category: item.category,
    price: item.price,
    imageUrl: item.imageUrl,
    available: item.available,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function isValidPrice(value) {
  return Number.isFinite(Number(value)) && Number(value) >= 0;
}

function publicAdmin(admin) {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    username: admin.username,
    active: admin.active,
    createdAt: admin.createdAt,
  };
}

function publicWorker(worker) {
  return {
    id: worker.id,
    staffId: worker.staffId,
    fullName: worker.fullName,
    phone: worker.phone,
    role: worker.role,
    active: worker.active,
    mustChangePassword: worker.mustChangePassword,
    createdAt: worker.createdAt,
    updatedAt: worker.updatedAt,
    createdByAdminId: worker.createdByAdminId,
  };
}

function publicOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customer: order.customer,
    orderType: order.orderType,
    items: order.items,
    total: order.total,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    assignedRiderStaffId: order.assignedRiderStaffId || null,
    assignedRiderName: order.assignedRiderName || null,
    deliveryAddress: order.deliveryAddress,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

router.post(
  "/auth/login",
  asyncHandler(async (request, response) => {
    const { adminId, email, login: loginValue, password, username } = request.body || {};
    const login = normalizeLogin(username || email || adminId || loginValue);

    if (!login || !password) {
      logAdminAuthDiagnostic({ admin: null, login, passwordVerified: false, reason: "missing_login_or_password" });
      sendError(response, 400, "Username/email and password are required");
      return;
    }

    const admin = await database.findAdminByLogin(login);

    if (!admin || !admin.active) {
      logAdminAuthDiagnostic({ admin, login, passwordVerified: false, reason: admin ? "inactive_admin" : "admin_not_found" });
      sendError(response, 401, "Invalid admin credentials");
      return;
    }

    const passwordOk = await verifyPassword(password, admin.passwordHash);
    logAdminAuthDiagnostic({ admin, login, passwordVerified: passwordOk, reason: passwordOk ? "login_success" : "password_mismatch" });
    if (!passwordOk) {
      sendError(response, 401, "Invalid admin credentials");
      return;
    }

    response.json({
      token: signAdminToken(admin),
      admin: publicAdmin(admin),
    });
  })
);

router.get(
  "/me",
  requireAdmin,
  asyncHandler(async (request, response) => {
    response.json({ admin: publicAdmin(request.admin) });
  })
);

router.get(
  "/workers",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const workers = await database.listWorkers();
    response.json({ workers: workers.map(publicWorker) });
  })
);

router.get(
  "/payments",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const status = request.query.status;
    const payments = await database.listPaymentSubmissions(status);
    response.json({ payments });
  })
);

router.get(
  "/orders",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const orders = await database.listOrders();
    response.json({ orders: orders.map(publicOrder) });
  })
);

router.get(
  "/menu/categories",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const categories = await database.listMenuCategories();
    response.json({ categories });
  })
);

router.post(
  "/menu/categories",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const { name, sortOrder, active } = request.body || {};
    if (!name?.trim()) {
      sendError(response, 400, "Category name is required");
      return;
    }

    const result = await database.createMenuCategory({ name, sortOrder, active });
    if (result.error === "INVALID_NAME") {
      sendError(response, 400, "Category name is invalid");
      return;
    }
    if (result.error === "CATEGORY_EXISTS") {
      sendError(response, 409, "Category already exists");
      return;
    }

    response.status(201).json({ category: result.category });
  })
);

router.patch(
  "/menu/categories/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const result = await database.updateMenuCategory(request.params.id, request.body || {});
    if (!result) {
      sendError(response, 404, "Category not found");
      return;
    }

    response.json({ category: result.category });
  })
);

router.get(
  "/menu/items",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const items = await database.listMenuItems();
    response.json({ items: items.map(publicMenuItem) });
  })
);

router.post(
  "/menu/items",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const { name, description, categoryId, price, imageUrl, available } = request.body || {};

    if (!name?.trim() || !categoryId || !isValidPrice(price)) {
      sendError(response, 400, "Menu item name, category, and valid price are required");
      return;
    }

    const result = await database.createMenuItem({ name, description, categoryId, price, imageUrl, available });
    if (result.error === "CATEGORY_NOT_FOUND") {
      sendError(response, 400, "Category not found");
      return;
    }
    if (result.error === "INVALID_NAME") {
      sendError(response, 400, "Menu item name is invalid");
      return;
    }

    response.status(201).json({ item: publicMenuItem(result.item) });
  })
);

router.patch(
  "/menu/items/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    if (request.body?.price != null && !isValidPrice(request.body.price)) {
      sendError(response, 400, "Price must be a valid non-negative number");
      return;
    }

    const result = await database.updateMenuItem(request.params.id, request.body || {});
    if (!result) {
      sendError(response, 404, "Menu item not found");
      return;
    }
    if (result.error === "CATEGORY_NOT_FOUND") {
      sendError(response, 400, "Category not found");
      return;
    }

    response.json({ item: publicMenuItem(result.item) });
  })
);

router.patch(
  "/menu/items/:id/deactivate",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const result = await database.updateMenuItem(request.params.id, { available: false });
    if (!result) {
      sendError(response, 404, "Menu item not found");
      return;
    }

    response.json({ item: publicMenuItem(result.item) });
  })
);

router.post(
  "/payments/:id/verify",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const actor = { id: request.admin.id, staffId: `ADMIN:${request.admin.username}` };
    const result = await database.verifyPaymentSubmission(request.params.id, actor);
    if (!result) {
      sendError(response, 404, "Payment submission not found");
      return;
    }

    response.json({ order: result.order, paymentSubmission: result.submission });
  })
);

router.post(
  "/payments/:id/reject",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const actor = { id: request.admin.id, staffId: `ADMIN:${request.admin.username}` };
    const reason = request.body?.rejectionReason || "Payment not found";
    const result = await database.rejectPaymentSubmission(request.params.id, actor, reason);
    if (!result) {
      sendError(response, 404, "Payment submission not found");
      return;
    }

    response.json({ order: result.order, paymentSubmission: result.submission });
  })
);

router.post(
  "/workers",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const { fullName, phone, password, role } = request.body || {};

    if (!fullName || !password || !role) {
      sendError(response, 400, "Full name, password, and role are required");
      return;
    }

    if (!workerRoles.has(role)) {
      sendError(response, 400, "Unsupported worker role");
      return;
    }

    if (password.length < 8) {
      sendError(response, 400, "Temporary password must be at least 8 characters");
      return;
    }

    const staffId = await generateStaffId(database, role);
    const passwordHash = await hashPassword(password);

    const worker = await database.createWorker({
      staffId,
      fullName: fullName.trim(),
      phone: phone ? phone.trim() : null,
      passwordHash,
      role,
      createdByAdminId: request.admin.id,
    });

    response.status(201).json({
      worker: publicWorker(worker),
      temporaryPassword: password,
      warning: "Temporary password is returned once for the admin to give privately to the worker.",
    });
  })
);

router.patch(
  "/workers/:id/disable",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const worker = await database.updateWorker(request.params.id, { active: false });
    if (!worker) {
      sendError(response, 404, "Worker not found");
      return;
    }

    response.json({ worker: publicWorker(worker) });
  })
);

router.patch(
  "/workers/:id/reactivate",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const worker = await database.updateWorker(request.params.id, { active: true });
    if (!worker) {
      sendError(response, 404, "Worker not found");
      return;
    }

    response.json({ worker: publicWorker(worker) });
  })
);

router.patch(
  "/workers/:id/role",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const { role } = request.body || {};

    if (!workerRoles.has(role)) {
      sendError(response, 400, "Unsupported worker role");
      return;
    }

    const worker = await database.updateWorker(request.params.id, { role });
    if (!worker) {
      sendError(response, 404, "Worker not found");
      return;
    }

    response.json({
      worker: publicWorker(worker),
      note: "Role changed securely in the database. Existing Staff ID is not used for authorization.",
    });
  })
);

router.post(
  "/workers/:id/reset-password",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const { temporaryPassword } = request.body || {};

    if (!temporaryPassword || temporaryPassword.length < 8) {
      sendError(response, 400, "Temporary password must be at least 8 characters");
      return;
    }

    const worker = await database.updateWorker(request.params.id, {
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
    });

    if (!worker) {
      sendError(response, 404, "Worker not found");
      return;
    }

    response.json({
      worker: publicWorker(worker),
      temporaryPassword,
      warning: "Temporary password is returned once for the admin to give privately to the worker.",
    });
  })
);

router.delete(
  "/workers/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const worker = await database.findWorkerById(request.params.id);

    if (!worker) {
      sendError(response, 404, "Worker not found");
      return;
    }

    if (worker.active) {
      sendError(response, 409, "Disable a worker before deleting the account");
      return;
    }

    await database.deleteWorker(worker.id);
    response.status(204).send();
  })
);

module.exports = {
  adminRouter: router,
};
