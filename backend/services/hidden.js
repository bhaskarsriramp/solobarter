import User from "../models/User.js";

/**
 * Startups that belong to admin accounts (e.g. SoloSaaS itself). They never appear in
 * Matches, Recently added, Browse all or the landing showcase, and can't be claimed.
 * Admins still browse every other startup like any founder.
 */
export async function hiddenStartupIds() {
  const ids = await User.find({ role: "admin", startupId: { $ne: null } }).distinct("startupId");
  return ids;
}

export async function isHiddenStartup(id) {
  if (!id) return false;
  return !!(await User.exists({ role: "admin", startupId: id }));
}
