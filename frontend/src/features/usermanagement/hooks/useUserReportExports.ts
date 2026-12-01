import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { userReportApi } from "../api/user-report.api";
import type { UserReportCriteria, UserReportKind } from "../types/user-report";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";

export function useUserReportExports(enabled: boolean, actor?: string) {
  const cache = useQueryClient();
  const lastStates = useRef(new Map<number, string>());
  const pendingKey = useRef<{ payload: string; key: string } | null>(null);
  const history = useQuery({ queryKey: ["user-report-exports", actor], queryFn: userReportApi.history, enabled,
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
    mutationFn: ({ criteria, kind }: { criteria: UserReportCriteria; kind: UserReportKind }) => {
      const payload = JSON.stringify({ criteria, kind });
      if (pendingKey.current?.payload !== payload) pendingKey.current = { payload, key: crypto.randomUUID() };
      return userReportApi.export(criteria, kind, pendingKey.current.key);
    },
    onSuccess: job => {
      pendingKey.current = null; lastStates.current.set(job.id, job.state);
      toast.success("Export queued. You can leave this page and return to download it.");
      void cache.invalidateQueries({ queryKey: ["user-report-exports", actor] });
    },
    onError: error => toast.error(getApiErrorMessage(error, "Could not queue the report.")),
  });
  const download = useMutation({
    mutationFn: userReportApi.download,
    onSuccess: (blob, id) => {
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = `user-report-${id}.xlsx`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    onError: () => {
      toast.error("Download unavailable. Your access may have changed or the file has expired. Generate a new export.");
      void cache.invalidateQueries({ queryKey: ["user-report-exports", actor] });
    },
  });
  return { history, create, download };
}
