import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import {
  Edit3,
  Save,
  Keyboard,
  Search,
  AlertCircle,
  HelpCircle,
  RotateCcw,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import type {
  AssessmentColumnDTO,
  TraineeMarkRowDTO,
  SaveTopicMarkItem,
} from "../../../types/topic-mark.types";
import { topicMarkApi } from "../../../api/topic-mark.api";

interface TopicMarkDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classId: number;
  topicId: number;
  topicCode: string;
  column: AssessmentColumnDTO | null;
  trainees: TraineeMarkRowDTO[];
  canEditMarks?: boolean;
  onSaveSuccess?: () => void;
}

export function TopicMarkDetailModal({
  open,
  onOpenChange,
  classId,
  topicId,
  topicCode,
  column,
  trainees,
  canEditMarks = false,
  onSaveSuccess,
}: TopicMarkDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // rawDrafts stores string representation of cell values: `${enrollmentId}_${slotNo}` -> string
  const [rawDrafts, setRawDrafts] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 2D Ref matrix for keyboard grid navigation [rowIndex][slotIndex]
  const inputRefs = useRef<Array<Array<HTMLInputElement | null>>>([]);

  // Initialize draft scores from trainee props when modal opens or column changes
  useEffect(() => {
    if (open && column) {
      const initial: Record<string, string> = {};
      trainees.forEach((t) => {
        for (let i = 1; i <= column.quantity; i++) {
          const key = `${column.typeCode}_${i}`;
          const val = t.componentScores?.[key];
          initial[`${t.enrollmentId}_${i}`] =
            val !== undefined && val !== null ? val.toString() : "";
        }
      });
      setRawDrafts(initial);
      setIsEditing(false);
      setErrorMessage(null);
      setSearchQuery("");
    }
  }, [open, column, trainees]);

  const filteredTrainees = useMemo(() => {
    if (!searchQuery.trim()) return trainees;
    const q = searchQuery.toLowerCase().trim();
    return trainees.filter(
      (t) =>
        t.fullName?.toLowerCase().includes(q) ||
        t.fptAccount?.toLowerCase().includes(q) ||
        t.personalEmail?.toLowerCase().includes(q)
    );
  }, [trainees, searchQuery]);

  if (!column) return null;

  const handleScoreChange = (enrollmentId: number, slotIndex: number, val: string) => {
    const trimmed = val.trim();
    // Allow empty string or numbers 0..10 with at most 2 decimal places
    if (trimmed === "") {
      setRawDrafts((prev) => ({
        ...prev,
        [`${enrollmentId}_${slotIndex}`]: "",
      }));
      return;
    }

    if (/^\d*(\.\d{0,2})?$/.test(trimmed)) {
      const num = parseFloat(trimmed);
      if (!isNaN(num) && num >= 0 && num <= 10) {
        setRawDrafts((prev) => ({
          ...prev,
          [`${enrollmentId}_${slotIndex}`]: trimmed,
        }));
      }
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    slotIndex: number
  ) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      // Move focus down to next trainee
      if (rowIndex + 1 < filteredTrainees.length) {
        inputRefs.current[rowIndex + 1]?.[slotIndex]?.focus();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      // Move focus up to previous trainee
      if (rowIndex - 1 >= 0) {
        inputRefs.current[rowIndex - 1]?.[slotIndex]?.focus();
      }
    } else if (e.key === "ArrowRight") {
      const target = e.currentTarget;
      if (target.selectionStart === target.value.length && slotIndex + 1 < column.quantity) {
        e.preventDefault();
        inputRefs.current[rowIndex]?.[slotIndex + 1]?.focus();
      }
    } else if (e.key === "ArrowLeft") {
      const target = e.currentTarget;
      if (target.selectionStart === 0 && slotIndex - 1 >= 0) {
        e.preventDefault();
        inputRefs.current[rowIndex]?.[slotIndex - 1]?.focus();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleDiscard();
    }
  };

  const handleDiscard = () => {
    const initial: Record<string, string> = {};
    trainees.forEach((t) => {
      for (let i = 1; i <= column.quantity; i++) {
        const key = `${column.typeCode}_${i}`;
        const val = t.componentScores?.[key];
        initial[`${t.enrollmentId}_${i}`] =
          val !== undefined && val !== null ? val.toString() : "";
      }
    });
    setRawDrafts(initial);
    setIsEditing(false);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const changedItems: SaveTopicMarkItem[] = [];

      // Check modified cells only for editable trainees
      trainees.forEach((t) => {
        if (!t.editable) return;

        for (let i = 1; i <= column.quantity; i++) {
          const raw = rawDrafts[`${t.enrollmentId}_${i}`]?.trim() ?? "";
          const draftVal = raw === "" ? null : parseFloat(raw);
          const originalVal = t.componentScores?.[`${column.typeCode}_${i}`] ?? null;

          const isDifferent =
            (draftVal === null && originalVal !== null) ||
            (draftVal !== null && originalVal === null) ||
            (draftVal !== null && originalVal !== null && Math.abs(draftVal - originalVal) > 0.001);

          if (isDifferent) {
            changedItems.push({
              enrollmentId: t.enrollmentId,
              topicAssessmentId: column.topicAssessmentId,
              slotNo: i,
              score: draftVal,
            });
          }
        }
      });

      if (changedItems.length === 0) {
        setIsEditing(false);
        setIsSaving(false);
        return;
      }

      await topicMarkApi.saveTopicMarks(classId, topicId, changedItems);
      toast.success(`Successfully saved marks for ${changedItems.length} slot(s).`);
      setIsEditing(false);
      onSaveSuccess?.();
      onOpenChange(false);
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, "Failed to save marks. Please try again.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  // Helper to compute live average for row
  const computeRowAvg = (enrollmentId: number) => {
    let sum = 0;
    let count = 0;
    for (let i = 1; i <= column.quantity; i++) {
      const raw = rawDrafts[`${enrollmentId}_${i}`]?.trim();
      if (raw !== undefined && raw !== "") {
        const num = parseFloat(raw);
        if (!isNaN(num)) {
          sum += num;
          count++;
        }
      }
    }
    if (count === 0) return null;
    return Math.round((sum / count) * 100) / 100;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-4xl md:max-w-5xl lg:max-w-6xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Header */}
        <DialogHeader className="p-6 pb-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-slate-50 to-white dark:from-slate-900 dark:to-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className="font-mono text-xs px-2.5 py-0.5 border-orange-200 text-orange-600 bg-orange-50 dark:bg-orange-950/30 dark:border-orange-800 dark:text-orange-400"
                >
                  {topicCode}
                </Badge>
                <DialogTitle className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {column.typeName} Mark Detail
                </DialogTitle>
                {isEditing ? (
                  <Badge className="bg-amber-500 hover:bg-amber-600 text-white animate-pulse">
                    Editing Mode
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    Read Mode
                  </Badge>
                )}
              </div>
              <DialogDescription className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Assessment Weight:{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {column.weightPercent}%
                </span>{" "}
                · Items / Attempts:{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {column.quantity}
                </span>
              </DialogDescription>
            </div>

            {/* Top action button */}
            {!isEditing && canEditMarks && (
              <Button
                id="btn-edit-mark-detail"
                onClick={() => setIsEditing(true)}
                className="gap-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-md shadow-orange-500/20"
              >
                <Edit3 className="w-4 h-4" />
                Edit Marks
              </Button>
            )}
          </div>

          {/* Quick search & notification banner */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search trainee name or account..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs rounded-lg border-slate-200 dark:border-slate-800"
              />
            </div>

            {isEditing && (
              <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900/50">
                <Keyboard className="w-4 h-4" />
                <span>
                  Press <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border rounded font-mono text-[10px]">Enter</kbd> to move down, <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border rounded font-mono text-[10px]">Arrows</kbd> to navigate
                </span>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="mt-3 p-3 rounded-xl text-xs flex items-center gap-2 border bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}
        </DialogHeader>

        {/* Scrollable Table Area */}
        <div className="flex-1 overflow-auto p-6 pt-2">
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-4 min-w-[160px]">Full Name</th>
                  <th className="py-3 px-4 min-w-[120px]">Account</th>
                  <th className="py-3 px-3 min-w-[100px] text-center">Status</th>
                  {Array.from({ length: column.quantity }).map((_, idx) => (
                    <th
                      key={idx}
                      className="py-3 px-3 text-center min-w-[100px] border-l border-slate-200 dark:border-slate-800"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {column.typeName}_{idx + 1}
                      </span>
                    </th>
                  ))}
                  <th className="py-3 px-3 text-center min-w-[100px] bg-slate-100/70 dark:bg-slate-800/90 border-l border-slate-200 dark:border-slate-800 font-bold text-slate-900 dark:text-slate-100">
                    Average
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-900">
                {filteredTrainees.map((trainee, rowIdx) => {
                  const avg = computeRowAvg(trainee.enrollmentId);
                  const isFail = avg !== null && avg < 6.0;

                  return (
                    <tr
                      key={trainee.enrollmentId}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        !trainee.editable ? "bg-slate-100/40 dark:bg-slate-800/20 text-muted-foreground" : ""
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center text-slate-400 font-mono">
                        {rowIdx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                        <div className="flex items-center gap-1.5">
                          {!trainee.editable && <Lock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
                          <span>{trainee.fullName}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        {trainee.fptAccount || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge
                          variant={trainee.editable ? "outline" : "secondary"}
                          className={`text-[10px] ${
                            !trainee.editable ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400" : ""
                          }`}
                        >
                          {trainee.enrollmentStatus || trainee.status || "ACTIVE"}
                        </Badge>
                      </td>

                      {/* Slot Score Cells */}
                      {Array.from({ length: column.quantity }).map((_, slotIdx) => {
                        const slotNum = slotIdx + 1;
                        const scoreStr = rawDrafts[`${trainee.enrollmentId}_${slotNum}`] ?? "";

                        return (
                          <td
                            key={slotIdx}
                            className="py-1 px-2 text-center border-l border-slate-100 dark:border-slate-800/80"
                          >
                            {isEditing ? (
                              <input
                                ref={(el) => {
                                  if (!inputRefs.current[rowIdx]) {
                                    inputRefs.current[rowIdx] = [];
                                  }
                                  inputRefs.current[rowIdx][slotIdx] = el;
                                }}
                                type="text"
                                inputMode="decimal"
                                disabled={!trainee.editable || isSaving}
                                placeholder={!trainee.editable ? "Locked" : "-"}
                                value={scoreStr}
                                onChange={(e) =>
                                  handleScoreChange(trainee.enrollmentId, slotNum, e.target.value)
                                }
                                onKeyDown={(e) => handleKeyDown(e, rowIdx, slotIdx)}
                                className={`w-20 mx-auto px-2 py-1 text-center font-mono font-medium text-xs rounded-md border shadow-2xs ${
                                  !trainee.editable
                                    ? "bg-slate-100 dark:bg-slate-800 text-muted-foreground border-slate-200 dark:border-slate-700 cursor-not-allowed"
                                    : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                                }`}
                              />
                            ) : (
                              <span
                                className={`inline-block font-mono font-semibold px-2.5 py-0.5 rounded-md text-xs ${
                                  scoreStr === ""
                                    ? "text-slate-300 dark:text-slate-600"
                                    : parseFloat(scoreStr) < 6.0
                                    ? "text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40"
                                    : "text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800"
                                }`}
                              >
                                {scoreStr !== "" ? parseFloat(scoreStr).toFixed(2) : "-"}
                              </span>
                            )}
                          </td>
                        );
                      })}

                      {/* Component Average */}
                      <td className="py-2.5 px-3 text-center border-l border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 font-bold font-mono">
                        {avg !== null ? (
                          <span
                            className={
                              isFail
                                ? "text-red-600 dark:text-red-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }
                          >
                            {avg.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <DialogFooter className="p-4 px-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <HelpCircle className="w-4 h-4 text-slate-400" />
            <span>Scores must range between 0.00 and 10.00 (max 2 decimals). Empty cell clears mark.</span>
          </div>

          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <Button
                  id="btn-discard-mark-change"
                  variant="outline"
                  onClick={handleDiscard}
                  disabled={isSaving}
                  className="gap-1.5 text-xs rounded-xl"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Discard Change
                </Button>
                <Button
                  id="btn-save-mark-detail"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md shadow-emerald-600/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? "Saving..." : "Save Marks"}
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="text-xs rounded-xl"
              >
                Close
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
