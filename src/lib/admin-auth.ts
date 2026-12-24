/** The one account allowed into the admin dashboard. Server-side gate only —
 *  hiding the nav link is cosmetic; /api/admin/* re-checks every request. */
export const ADMIN_EMAIL = "buildingsaasapps@gmail.com";

export function isAdminEmail(email: unknown): boolean {
  return typeof email === "string" && email.trim().toLowerCase() === ADMIN_EMAIL;
}
