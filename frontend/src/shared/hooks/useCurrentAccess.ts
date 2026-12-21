import { currentAccessApi } from "@/shared/auth/api/access.api";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";

export function useCurrentAccess(enabled = true) {
  const { isAuthenticated, email } = useSelector((state: RootState) => state.auth);

  return useQuery({
    queryKey: ["current-access", email],
    queryFn: currentAccessApi.get,
    enabled: enabled && isAuthenticated && !isDevAuthBypassEnabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}
