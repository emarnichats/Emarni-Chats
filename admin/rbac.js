// EMARNI Global Admin — Role-Based Access Control (RBAC) definitions.
// Client-side checks improve UX ONLY; real enforcement happens in Firebase Security Rules & trusted backend.

export const ADMIN_ROLES = {
  SUPER_ADMIN: {
    id: "super_admin",
    label: "Super Admin",
    permissions: ["*"]
  },
  GLOBAL_ADMIN: {
    id: "global_admin",
    label: "Global Admin",
    permissions: [
      "analytics.read",
      "users.read",
      "users.moderate",
      "reports.read",
      "reports.resolve",
      "announcements.global",
      "health.read"
    ]
  },
  REGIONAL_ADMIN: {
    id: "regional_admin",
    label: "Regional Admin",
    permissions: [
      "analytics.regional",
      "users.read.regional",
      "users.moderate.regional",
      "reports.read.regional",
      "reports.resolve.regional",
      "announcements.regional"
    ]
  },
  MODERATOR: {
    id: "moderator",
    label: "Moderator",
    permissions: ["reports.read", "reports.resolve", "content.moderate"]
  },
  SUPPORT_ADMIN: {
    id: "support_admin",
    label: "Support Admin",
    permissions: ["support.read", "support.reply", "users.read.basic"]
  },
  ANALYST: {
    id: "analyst",
    label: "Analyst",
    permissions: ["analytics.read"] // No access to private message content by default.
  }
};

export function hasPermission(roleRecord, perm) {
  if (!roleRecord || !roleRecord.role) return false;
  const def = Object.values(ADMIN_ROLES).find(r => r.id === roleRecord.role);
  if (!def) return false;
  if (def.permissions.includes("*")) return true;
  return def.permissions.includes(perm);
}

export function canAccessRegion(roleRecord, countryCode) {
  if (!roleRecord) return false;
  if (roleRecord.role === "super_admin" || roleRecord.role === "global_admin") return true;
  if (roleRecord.role === "regional_admin") {
    const regions = Array.isArray(roleRecord.regions) ? roleRecord.regions : [];
    return regions.map(r => String(r).toUpperCase()).includes(String(countryCode || "").toUpperCase());
  }
  return false;
}
