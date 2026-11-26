const crypto = require("node:crypto");

const rolePrefixes = {
  FINANCIAL_ACCOUNTANT: "H9FA",
  KITCHEN_CREW: "H9KC",
  RIDER: "H9RD",
};

function prefixForRole(role) {
  return rolePrefixes[role];
}

function createCandidateStaffId(role) {
  const prefix = prefixForRole(role);
  const digits = crypto.randomInt(0, 10_000_000_000).toString().padStart(10, "0");
  return `${prefix}-${digits}`;
}

async function generateStaffId(database, role) {
  if (!prefixForRole(role)) {
    throw new Error(`Unsupported worker role: ${role}`);
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const staffId = createCandidateStaffId(role);
    const existing = await database.findWorkerByStaffId(staffId);
    if (!existing) return staffId;
  }

  throw new Error("Unable to generate a unique staff ID");
}

module.exports = {
  generateStaffId,
  prefixForRole,
  rolePrefixes,
};
