import { useQuery } from "@tanstack/react-query";
import { userReportApi } from "../api/user-report.api";
import type { UserReportCriteria } from "../types/user-report";
export function useUserReport(criteria: UserReportCriteria | null, page: number, enabled: boolean, actor?: string) {
  const options = useQuery({ queryKey: ["user-report-options", actor], queryFn: userReportApi.options, enabled });
  const preview = useQuery({ queryKey: ["user-report-preview", actor, criteria, page],
    queryFn: () => userReportApi.preview(criteria!, page), enabled: enabled && criteria !== null, retry: false });
  const summary = useQuery({ queryKey: ["user-report-summary", actor, criteria],
    queryFn: () => userReportApi.summary(criteria!), enabled: enabled && criteria !== null, retry: false });
  return { options, preview, summary };
}
