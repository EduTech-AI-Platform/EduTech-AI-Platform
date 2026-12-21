import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Calendar,
  ExternalLink,
  GraduationCap,
  History,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { traineeApi, traineeQueryKeys } from "@/features/coursemanagement/api/trainee.api";
import type { TrainingHistoryItem } from "@/features/coursemanagement/types/trainee.types";

interface Props {
  traineeId: number;
}

const historyStatusStyles: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300",
  ENROLLED: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300",
  DEFERRED: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300",
  DROPPED_OUT: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-300",
  PASSED: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-300",
  FAILED: "bg-destructive/10 text-destructive border-destructive/30",
  REJECTED: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-300",
  TRANSFERRED: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border-purple-300",
};

export function TraineeTrainingHistoryTab({ traineeId }: Props) {
  const { data: historyList, isLoading, isError, refetch } = useQuery({
    queryKey: traineeQueryKeys.history(traineeId),
    queryFn: () => traineeApi.getTraineeTrainingHistory(traineeId),
    enabled: !!traineeId,
  });

  const records: TrainingHistoryItem[] = historyList || [];

  return (
    <Card>
      <CardHeader className="border-b pb-3 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            <span>Class Training History</span>
          </CardTitle>
          <CardDescription>
            Chronological record of all training classes this trainee has enrolled in, completed, or transferred.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()} className="h-8">
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="flex items-center justify-center p-12 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
            Loading training history...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-destructive text-sm">
            Failed to load training history records.{" "}
            <Button variant="link" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : records.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-sm">
            <GraduationCap className="h-10 w-10 mx-auto mb-2 text-muted-foreground/50" />
            No training class history recorded for this trainee yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 border-b text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-center w-12">#</th>
                  <th className="px-4 py-3">Class Code</th>
                  <th className="px-4 py-3">Class Name</th>
                  <th className="px-4 py-3">Enrolled Date</th>
                  <th className="px-4 py-3">Ended Date</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3">Reason / Remarks</th>
                  <th className="px-4 py-3 text-center w-20">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((row, idx) => (
                  <tr key={row.enrollmentId || row.id || idx} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 text-center text-muted-foreground text-xs">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-primary">
                      {row.trainingClassCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {row.trainingClassName || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        <span>{row.enrolledDate || "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.endedDate ? (
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          <span>{row.endedDate}</span>
                        </div>
                      ) : (
                        <span className="text-emerald-600 font-medium">Ongoing</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variant="outline"
                        className={`text-xs font-semibold border ${
                          historyStatusStyles[row.status] || ""
                        }`}
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-xs truncate">
                      {row.statusReason || row.note || "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {row.trainingClassId ? (
                        <Button variant="ghost" size="sm" asChild className="h-7 px-2">
                          <Link
                            to={`/classes/${row.trainingClassId}/detail`}
                            className="flex items-center gap-1 text-xs text-primary"
                          >
                            <span>Class</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </Button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
