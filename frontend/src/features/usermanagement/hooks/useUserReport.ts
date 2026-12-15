import { useQuery } from "@tanstack/react-query";
import { userReportApi } from "../api/user-report.api";
import type { UserReportCriteria } from "../types/user-report";
export function useUserReport(reportCode: string, criteria: UserReportCriteria | null, page: number, enabled: boolean, actor?: string) {
  const options = useQuery({ queryKey: ["user-report-options", actor], queryFn: ({ signal }) => userReportApi.options(signal), enabled });
  const preview = useQuery({ queryKey: ["user-report-preview", actor, reportCode, criteria, page],
    queryFn: ({ signal }) => userReportApi.preview(reportCode, criteria!, page, 20, signal), enabled: enabled && criteria !== null, retry: false });
  const summary = useQuery({ queryKey: ["user-report-summary", actor, reportCode, criteria],
    queryFn: ({ signal }) => userReportApi.summary(reportCode, criteria!, signal), enabled: enabled && criteria !== null, retry: false });
  return { options, preview, summary };
}
