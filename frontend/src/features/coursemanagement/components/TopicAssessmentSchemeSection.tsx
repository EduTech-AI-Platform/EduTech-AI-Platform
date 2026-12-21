import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit2, Trash2, CheckCircle, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicAssessmentApi } from "../api/topic-assessment.api";
import { TopicAssessmentDialog } from "./TopicAssessmentDialog";
import type { TopicAssessmentDTO } from "../types/topic-assessment.types";

interface TopicAssessmentSchemeSectionProps {
  topicId: number;
  topicStatus?: string;
  readOnly?: boolean;
}

export function TopicAssessmentSchemeSection({
  topicId,
  topicStatus,
  readOnly = false,
}: TopicAssessmentSchemeSectionProps) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<TopicAssessmentDTO | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const isDraft = !topicStatus || topicStatus === "DRAFT";
  const canEdit = !readOnly && isDraft;

  const {
    data: assessments = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<TopicAssessmentDTO[]>({
    queryKey: ["topic-assessments", topicId],
    queryFn: () => topicAssessmentApi.getByTopicId(topicId),
    enabled: !!topicId,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => topicAssessmentApi.deleteAssessment(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["topic-assessments", topicId] });
      toast.success("Assessment scheme item deleted.");
      setDeletingId(null);
    },
    onError: (err: any) => {
      const msg = extractApiErrorMessage(err, "Failed to delete assessment item.");
      toast.error(msg);
      setDeletingId(null);
    },
  });

  const handleOpenAdd = () => {
    setEditingAssessment(null);
    setDialogOpen(true);
  };

  const handleOpenEdit = (item: TopicAssessmentDTO) => {
    if (!canEdit) return;
    setEditingAssessment(item);
    setDialogOpen(true);
  };

  const handleDelete = async (e: React.MouseEvent, id?: number) => {
    e.stopPropagation();
    if (!id) return;
    if (confirm("Are you sure you want to delete this assessment scheme item?")) {
      setDeletingId(id);
      deleteMutation.mutate(id);
    }
  };

  const totalWeight = assessments.reduce(
    (sum, item) => sum + (Number(item.weightPercent) || 0),
    0,
  );
  const isTotalValid = Math.abs(totalWeight - 100) < 0.001;

  return (
    <div className="w-full space-y-3">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-bold text-foreground tracking-tight">
            3. Assessment Scheme
          </h3>

          {/* Rule 5 Weight status badge */}
          {assessments.length > 0 && (
            <Badge
              variant="outline"
              className={`text-xs font-semibold px-2.5 py-0.5 gap-1.5 rounded-full ${
                isTotalValid
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
              }`}
            >
              {isTotalValid ? (
                <CheckCircle className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              <span>Total Weight: {totalWeight}%</span>
              {!isTotalValid && isDraft && (
                <span className="text-[10px] font-normal opacity-90">
                  (Needs 100% to Activate)
                </span>
              )}
            </Badge>
          )}
        </div>

        {canEdit && (
          <Button
            type="button"
            size="sm"
            onClick={handleOpenAdd}
            className="h-8 px-3 text-xs font-medium gap-1 bg-primary text-primary-foreground shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Assessment</span>
          </Button>
        )}
      </div>

      {/* Main Table */}
      <div className="rounded-lg border bg-card overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="h-36 flex flex-col items-center justify-center gap-2 text-muted-foreground text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Loading assessment scheme...</span>
          </div>
        ) : isError ? (
          <div className="p-6 text-center text-sm text-destructive space-y-2">
            <p>Failed to load assessment scheme.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          </div>
        ) : assessments.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground space-y-2">
            <p>No assessment scheme configured for this topic.</p>
            {canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleOpenAdd}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Configure Assessment Scheme
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-slate-50 dark:bg-slate-900/50">
              <TableRow className="border-b">
                <TableHead className="w-16 font-semibold text-foreground text-xs sm:text-sm pl-4">
                  No.
                </TableHead>
                <TableHead className="font-semibold text-foreground text-xs sm:text-sm min-w-[180px]">
                  Assessment Name
                </TableHead>
                <TableHead className="w-28 text-center font-semibold text-foreground text-xs sm:text-sm">
                  Quantity
                </TableHead>
                <TableHead className="w-36 text-center font-semibold text-foreground text-xs sm:text-sm">
                  Weighted Number
                </TableHead>
                <TableHead className="font-semibold text-foreground text-xs sm:text-sm min-w-[240px]">
                  Note
                </TableHead>
                {canEdit && (
                  <TableHead className="w-20 text-right pr-4 font-semibold text-foreground text-xs sm:text-sm">
                    Actions
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>

            <TableBody>
              {assessments.map((item, index) => {
                const displayName =
                  item.assessmentTypeName ||
                  (item.assessmentTypeCode
                    ? item.assessmentTypeCode.replace(/_/g, " ")
                    : `Assessment ${index + 1}`);

                return (
                  <TableRow
                    key={item.id ?? index}
                    className="transition-colors border-b hover:bg-muted/30"



                  >
                    {/* No. */}
                    <TableCell className="font-medium text-muted-foreground text-sm pl-4 py-3 align-top">
                      {item.orderNo ?? index + 1}
                    </TableCell>

                    {/* Assessment Name (blue text matching screenshot) */}
                    <TableCell className="align-top py-3">
                      <span className="text-foreground font-medium text-sm">
                        {displayName}
                      </span>
                    </TableCell>

                    {/* Quantity */}
                    <TableCell className="text-center text-sm font-normal text-foreground align-top py-3">
                      {item.quantity ?? 1}
                    </TableCell>

                    {/* Weighted Number */}
                    <TableCell className="text-center text-sm font-normal text-foreground align-top py-3">
                      {item.weightPercent}
                    </TableCell>

                    {/* Note with preserved line breaks */}
                    <TableCell className="text-sm font-normal text-foreground/90 whitespace-pre-line align-top py-3 leading-relaxed">
                      {item.note || "—"}
                    </TableCell>

                    {/* Actions if DRAFT */}
                    {canEdit && (
                      <TableCell className="text-right pr-4 align-top py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEdit(item);
                            }}
                            title="Edit"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                            onClick={(e) => handleDelete(e, item.id)}
                            disabled={deletingId === item.id}
                            title="Delete"
                          >
                            {deletingId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Dialog for Add / Edit */}
      {dialogOpen && (
        <TopicAssessmentDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          topicId={topicId}
          initialData={editingAssessment}
          existingAssessments={assessments}
          onSuccess={() => {
            void queryClient.invalidateQueries({ queryKey: ["topic-assessments", topicId] });
          }}
        />

      )}
    </div>
  );
}
