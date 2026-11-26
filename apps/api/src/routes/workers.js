const express = require("express");
const { signWorkerToken, verifyPassword } = require("../lib/auth");
const database = require("../lib/database");
const { asyncHandler, sendError } = require("../lib/http");
const { requireWorker, requireWorkerRole } = require("../middleware/worker-auth");

const router = express.Router();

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
  };
}

function formatMoney(value) {
  return `GHC ${Number(value || 0).toFixed(2)}`;
}

function formatSubmittedAt(dateString) {
  return new Date(dateString).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatKitchenOrder(order) {
  return {
    orderNumber: order.orderNumber,
    time: formatSubmittedAt(order.createdAt),
    items: order.items.map((item) => `${item.qty} x ${item.nameSnapshot}`),
    amount: formatMoney(order.total),
    status: order.orderStatus,
    customerName: order.customer?.name || "Customer",
    customerPhone: order.customer?.phone || "",
    orderType: order.orderType,
    deliveryAddress: order.deliveryAddress,
    deliveryLatitude: order.deliveryLatitude,
    deliveryLongitude: order.deliveryLongitude,
    deliveryNotes: order.deliveryNotes,
    assignedRiderId: order.assignedRiderId,
    assignedRiderStaffId: order.assignedRiderStaffId,
    assignedRiderName: order.assignedRiderName,
    paymentVerified: order.paymentStatus === "PAID_VERIFIED",
  };
}

function formatDeliveryOrder(order) {
  return {
    orderNumber: order.orderNumber,
    time: formatSubmittedAt(order.updatedAt || order.createdAt),
    status: order.orderStatus,
    customerName: order.customer?.name || "Customer",
    customerPhone: order.customer?.phone || "",
    pickup: "H9 Chicken, House 09, East Legon",
    dropoff: order.deliveryAddress || "Customer delivery address",
    deliveryLatitude: order.deliveryLatitude,
    deliveryLongitude: order.deliveryLongitude,
    deliveryNotes: order.deliveryNotes || "",
    items: order.items.map((item) => `${item.qty} x ${item.nameSnapshot}`),
    amount: formatMoney(order.total),
  };
}

async function dashboardForRole(worker) {
  if (worker.role === "FINANCIAL_ACCOUNTANT") {
    const pending = await database.listPaymentSubmissions("PAYMENT_SUBMITTED");
    const verified = await database.listPaymentSubmissions("PAID_VERIFIED");
    const totalVerifiedAmount = verified.reduce((sum, submission) => sum + Number(submission.expectedAmount || 0), 0);

    return {
      metrics: [
        { label: "Pending Verification", value: String(pending.length) },
        { label: "Verified Total", value: String(verified.length) },
        { label: "Payment Queue", value: String(pending.length + verified.length) },
        { label: "Verified Amount", value: formatMoney(totalVerifiedAmount) },
      ],
      queue: pending.map((submission) => ({
        id: submission.id,
        orderNumber: submission.orderNumber,
        customerName: submission.order?.customer?.name || "Customer",
        customerPhone: submission.order?.customer?.phone || "",
        items: submission.order?.items || [],
        amount: formatMoney(submission.expectedAmount),
        expectedAmount: submission.expectedAmount,
        senderName: submission.senderName,
        momoNumber: submission.senderPhone,
        reference: submission.submittedReference || submission.orderNumber,
        submittedAt: formatSubmittedAt(submission.createdAt),
      })),
    };
  }

  if (worker.role === "KITCHEN_CREW") {
    const kitchenOrders = await database.listKitchenOrders();
    const newOrders = kitchenOrders.filter((order) =>
      ["PAYMENT_APPROVED", "RELEASED_TO_KITCHEN"].includes(order.orderStatus)
    );
    const preparingOrders = kitchenOrders.filter((order) => ["KITCHEN_ACCEPTED", "PREPARING"].includes(order.orderStatus));
    const readyOrders = kitchenOrders.filter((order) => order.orderStatus === "READY");
    const assignedOrders = kitchenOrders.filter((order) => ["RIDER_ASSIGNED", "RIDER_ACCEPTED"].includes(order.orderStatus));

    return {
      tabs: [
        { label: "New Orders", count: newOrders.length },
        { label: "Preparing", count: preparingOrders.length },
        { label: "Ready", count: readyOrders.length },
        { label: "Handover", count: assignedOrders.length },
      ],
      orders: [...newOrders, ...preparingOrders, ...readyOrders, ...assignedOrders].map(formatKitchenOrder),
      riders: await database.listAvailableRiders(),
    };
  }

  if (worker.role === "RIDER") {
    const riderOrders = await database.listRiderOrders(worker);

    return {
      online: true,
      assignments: riderOrders.active.map(formatDeliveryOrder),
      completed: riderOrders.completed.map(formatDeliveryOrder),
      stats: [
        { label: "Active Jobs", value: String(riderOrders.active.length) },
        { label: "Completed", value: String(riderOrders.completed.length) },
      ],
    };
  }

  return {
    online: true,
    assignments: [],
    completed: [],
    stats: [],
  };
}

router.post(
  "/auth/login",
  asyncHandler(async (request, response) => {
    const { staffId, password } = request.body || {};

    if (!staffId || !password) {
      sendError(response, 400, "Staff ID and password are required");
      return;
    }

    const worker = await database.findWorkerByStaffId(staffId.trim().toUpperCase());
    if (!worker || !worker.active) {
      sendError(response, 401, "Invalid worker credentials");
      return;
    }

    const passwordOk = await verifyPassword(password, worker.passwordHash);
    if (!passwordOk) {
      sendError(response, 401, "Invalid worker credentials");
      return;
    }

    response.json({
      token: signWorkerToken(worker),
      worker: publicWorker(worker),
      dashboard: await dashboardForRole(worker),
    });
  })
);

router.get(
  "/me",
  requireWorker,
  asyncHandler(async (request, response) => {
    response.json({
      worker: publicWorker(request.worker),
      dashboard: await dashboardForRole(request.worker),
    });
  })
);

router.get(
  "/financial-accountant/dashboard",
  requireWorker,
  requireWorkerRole("FINANCIAL_ACCOUNTANT"),
  asyncHandler(async (request, response) => {
    response.json({ dashboard: await dashboardForRole(request.worker) });
  })
);

router.get(
  "/kitchen/dashboard",
  requireWorker,
  requireWorkerRole("KITCHEN_CREW"),
  asyncHandler(async (request, response) => {
    response.json({ dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/kitchen/orders/:orderNumber/accept",
  requireWorker,
  requireWorkerRole("KITCHEN_CREW"),
  asyncHandler(async (request, response) => {
    const result = await database.transitionKitchenOrder(request.params.orderNumber, request.worker, "accept");
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "PAYMENT_NOT_VERIFIED") {
      sendError(response, 409, "Kitchen cannot accept an unpaid order");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot be accepted from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/kitchen/orders/:orderNumber/start-preparing",
  requireWorker,
  requireWorkerRole("KITCHEN_CREW"),
  asyncHandler(async (request, response) => {
    const result = await database.transitionKitchenOrder(request.params.orderNumber, request.worker, "startPreparing");
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "PAYMENT_NOT_VERIFIED") {
      sendError(response, 409, "Kitchen cannot prepare an unpaid order");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot start preparing from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/kitchen/orders/:orderNumber/mark-ready",
  requireWorker,
  requireWorkerRole("KITCHEN_CREW"),
  asyncHandler(async (request, response) => {
    const result = await database.transitionKitchenOrder(request.params.orderNumber, request.worker, "markReady");
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "PAYMENT_NOT_VERIFIED") {
      sendError(response, 409, "Kitchen cannot mark an unpaid order ready");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot be marked ready from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/kitchen/orders/:orderNumber/assign-rider",
  requireWorker,
  requireWorkerRole("KITCHEN_CREW"),
  asyncHandler(async (request, response) => {
    const riderStaffId = request.body?.riderStaffId;
    if (!riderStaffId) {
      sendError(response, 400, "Rider Staff ID is required");
      return;
    }

    const result = await database.assignRiderToOrder(
      request.params.orderNumber,
      request.worker,
      riderStaffId.trim().toUpperCase()
    );

    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "RIDER_NOT_AVAILABLE") {
      sendError(response, 404, "Rider account is not active or does not exist");
      return;
    }
    if (result.error === "RIDER_BUSY") {
      sendError(response, 409, "Rider already has an active delivery");
      return;
    }
    if (result.error === "PAYMENT_NOT_VERIFIED") {
      sendError(response, 409, "Only paid orders can be assigned to riders");
      return;
    }
    if (result.error === "PICKUP_ORDER") {
      sendError(response, 409, "Pickup orders do not require rider assignment");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot be assigned from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, rider: result.rider, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/kitchen/orders/:orderNumber/handover",
  requireWorker,
  requireWorkerRole("KITCHEN_CREW"),
  asyncHandler(async (request, response) => {
    const result = await database.handoverOrderToRider(request.params.orderNumber, request.worker);

    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "PAYMENT_NOT_VERIFIED") {
      sendError(response, 409, "Only paid orders can be handed over");
      return;
    }
    if (result.error === "RIDER_NOT_ASSIGNED") {
      sendError(response, 409, "Assign a rider before handover");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot be handed over from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.get(
  "/rider/dashboard",
  requireWorker,
  requireWorkerRole("RIDER"),
  asyncHandler(async (request, response) => {
    response.json({ dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/rider/orders/:orderNumber/accept",
  requireWorker,
  requireWorkerRole("RIDER"),
  asyncHandler(async (request, response) => {
    const result = await database.transitionRiderDelivery(request.params.orderNumber, request.worker, "accept");
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "NOT_ASSIGNED_RIDER") {
      sendError(response, 403, "Only the assigned rider can accept this order");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot be accepted from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/rider/orders/:orderNumber/start-delivery",
  requireWorker,
  requireWorkerRole("RIDER"),
  asyncHandler(async (request, response) => {
    const result = await database.transitionRiderDelivery(request.params.orderNumber, request.worker, "startDelivery");
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "NOT_ASSIGNED_RIDER") {
      sendError(response, 403, "Only the assigned rider can start this delivery");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Delivery cannot start from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/rider/orders/:orderNumber/mark-delivered",
  requireWorker,
  requireWorkerRole("RIDER"),
  asyncHandler(async (request, response) => {
    const result = await database.transitionRiderDelivery(request.params.orderNumber, request.worker, "markDelivered");
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "NOT_ASSIGNED_RIDER") {
      sendError(response, 403, "Only the assigned rider can complete this delivery");
      return;
    }
    if (result.error === "INVALID_TRANSITION") {
      sendError(response, 409, `Order cannot be delivered from ${result.order.orderStatus}`);
      return;
    }

    response.json({ order: result.order, dashboard: await dashboardForRole(request.worker) });
  })
);

router.post(
  "/rider/orders/:orderNumber/location",
  requireWorker,
  requireWorkerRole("RIDER"),
  asyncHandler(async (request, response) => {
    const result = await database.updateRiderLocation(request.params.orderNumber, request.worker, request.body || {});
    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }
    if (result.error === "NOT_ASSIGNED_RIDER") {
      sendError(response, 403, "Only the assigned rider can update this delivery location");
      return;
    }
    if (result.error === "DELIVERY_NOT_ACTIVE") {
      sendError(response, 409, "Rider location can only be updated during an active delivery");
      return;
    }
    if (result.error === "INVALID_COORDINATES") {
      sendError(response, 400, "Valid latitude and longitude are required");
      return;
    }

    response.json({ location: result.location });
  })
);

router.post(
  "/payments/:id/verify",
  requireWorker,
  requireWorkerRole("FINANCIAL_ACCOUNTANT"),
  asyncHandler(async (request, response) => {
    const result = await database.verifyPaymentSubmission(request.params.id, request.worker);
    if (!result) {
      sendError(response, 404, "Payment submission not found");
      return;
    }

    response.json({
      order: result.order,
      paymentSubmission: result.submission,
      dashboard: await dashboardForRole(request.worker),
    });
  })
);

router.post(
  "/payments/:id/reject",
  requireWorker,
  requireWorkerRole("FINANCIAL_ACCOUNTANT"),
  asyncHandler(async (request, response) => {
    const reason = request.body?.rejectionReason || "Payment not found";
    const result = await database.rejectPaymentSubmission(request.params.id, request.worker, reason);
    if (!result) {
      sendError(response, 404, "Payment submission not found");
      return;
    }

    response.json({
      order: result.order,
      paymentSubmission: result.submission,
      dashboard: await dashboardForRole(request.worker),
    });
  })
);

module.exports = {
  workersRouter: router,
};
