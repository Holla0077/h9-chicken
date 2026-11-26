const database = require("../lib/database");
const { sendError } = require("../lib/http");
const { verifyToken } = require("../lib/auth");

async function requireWorker(request, response, next) {
  const header = request.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    sendError(response, 401, "Worker authentication is required");
    return;
  }

  try {
    const payload = verifyToken(token);
    if (payload.type !== "WORKER") {
      sendError(response, 403, "This token cannot access worker resources");
      return;
    }

    const worker = await database.findWorkerById(payload.sub);
    if (!worker || !worker.active) {
      sendError(response, 403, "Worker account is inactive or unavailable");
      return;
    }

    request.worker = worker;
    next();
  } catch {
    sendError(response, 401, "Invalid or expired worker token");
  }
}

function requireWorkerRole(roles) {
  const allowedRoles = new Set(Array.isArray(roles) ? roles : [roles]);

  return (request, response, next) => {
    if (!request.worker) {
      sendError(response, 401, "Worker authentication is required");
      return;
    }

    if (!allowedRoles.has(request.worker.role)) {
      sendError(response, 403, "Worker role is not allowed to perform this action");
      return;
    }

    next();
  };
}

module.exports = {
  requireWorker,
  requireWorkerRole,
};
