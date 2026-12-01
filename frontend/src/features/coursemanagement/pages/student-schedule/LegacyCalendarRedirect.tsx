import { Navigate, useLocation } from "react-router-dom";

export function LegacyCalendarRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/my-calendar", search, hash }} replace />;
}
