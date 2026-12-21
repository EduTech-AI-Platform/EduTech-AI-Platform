import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Clock, ExternalLink, ShieldAlert, Trash2, XCircle } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { forumApi } from "../api/forum.api";
import type {
  ModerationAction,
  ReportResponse,
  ReportStatus,
  ReportTargetType,
} from "../types/forum.types";

interface ModerationQueueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface GroupedPendingTarget {
  key: string;
  targetType: ReportTargetType;
  targetId: number;
  questionId: number | null;
  targetPreview: string;
  targetAuthorName: string | null;
  targetDeleted: boolean;
  reports: ReportResponse[];
}

const STATUS_TABS: Array<{ value: ReportStatus; label: string }> = [
  { value: "PENDING", label: "Chờ xử lý (PENDING)" },
  { value: "RESOLVED", label: "Đã xóa bài (RESOLVED)" },
  { value: "DISMISSED", label: "Đã bác bỏ (DISMISSED)" },
];

function formatReportTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function ModerationQueueDialog({ open, onOpenChange }: ModerationQueueDialogProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState<ReportStatus>("PENDING");

  const reportsQuery = useQuery({
    queryKey: ["forum", "moderation", "reports", statusTab],
    queryFn: () => forumApi.getModerationReports(statusTab),
    enabled: open,
  });

  const decisionMutation = useMutation({
    mutationFn: ({
      targetType,
      targetId,
      action,
    }: {
      targetType: ReportTargetType;
      targetId: number;
      action: ModerationAction;
    }) => forumApi.processModerationTarget(targetType, targetId, action),
    onSuccess: (res) => {
      toast.success(
        res.action === "RESOLVE"
          ? `Đã xóa mềm bài vi phạm và chốt ${res.updatedReportsCount} báo cáo.`
          : `Đã bác bỏ ${res.updatedReportsCount} báo cáo.`,
      );
      queryClient.invalidateQueries({ queryKey: ["forum", "moderation"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "question"] });

      if (
        res.action === "RESOLVE" &&
        res.targetType === "QUESTION" &&
        location.pathname === `/forum/${res.targetId}`
      ) {
        onOpenChange(false);
        navigate("/forum");
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể xử lý báo cáo."));
    },
  });

  const reports = reportsQuery.data ?? [];

  const groupedPendingTargets = useMemo<GroupedPendingTarget[]>(() => {
    if (statusTab !== "PENDING") return [];
    const map = new Map<string, GroupedPendingTarget>();
    for (const report of reports) {
      const key = `${report.targetType}:${report.targetId}`;
      const existing = map.get(key);
      if (existing) {
        existing.reports.push(report);
      } else {
        map.set(key, {
          key,
          targetType: report.targetType,
          targetId: report.targetId,
          questionId: report.questionId,
          targetPreview: report.targetPreview,
          targetAuthorName: report.targetAuthorName,
          targetDeleted: report.targetDeleted,
          reports: [report],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.reports.length !== a.reports.length) {
        return b.reports.length - a.reports.length;
      }
      return b.reports[0].createdAt.localeCompare(a.reports[0].createdAt);
    });
  }, [reports, statusTab]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            Hàng đợi xử lý báo cáo vi phạm
          </DialogTitle>
          <DialogDescription>
            Các báo cáo chờ được gom nhóm theo từng bài viết (ưu tiên bài có nhiều báo cáo nhất). Xác nhận vi phạm sẽ xóa mềm bài viết và chốt toàn bộ báo cáo của bài đó.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-muted/60 p-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusTab(tab.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                statusTab === tab.value
                  ? "bg-background font-semibold text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {reportsQuery.isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500/70" />
            Không có báo cáo nào ở trạng thái {statusTab}.
          </div>
        ) : statusTab === "PENDING" ? (
          <div className="space-y-3">
            {groupedPendingTargets.map((group) => (
              <div key={group.key} className="rounded-xl border bg-card p-4 text-xs shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[11px]">
                      {group.targetType === "QUESTION" ? "Câu hỏi" : "Câu trả lời"}
                    </Badge>
                    <Badge className="bg-rose-600 text-[11px] text-white hover:bg-rose-600">
                      {group.reports.length} báo cáo
                    </Badge>
                    <span className="text-muted-foreground">
                      Tác giả: <strong className="text-foreground">{group.targetAuthorName ?? "—"}</strong>
                    </span>
                    {group.targetDeleted && (
                      <Badge variant="destructive" className="text-[10px]">
                        Đã xóa
                      </Badge>
                    )}
                  </div>
                  {group.questionId && !group.targetDeleted && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        navigate(`/forum/${group.questionId}`);
                      }}
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                    >
                      Xem bài <ExternalLink className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <p className="mt-2 line-clamp-2 rounded-lg bg-muted/50 px-3 py-2 text-foreground">
                  {group.targetPreview}
                </p>

                <div className="mt-2.5 space-y-1.5 rounded-lg border border-rose-200/70 bg-rose-50/40 p-2.5 dark:border-rose-900/50 dark:bg-rose-950/20">
                  {group.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-rose-900 dark:text-rose-200"
                    >
                      <span>
                        <strong className="font-medium">Lý do:</strong> {rep.reason}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatReportTime(rep.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg px-3 text-xs"
                    disabled={decisionMutation.isPending}
                    onClick={() =>
                      decisionMutation.mutate({
                        targetType: group.targetType,
                        targetId: group.targetId,
                        action: "DISMISS",
                      })
                    }
                  >
                    <XCircle className="mr-1 h-3.5 w-3.5" />
                    Bác bỏ ({group.reports.length})
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-8 rounded-lg px-3 text-xs"
                    disabled={decisionMutation.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Xác nhận vi phạm, xóa mềm ${group.targetType === "QUESTION" ? "câu hỏi" : "câu trả lời"} này và chốt ${group.reports.length} báo cáo?`,
                        )
                      ) {
                        decisionMutation.mutate({
                          targetType: group.targetType,
                          targetId: group.targetId,
                          action: "RESOLVE",
                        });
                      }
                    }}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" />
                    Xác nhận vi phạm &amp; Xóa
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {reports.map((report) => (
              <div key={report.id} className="rounded-xl border bg-card p-3.5 text-xs shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[11px]">
                      {report.targetType === "QUESTION" ? "Câu hỏi" : "Câu trả lời"}
                    </Badge>
                    <span className="text-muted-foreground">
                      Tác giả: <strong className="text-foreground">{report.targetAuthorName ?? "—"}</strong>
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatReportTime(report.createdAt)}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 rounded-lg bg-muted/50 px-3 py-2 text-foreground">
                  {report.targetPreview}
                </p>
                <p className="mt-2 text-muted-foreground">
                  <strong className="text-foreground">Lý do:</strong> {report.reason}
                </p>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
