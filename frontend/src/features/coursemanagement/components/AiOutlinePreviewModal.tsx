import { useState, useRef, useMemo } from "react";
import {
  Sparkles,
  Loader2,
  AlertTriangle,
  ChevronDown,
  Check,
  RefreshCw,
  Clock,
  BookOpen,
  Calendar,
  Layers,
  XCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Badge } from "@/shared/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import { toast } from "sonner";
import { topicOutlineAiApi } from "../api/topic-outline-ai.api";
import type {
  TopicOutlineChapterPreviewDTO,
  TopicOutlinePreviewResponse,
} from "../types/topic-outline-ai.types";

interface AiOutlinePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicId: number;
  topicCode?: string;
  topicName?: string;
  onSuccess: () => void;
}

const CHIP_SUGGESTIONS = [
  "Focus on practice",
  "Online format",
  "Many exercises and workshops",
];

export function AiOutlinePreviewModal({
  open,
  onOpenChange,
  topicId,
  topicCode,
  topicName,
  onSuccess,
}: AiOutlinePreviewModalProps) {
  const [specialRequest, setSpecialRequest] = useState("");
  const [targetTotalMinutes, setTargetTotalMinutes] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [previewData, setPreviewData] = useState<TopicOutlinePreviewResponse | null>(null);
  const [selectedChapterIndices, setSelectedChapterIndices] = useState<Set<number>>(new Set());
  const [openChapterAccordion, setOpenChapterAccordion] = useState<Record<number, boolean>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const abortControllerRef = useRef<AbortController | null>(null);

  const handleChipClick = (suggestion: string) => {
    if (!specialRequest.trim()) {
      setSpecialRequest(suggestion);
    } else if (!specialRequest.includes(suggestion)) {
      setSpecialRequest((prev) => `${prev.trim()}, ${suggestion}`);
    }
  };

  const handleCancelGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    toast.info("AI Outline generation cancelled.");
  };

  const handleGeneratePreview = async () => {
    setErrorMessage(null);
    setFieldErrors({});
    setIsGenerating(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const minutesNum = targetTotalMinutes.trim() ? Number.parseInt(targetTotalMinutes, 10) : null;
      const res = await topicOutlineAiApi.preview(
        topicId,
        {
          specialRequest: specialRequest.trim() || undefined,
          targetTotalMinutes: minutesNum && !Number.isNaN(minutesNum) ? minutesNum : undefined,
        },
        controller.signal,
      );

      setPreviewData(res);
      // Default all chapters to selected
      const initialSelected = new Set<number>();
      const initialOpen: Record<number, boolean> = {};
      (res.chapters || []).forEach((_, idx) => {
        initialSelected.add(idx);
        initialOpen[idx] = true; // start expanded for convenience
      });
      setSelectedChapterIndices(initialSelected);
      setOpenChapterAccordion(initialOpen);
      toast.success("AI Outline Preview generated successfully!");
    } catch (err: any) {
      if (err.name === "CanceledError" || err.code === "ERR_CANCELED") {
        return;
      }
      handleApiError(err);
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleApply = async () => {
    if (!previewData || selectedChapterIndices.size === 0) return;

    setErrorMessage(null);
    setFieldErrors({});
    setIsApplying(true);

    const chaptersToApply: TopicOutlineChapterPreviewDTO[] = previewData.chapters.filter(
      (_, idx) => selectedChapterIndices.has(idx),
    );

    try {
      await topicOutlineAiApi.apply(topicId, { chapters: chaptersToApply });
      toast.success("AI Outline applied successfully to topic!");
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      handleApiError(err);
    } finally {
      setIsApplying(false);
    }
  };

  const handleApiError = (err: any) => {
    const status = err.response?.status;
    const data = err.response?.data;

    if (status === 409) {
      setErrorMessage(
        data?.message || "Topic is no longer in DRAFT status. Only DRAFT topics can be modified.",
      );
    } else if (status === 422) {
      setErrorMessage(data?.message || "Outline validation failed. Please review errors below.");
      if (data?.errors && typeof data.errors === "object") {
        setFieldErrors(data.errors);
      }
    } else if (status === 502 || status === 503) {
      setErrorMessage(
        data?.message || "AI service is temporarily unavailable or returned invalid data. Please try again.",
      );
    } else if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
      setErrorMessage("AI generation timed out after 90 seconds. Please try again or refine your request.");
    } else {
      setErrorMessage(data?.message || err.message || "An unexpected error occurred. Please try again.");
    }
  };

  const toggleChapterSelection = (idx: number) => {
    setSelectedChapterIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const toggleAllChapters = () => {
    if (!previewData) return;
    if (selectedChapterIndices.size === previewData.chapters.length) {
      setSelectedChapterIndices(new Set());
    } else {
      setSelectedChapterIndices(new Set(previewData.chapters.map((_, i) => i)));
    }
  };

  // Dynamically calculate totals based on selected chapters
  const selectedStats = useMemo(() => {
    if (!previewData) {
      return { totalDuration: 0, chapterCount: 0, sessionCount: 0, activityCount: 0 };
    }
    let duration = 0;
    let sessions = 0;
    let activities = 0;

    previewData.chapters.forEach((ch, idx) => {
      if (selectedChapterIndices.has(idx)) {
        sessions += ch.sessions?.length || 0;
        ch.sessions?.forEach((s) => {
          activities += s.activities?.length || 0;
          s.activities?.forEach((a) => {
            duration += a.durationMinutes || 0;
          });
        });
      }
    });

    return {
      totalDuration: duration,
      chapterCount: selectedChapterIndices.size,
      sessionCount: sessions,
      activityCount: activities,
    };
  }, [previewData, selectedChapterIndices]);

  const handleModalClose = (nextOpen: boolean) => {
    if (!nextOpen && isGenerating) {
      handleCancelGeneration();
    }
    if (!nextOpen) {
      setErrorMessage(null);
      setFieldErrors({});
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleModalClose}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">AI Outline Preview</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Generate and preview learning chapters, sessions, and activities for{" "}
                <span className="font-semibold text-foreground">
                  {topicCode ? `${topicCode} - ` : ""}
                  {topicName || "Topic"}
                </span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-start gap-2.5"
            >
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs sm:text-sm">
                <p className="font-semibold">{errorMessage}</p>
                {Object.keys(fieldErrors).length > 0 && (
                  <ul className="list-disc pl-4 mt-1.5 space-y-0.5 text-xs">
                    {Object.entries(fieldErrors).map(([field, errs]) => (
                      <li key={field}>
                        <span className="font-medium">{field}:</span> {errs.join(", ")}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Generator Input Section */}
          <div className="space-y-3 bg-muted/30 p-4 rounded-xl border">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="specialRequest"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Special Request (Optional)
                </label>
                <span className="text-[11px] text-muted-foreground">
                  {specialRequest.length}/1000 characters
                </span>
              </div>
              <Textarea
                id="specialRequest"
                placeholder="e.g., Focus on hands-on practice, include plenty of micro-labs, emphasize REST API security..."
                value={specialRequest}
                onChange={(e) => setSpecialRequest(e.target.value.slice(0, 1000))}
                disabled={isGenerating || isApplying}
                className="text-xs sm:text-sm resize-none h-20 bg-background"
              />
            </div>

            {/* Quick chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-xs text-muted-foreground mr-1">Suggestions:</span>
              {CHIP_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  disabled={isGenerating || isApplying}
                  className="px-2.5 py-1 text-xs rounded-full border border-border bg-background hover:bg-muted text-foreground transition-colors disabled:opacity-50"
                >
                  + {chip}
                </button>
              ))}
            </div>

            {/* Target total duration */}
            <div className="flex items-center gap-3 pt-1">
              <label
                htmlFor="targetMinutes"
                className="text-xs font-medium text-muted-foreground whitespace-nowrap"
              >
                Target Total Duration (minutes, optional):
              </label>
              <input
                id="targetMinutes"
                type="number"
                min="30"
                max="2400"
                placeholder="e.g. 180"
                value={targetTotalMinutes}
                onChange={(e) => setTargetTotalMinutes(e.target.value)}
                disabled={isGenerating || isApplying}
                className="w-28 px-2.5 py-1 text-xs sm:text-sm rounded-md border border-input bg-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            {/* Action Bar for Generation */}
            <div className="flex items-center justify-between pt-2 border-t border-border/50">
              <p className="text-[11px] text-muted-foreground">
                Preview is stateless and does not affect database until applied.
              </p>
              <div className="flex items-center gap-2">
                {isGenerating && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelGeneration}
                    className="text-destructive hover:bg-destructive/10 text-xs h-8"
                  >
                    Cancel Request
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={handleGeneratePreview}
                  disabled={isGenerating || isApplying}
                  size="sm"
                  className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-8 shadow-sm"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      {previewData ? "Regenerate Preview" : "Generate Preview"}
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Warnings Banner */}
          {previewData?.warnings && previewData.warnings.length > 0 && (
            <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                <span>AI Normalization Warnings ({previewData.warnings.length})</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {previewData.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Preview Results Section */}
          {previewData && (
            <div className="space-y-4">
              {/* Summary Stats Card */}
              <div className="p-4 rounded-xl border bg-card shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">Generated Outline</h3>
                    <Badge variant="outline" className="text-[11px] bg-indigo-50/50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300">
                      Preview Only
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Check or uncheck chapters to customize what will be added to the topic outline.
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-medium text-foreground bg-muted/40 px-3 py-1.5 rounded-lg border">
                  <div className="flex items-center gap-1" title="Selected Chapters">
                    <BookOpen className="h-3.5 w-3.5 text-primary" />
                    <span>{selectedStats.chapterCount} Ch</span>
                  </div>
                  <span className="text-muted-foreground/40">|</span>
                  <div className="flex items-center gap-1" title="Selected Sessions">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    <span>{selectedStats.sessionCount} Sess</span>
                  </div>
                  <span className="text-muted-foreground/40">|</span>
                  <div className="flex items-center gap-1" title="Selected Activities">
                    <Layers className="h-3.5 w-3.5 text-primary" />
                    <span>{selectedStats.activityCount} Act</span>
                  </div>
                  <span className="text-muted-foreground/40">|</span>
                  <div className="flex items-center gap-1" title="Selected Total Duration">
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    <span>
                      {selectedStats.totalDuration}m (
                      {(selectedStats.totalDuration / 60).toFixed(1).replace(/\.0$/, "")}h)
                    </span>
                  </div>
                </div>
              </div>

              {/* Select All Toggle */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="selectAllChapters"
                    checked={
                      selectedChapterIndices.size === previewData.chapters.length &&
                      previewData.chapters.length > 0
                    }
                    onCheckedChange={toggleAllChapters}
                  />
                  <label
                    htmlFor="selectAllChapters"
                    className="text-xs font-medium cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    Select All ({selectedChapterIndices.size}/{previewData.chapters.length} chapters selected)
                  </label>
                </div>
              </div>

              {/* Chapters List */}
              <div className="space-y-3">
                {previewData.chapters.map((chapter, chIdx) => {
                  const isChecked = selectedChapterIndices.has(chIdx);
                  const isOpen = !!openChapterAccordion[chIdx];
                  const chDuration = (chapter.sessions || []).reduce(
                    (acc, s) =>
                      acc +
                      (s.activities || []).reduce((aAcc, a) => aAcc + (a.durationMinutes || 0), 0),
                    0,
                  );

                  return (
                    <Collapsible
                      key={chIdx}
                      open={isOpen}
                      onOpenChange={(open) =>
                        setOpenChapterAccordion((prev) => ({ ...prev, [chIdx]: open }))
                      }
                      className={`border rounded-xl bg-card transition-all overflow-hidden ${
                        isChecked ? "border-border shadow-xs" : "opacity-60 border-dashed"
                      }`}
                    >
                      {/* Chapter Header */}
                      <div className="flex items-center justify-between px-4 py-3 bg-muted/20 border-b border-border/40 gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Checkbox
                            id={`ch-checkbox-${chIdx}`}
                            checked={isChecked}
                            onCheckedChange={() => toggleChapterSelection(chIdx)}
                            aria-label={`Include chapter ${chapter.name}`}
                          />
                          <CollapsibleTrigger asChild>
                            <button
                              type="button"
                              className="flex items-center gap-2 flex-1 text-left min-w-0 focus:outline-none"
                            >
                              <ChevronDown
                                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 shrink-0 ${
                                  isOpen ? "" : "-rotate-90"
                                }`}
                              />
                              <span className="font-semibold text-sm text-foreground truncate">
                                {chapter.name}
                              </span>
                            </button>
                          </CollapsibleTrigger>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                          <span>{chapter.sessions?.length || 0} sessions</span>
                          <span>·</span>
                          <span>{chDuration} min</span>
                        </div>
                      </div>

                      {/* Chapter Content: Sessions & Activities */}
                      <CollapsibleContent className="p-4 space-y-3 bg-card">
                        {(chapter.sessions || []).map((session, sIdx) => {
                          const sDuration = (session.activities || []).reduce(
                            (acc, a) => acc + (a.durationMinutes || 0),
                            0,
                          );

                          return (
                            <div
                              key={sIdx}
                              className="border rounded-lg p-3 bg-muted/10 space-y-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between border-b pb-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Badge variant="outline" className="font-medium text-[11px]">
                                    Session {sIdx + 1}
                                  </Badge>
                                  <span className="font-semibold text-foreground truncate">
                                    {session.content}
                                  </span>
                                </div>
                                <span className="text-muted-foreground shrink-0">{sDuration} min</span>
                              </div>

                              {session.note && (
                                <p className="text-[11px] text-muted-foreground italic bg-muted/20 p-2 rounded">
                                  Guidance: {session.note}
                                </p>
                              )}

                              {/* Activities in Session */}
                              <div className="space-y-1.5 pt-1">
                                {(session.activities || []).map((activity, aIdx) => (
                                  <div
                                    key={aIdx}
                                    className="p-2.5 rounded-md bg-background border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                  >
                                    <div className="space-y-0.5 min-w-0 flex-1">
                                      <p className="font-medium text-foreground text-xs">
                                        {aIdx + 1}. {activity.content}
                                      </p>
                                      {activity.learningObjectives && (
                                        <p className="text-[11px] text-muted-foreground">
                                          Obj: {activity.learningObjectives}
                                        </p>
                                      )}
                                      {activity.materialsNote && (
                                        <p className="text-[11px] text-muted-foreground/80">
                                          Materials: {activity.materialsNote}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <Badge variant="secondary" className="text-[10px] uppercase">
                                        {activity.deliveryTypeCode}
                                      </Badge>
                                      <Badge variant="outline" className="text-[10px] uppercase">
                                        {activity.trainingFormatCode}
                                      </Badge>
                                      <span className="text-[11px] font-medium text-muted-foreground min-w-12 text-right">
                                        {activity.durationMinutes} min
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </CollapsibleContent>
                    </Collapsible>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <DialogFooter className="px-6 py-3.5 border-t bg-muted/20 flex items-center justify-between sm:justify-between w-full">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleModalClose(false)}
            disabled={isApplying}
            size="sm"
          >
            Cancel
          </Button>

          <div className="flex items-center gap-2">
            {previewData && (
              <Button
                type="button"
                variant="outline"
                onClick={handleGeneratePreview}
                disabled={isGenerating || isApplying}
                size="sm"
                className="gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? "animate-spin" : ""}`} />
                Regenerate
              </Button>
            )}

            <Button
              type="button"
              onClick={handleApply}
              disabled={
                !previewData ||
                selectedChapterIndices.size === 0 ||
                isGenerating ||
                isApplying
              }
              size="sm"
              className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm font-semibold"
            >
              {isApplying ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Applying to Outline...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Apply Preview ({selectedStats.chapterCount} {selectedStats.chapterCount === 1 ? "Chapter" : "Chapters"})
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

