function createApiClient({ baseUrl }) {
  let authToken = "";

  function setAuthToken(token) {
    authToken = token || "";
  }

  async function request(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
      body: options.body && typeof options.body !== "string" ? JSON.stringify(options.body) : options.body,
    });

    if (!response.ok) {
      throw new Error(`H9 API request failed with ${response.status}`);
    }

    return response.json();
  }

  return {
    setAuthToken,
    health: () => request("/health"),
    adminLogin: (credentials) => request("/admin/auth/login", { method: "POST", body: credentials }),
    adminMe: () => request("/admin/me"),
    listWorkers: () => request("/admin/workers"),
    createWorker: (worker) => request("/admin/workers", { method: "POST", body: worker }),
    disableWorker: (workerId) => request(`/admin/workers/${workerId}/disable`, { method: "PATCH" }),
    reactivateWorker: (workerId) => request(`/admin/workers/${workerId}/reactivate`, { method: "PATCH" }),
    resetWorkerPassword: (workerId, temporaryPassword) =>
      request(`/admin/workers/${workerId}/reset-password`, {
        method: "POST",
        body: { temporaryPassword },
      }),
    workerLogin: (credentials) => request("/workers/auth/login", { method: "POST", body: credentials }),
    workerMe: () => request("/workers/me"),
    createOrder: (order) => request("/orders", { method: "POST", body: order }),
    submitPayment: (orderNumber, payment) =>
      request(`/orders/${orderNumber}/payment-submissions`, { method: "POST", body: payment }),
    trackOrder: (orderNumber) => request(`/orders/${orderNumber}/tracking`),
    verifyWorkerPayment: (paymentId) => request(`/workers/payments/${paymentId}/verify`, { method: "POST" }),
    rejectWorkerPayment: (paymentId, rejectionReason) =>
      request(`/workers/payments/${paymentId}/reject`, { method: "POST", body: { rejectionReason } }),
    acceptKitchenOrder: (orderNumber) => request(`/workers/kitchen/orders/${orderNumber}/accept`, { method: "POST" }),
    startPreparingKitchenOrder: (orderNumber) =>
      request(`/workers/kitchen/orders/${orderNumber}/start-preparing`, { method: "POST" }),
    markKitchenOrderReady: (orderNumber) =>
      request(`/workers/kitchen/orders/${orderNumber}/mark-ready`, { method: "POST" }),
    assignRiderToOrder: (orderNumber, riderStaffId) =>
      request(`/workers/kitchen/orders/${orderNumber}/assign-rider`, { method: "POST", body: { riderStaffId } }),
    handoverOrderToRider: (orderNumber) =>
      request(`/workers/kitchen/orders/${orderNumber}/handover`, { method: "POST" }),
    acceptRiderDelivery: (orderNumber) =>
      request(`/workers/rider/orders/${orderNumber}/accept`, { method: "POST" }),
    startRiderDelivery: (orderNumber) =>
      request(`/workers/rider/orders/${orderNumber}/start-delivery`, { method: "POST" }),
    markRiderDeliveryDelivered: (orderNumber) =>
      request(`/workers/rider/orders/${orderNumber}/mark-delivered`, { method: "POST" }),
    updateRiderLocation: (orderNumber, location) =>
      request(`/workers/rider/orders/${orderNumber}/location`, { method: "POST", body: location }),
  };
}

module.exports = {
  createApiClient,
};
