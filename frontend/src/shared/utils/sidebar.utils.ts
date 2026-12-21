const HIDDEN_SIDEBAR_PATHS = new Set([
  "/topic-chapter",
  "/topic-chapters",
  "/topic-session",
  "/topic-sessions",
  "/topic-activities",
  "/topic-activity",
  "/topic-assessments",
  "/topic-assessment",
  "/calendars",
  "/calendar",
  "/students/calendars",
  "/class-activities",
  "/class-activity",
  "/training-rooms",
  "/training-room",
]);

const HIDDEN_SIDEBAR_TITLES = new Set([
  "topic chapter",
  "topic chapters",
  "topic session",
  "topic sessions",
  "session",
  "sessions",
  "topic activity",
  "topic activities",
  "topic assessment",
  "topic assessments",
  "calendar",
  "calendars",
  "class activity",
  "class activities",
  "training room",
  "training rooms",
]);

export function isHiddenSidebarModule(module: { url?: string; title?: string; name?: string }): boolean {
  const rawUrl = (module.url || "").trim();
  const normalizedUrl = rawUrl.replace(/\/+$/, "").toLowerCase();
  const title = (module.title || module.name || "").trim().toLowerCase();

  return HIDDEN_SIDEBAR_PATHS.has(normalizedUrl)
    || HIDDEN_SIDEBAR_PATHS.has(rawUrl.toLowerCase())
    || HIDDEN_SIDEBAR_TITLES.has(title);
}
