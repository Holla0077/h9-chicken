const express = require("express");
const database = require("../lib/database");
const { buildOrderItemsFromMenu, calculateOrderTotals } = require("../lib/menu");
const { asyncHandler, sendError } = require("../lib/http");

const router = express.Router();

const momoMerchant = {
  provider: "MTN MoMo",
  merchantId: "1234567",
  momoNumber: "059 123 4567",
};

function publicOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customer: order.customer,
    orderType: order.orderType,
    items: order.items,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    deliveryAddress: order.deliveryAddress,
    deliveryLatitude: order.deliveryLatitude,
    deliveryLongitude: order.deliveryLongitude,
    deliveryNotes: order.deliveryNotes,
    assignedRiderName: order.assignedRiderName || null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function isFiniteCoordinate(value) {
  return Number.isFinite(Number(value));
}

router.post(
  "/",
  asyncHandler(async (request, response) => {
    const {
      customer,
      orderType,
      deliveryAddress,
      deliveryLatitude,
      deliveryLongitude,
      deliveryNotes,
      paymentMethod,
      items,
    } = request.body || {};

    if (!customer?.name || !customer?.phone || !orderType || !paymentMethod || !Array.isArray(items) || !items.length) {
      sendError(response, 400, "Customer details, order type, payment method, and items are required");
      return;
    }

    if (!["Delivery", "Pickup"].includes(orderType)) {
      sendError(response, 400, "Unsupported order type");
      return;
    }

    if (!["Cash on delivery", "Manual mobile money"].includes(paymentMethod)) {
      sendError(response, 400, "Unsupported payment method");
      return;
    }

    if (orderType === "Delivery" && !deliveryAddress) {
      sendError(response, 400, "Delivery address is required");
      return;
    }

    if (orderType === "Delivery" && (!isFiniteCoordinate(deliveryLatitude) || !isFiniteCoordinate(deliveryLongitude))) {
      sendError(response, 400, "Precise delivery latitude and longitude are required");
      return;
    }

    let orderItems;
    try {
      const currentMenuItems = await database.listMenuItems({ availableOnly: true });
      orderItems = buildOrderItemsFromMenu(currentMenuItems, items);
    } catch (error) {
      sendError(response, 400, error.message);
      return;
    }

    const totals = calculateOrderTotals(orderItems, orderType);
    const order = await database.createCustomerOrder({
      customer: {
        name: customer.name.trim(),
        phone: customer.phone.trim(),
      },
      orderType,
      items: orderItems,
      ...totals,
      paymentMethod,
      paymentStatus: paymentMethod === "Manual mobile money" ? "AWAITING_PAYMENT" : "CASH_ON_DELIVERY",
      orderStatus: paymentMethod === "Manual mobile money" ? "AWAITING_PAYMENT" : "PENDING_CASH_PAYMENT",
      deliveryAddress: deliveryAddress || null,
      deliveryLatitude: orderType === "Delivery" ? Number(deliveryLatitude) : null,
      deliveryLongitude: orderType === "Delivery" ? Number(deliveryLongitude) : null,
      deliveryNotes: deliveryNotes || null,
    });

    response.status(201).json({
      order: publicOrder(order),
      momoMerchant,
      instructions:
        paymentMethod === "Manual mobile money"
          ? `Use ${order.orderNumber} as your MTN MoMo payment reference.`
          : "Pay cash when your order arrives or when you pick up.",
    });
  })
);

router.get(
  "/:orderNumber",
  asyncHandler(async (request, response) => {
    const order = await database.findOrderByNumber(request.params.orderNumber);
    if (!order) {
      sendError(response, 404, "Order not found");
      return;
    }

    response.json({ order: publicOrder(order), momoMerchant });
  })
);

router.get(
  "/:orderNumber/tracking",
  asyncHandler(async (request, response) => {
    const tracking = await database.getOrderTracking(request.params.orderNumber);
    if (!tracking) {
      sendError(response, 404, "Order not found");
      return;
    }

    response.json({
      order: publicOrder(tracking.order),
      riderLocation: tracking.riderLocation
        ? {
            latitude: tracking.riderLocation.latitude,
            longitude: tracking.riderLocation.longitude,
            accuracy: tracking.riderLocation.accuracy,
            updatedAt: tracking.riderLocation.updatedAt,
          }
        : null,
    });
  })
);

router.post(
  "/:orderNumber/payment-submissions",
  asyncHandler(async (request, response) => {
    const { senderName, senderPhone, submittedReference } = request.body || {};

    if (!senderName || !senderPhone) {
      sendError(response, 400, "Sender name and MoMo phone number are required");
      return;
    }

    const result = await database.createPaymentSubmission({
      orderNumber: request.params.orderNumber,
      senderName: senderName.trim(),
      senderPhone: senderPhone.trim(),
      submittedReference: submittedReference ? submittedReference.trim() : null,
    });

    if (!result) {
      sendError(response, 404, "Order not found");
      return;
    }

    response.status(201).json({
      order: publicOrder(result.order),
      paymentSubmission: result.submission,
      message: "Payment submitted for accountant verification. This does not mark the order as paid.",
    });
  })
);

module.exports = {
  ordersRouter: router,
};
