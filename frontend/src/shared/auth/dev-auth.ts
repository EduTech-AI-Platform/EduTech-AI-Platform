/**
 * Opt-in frontend-only auth bypass for local development.
 * Vite's DEV guard makes this impossible to enable in a production build.
 */
export const isDevAuthBypassEnabled =
  import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_BYPASS === "true";
