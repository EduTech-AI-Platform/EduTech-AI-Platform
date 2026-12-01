/**
 * Dashboard Date & Time Formatting Utilities
 * Standardized to dd/mm/yyyy
 */

/**
 * Formats an ISO date string (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss) or Date object into dd/mm/yyyy.
 * Example:
 * - "2026-11-02" -> "02/11/2026"
 * - "2026-12-01" -> "01/12/2026"
 */
export function formatDashboardDate(
  value?: string | Date | null,
  fallback = "TBD"
): string {
  if (!value) return fallback;

  if (value instanceof Date) {
    if (isNaN(value.getTime())) return fallback;
    const day = String(value.getDate()).padStart(2, "0");
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const year = value.getFullYear();
    return `${day}/${month}/${year}`;
  }

  const str = String(value).trim();
  if (!str) return fallback;

  // Direct regex match on YYYY-MM-DD to avoid timezone shifting issues
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }

  // Fallback to Date object parsing
  try {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
  } catch {
    // ignore
  }

  return str;
}

/**
 * Formats an ISO datetime string or Date object into dd/mm/yyyy HH:mm:ss.
 */
export function formatDashboardDateTime(
  value?: string | Date | null,
  fallback = "—"
): string {
  if (!value) return fallback;

  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return fallback;

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

