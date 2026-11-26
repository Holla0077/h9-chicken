const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const defaultSecret = "h9-dev-secret-change-before-production";
const jwtSecret = process.env.JWT_SECRET || defaultSecret;

function signAdminToken(admin) {
  return jwt.sign(
    {
      sub: admin.id,
      type: "ADMIN",
      email: admin.email,
      username: admin.username,
    },
    jwtSecret,
    { expiresIn: "12h" }
  );
}

function signWorkerToken(worker) {
  return jwt.sign(
    {
      sub: worker.id,
      type: "WORKER",
      staffId: worker.staffId,
      role: worker.role,
    },
    jwtSecret,
    { expiresIn: "12h" }
  );
}

function verifyToken(token) {
  return jwt.verify(token, jwtSecret);
}

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

module.exports = {
  hashPassword,
  signAdminToken,
  signWorkerToken,
  verifyPassword,
  verifyToken,
};
