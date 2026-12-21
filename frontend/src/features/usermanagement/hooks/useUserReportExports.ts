import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { userReportApi } from "../api/user-report.api";
import type { UserReportCriteria, UserReportFormat, UserReportKind } from "../types/user-report";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";

export function useUserReportExports(enabled: boolean, actor?: string, reportCode?: string) {
  const cache = useQueryClient();
  const session = useRef<{ controller: AbortController; active: boolean } | null>(null);
  useEffect(() => { const origin = { controller: new AbortController(), active: true }; session.current = origin; return () => { origin.active = false; origin.controller.abort(); }; }, [actor]);
  const lastStates = useRef(new Map<number, string>());
  const pendingKey = useRef<{ payload: string; key: string } | null>(null);
  const history = useQuery({ queryKey: ["user-report-exports", actor], queryFn: ({ signal }) => userReportApi.history(signal), enabled,
    refetchInterval: query => query.state.data?.some(j => j.state === "QUEUED" || j.state === "PROCESSING") ? 3000 : 30000 });
  useEffect(() => {
    for (const job of history.data ?? []) {
      const previous = lastStates.current.get(job.id);
      if ((previous === "QUEUED" || previous === "PROCESSING") && job.state === "READY") toast.success(`Report #${job.id} is ready to download.`);
      if ((previous === "QUEUED" || previous === "PROCESSING") && job.state === "FAILED") toast.error(`Report #${job.id} failed. Check export history.`);
      lastStates.current.set(job.id, job.state);
    }
  }, [history.data]);
  const create = useMutation({
    mutationFn: ({ criteria, kind, format, excludeFields = [] }: { criteria: UserReportCriteria; kind: UserReportKind; format: UserReportFormat; excludeFields?: string[] }) => {
      const request = { criteria, kind, format, excludeFields: [...new Set(excludeFields)].sort() };
      const payload = JSON.stringify({ reportCode, ...request });
      if (pendingKey.current?.payload !== payload) pendingKey.current = { payload, key: crypto.randomUUID() };
      return userReportApi.export(request, pendingKey.current.key, reportCode);
    },
    onSuccess: job => {
      pendingKey.current = null; lastStates.current.set(job.id, job.state);
      toast.success("Export queued. You can leave this page and return to download it.");
      void cache.invalidateQueries({ queryKey: ["user-report-exports", actor] });
    },
    onError: error => toast.error(getApiErrorMessage(error, "Could not queue the report.")),
  });
  const download = useMutation({
    mutationFn: async ({ id }: { id: number; format: UserReportFormat }) => {
      const origin = session.current; if (!origin?.active) throw new Error("Report session changed");
      return { blob: await userReportApi.download(id, origin.controller.signal), session: origin };
    },
    onSuccess: ({ blob, session: origin }, { id, format }) => {
      if (!origin.active || origin.controller.signal.aborted) return;
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = `user-report-${id}.${format === "CSV" ? "csv" : "xlsx"}`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    onError: () => {
      toast.error("Download unavailable. Your access may have changed or the file has expired. Generate a new export.");
      void cache.invalidateQueries({ queryKey: ["user-report-exports", actor] });
    },
  });
  return { history, create, download };
}
