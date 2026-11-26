require("dotenv").config();

const crypto = require("node:crypto");
const database = require("../src/lib/database");
const { hashPassword } = require("../src/lib/auth");

function normalizeLogin(value) {
  return String(value || "").trim().toLowerCase();
}

async function main() {
  await database.ensureDatabase();

  const username = normalizeLogin(process.env.INITIAL_ADMIN_USERNAME || "admin");
  const email = normalizeLogin(process.env.INITIAL_ADMIN_EMAIL || "admin@h9chicken.local");
  const name = String(process.env.INITIAL_ADMIN_NAME || "H9 Administrator").trim();
  const generatedPassword = crypto.randomBytes(18).toString("base64url");
  const password = process.env.INITIAL_ADMIN_PASSWORD || generatedPassword;
  const passwordWasGenerated = !process.env.INITIAL_ADMIN_PASSWORD;

  const existing = await database.findExistingAdmin({ username, email });

  if (existing) {
    const patch = {
      name,
      email,
      username,
      active: true,
    };

    if (process.env.INITIAL_ADMIN_RESET_PASSWORD === "true") {
      patch.passwordHash = await hashPassword(password);
    }

    const admin = await database.updateAdmin(existing.id, patch);
    console.log("Initial H9 admin updated");
    console.log(`Username: ${admin.username}`);
    console.log(`Email: ${admin.email}`);
    console.log(`Active: ${admin.active}`);
    console.log(
      process.env.INITIAL_ADMIN_RESET_PASSWORD === "true"
        ? passwordWasGenerated
          ? `Temporary password generated for this run: ${password}`
          : "Temporary password loaded from INITIAL_ADMIN_PASSWORD"
        : "Password unchanged; set INITIAL_ADMIN_RESET_PASSWORD=true to rotate it"
    );
    return;
  }

  const admin = await database.createAdmin({
    name,
    email,
    username,
    passwordHash: await hashPassword(password),
    active: true,
  });

  console.log("Initial H9 admin created");
  console.log(`Username: ${admin.username}`);
  console.log(`Email: ${admin.email}`);
  console.log(`Active: ${admin.active}`);
  console.log(
    passwordWasGenerated
      ? `Temporary password generated for this run: ${password}`
      : "Temporary password loaded from INITIAL_ADMIN_PASSWORD"
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
