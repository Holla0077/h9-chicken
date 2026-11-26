const database = require("../lib/database");
const { sendError } = require("../lib/http");
const { verifyToken } = require("../lib/auth");

async function requireAdmin(request, response, next) {
  const header = request.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    sendError(response, 401, "Admin authentication is required");
    return;
  }

  try {
    const payload = verifyToken(token);
    if (payload.type !== "ADMIN") {
      sendError(response, 403, "This token cannot access admin resources");
      return;
    }

    const admin = await database.findAdminById(payload.sub);
    if (!admin || !admin.active) {
      sendError(response, 403, "Admin account is inactive or unavailable");
      return;
    }

    request.admin = admin;
    next();
  } catch {
    sendError(response, 401, "Invalid or expired admin token");
  }
}

module.exports = {
  requireAdmin,
};
