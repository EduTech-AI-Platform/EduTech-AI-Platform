import type { ClassStatus } from "../types/training-class.types";

export const TRAINING_CLASS_STATUS: Record<ClassStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200" },
  ONGOING: { label: "In progress", className: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  COMPLETED: { label: "Training completed", className: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  CANCELLED: { label: "Cancelled", className: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200" },
};

const classDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function getClassToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function formatClassDate(value?: string | null): string {
  if (!value) return "—";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return value;
  return classDateFormatter.format(date).replaceAll(" ", "-");
}

export function formatClassBoolean(value?: boolean | null): string {
  return value == null ? "—" : value ? "Yes" : "No";
}

export function formatClassText(value?: string | null): string {
  return value?.trim() ? value : "—";
}

export function formatClassRevenue(value?: number | string | null): string {
  if (value == null) return "\u2014";
  const raw = String(value).trim();
  // Accept zero-only decimals from older API responses without losing integer precision.
  if (!/^\d+(\.0+)?$/.test(raw)) return "\u2014";
  return `${raw.split(".")[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",")} VND`;
}
