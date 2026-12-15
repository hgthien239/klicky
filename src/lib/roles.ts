export const ADMIN_EMAILS = [
  "hoangthienphan25@gmail.com",
  "detacngoc@gmail.com", "phuongha2422@gmail.com"
] as const;

export function isAdminEmail(email?: string | null): boolean {
  return ADMIN_EMAILS.includes(
    (email?.trim().toLowerCase() ?? "") as (typeof ADMIN_EMAILS)[number],
  );
}
  
