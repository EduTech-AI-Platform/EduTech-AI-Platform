import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  GripVertical,
  Info,
  Loader2,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Badge } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/shared/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { calendarApi, calendarQueryKeys } from "../../api/calendar.api";
import { topicApi } from "../../api/topic.api";
import dayjs from "dayjs";
import {
  calculateWeightedMinutes,
  calculateWorkingDays,
  formatWeightedDuration,
} from "../../utils/milestone-weight.utils";
import type {
  CalendarActivateRequest,
  CalendarActivationPreviewResponse,
  CheckpointType,
  ClassMilestoneRequest,
  ClassMilestoneTopicRequest,
} from "../../types/calendar.types";

interface Props {
  open: boolean;
  versionId?: number;
  versionName?: string;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (payload: CalendarActivateRequest) => void;
}

export function ActivateCalendarWizardModal({
  open,
  versionId,
  versionName,
  pending = false,
  onOpenChange,
  onConfirm,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);

  // Form State
  const [milestones, setMilestones] = useState<ClassMilestoneRequest[]>([]);
  const [reflectToTrainees, setReflectToTrainees] = useState(true);
  const [acknowledgeStaleBase, setAcknowledgeStaleBase] = useState(false);
  const [reason, setReason] = useState("");

  // Drag and drop state for topics reordering
  const [draggedTopic, setDraggedTopic] = useState<{
    mIndex: number;
    tIndex: number;
  } | null>(null);
  const [dragOverTopic, setDragOverTopic] = useState<{
    mIndex: number;
    tIndex: number;
  } | null>(null);

  // Validation Error Modal State (Popup Dialog)
  const [validationError, setValidationError] = useState<{
    title: string;
    message: string;
    milestoneIndex?: number;
    milestoneName?: string;
    canAutoSort?: boolean;
  } | null>(null);

  // Query Preview Data from Backend
  const {
    data: preview,
    isLoading: isPreviewLoading,
    isError: isPreviewError,
    error: previewError,
  } = useQuery<CalendarActivationPreviewResponse>({
    queryKey: calendarQueryKeys.activationPreview(versionId || 0),
    queryFn: () => calendarApi.getActivationPreview(versionId!),
    enabled: Boolean(open && versionId),
  });

  // Query available topics from API for lookup/dropdown
  const { data: topicsData } = useQuery({
    queryKey: ["topics", "milestone-lookup"],
    queryFn: () => topicApi.getPage({ page: 0, size: 200, sort: "name,asc" }),
    enabled: Boolean(open),
  });

  // Aggregated options combining API topics, preview syllabus topics, and current milestones
  const availableTopicOptions = useMemo(() => {
    const map = new Map<
      string,
      { code: string; name: string; version: string; passingScore?: number }
    >();

    // 1. From System Topics API
    if (topicsData?.content && Array.isArray(topicsData.content)) {
      topicsData.content.forEach((item) => {
        const code = item.code || "";
        const version = item.version || "1.0";
        if (code) {
          const key = `${code}___${version}`;
          map.set(key, {
            code,
            name: item.name || code,
            version,
            passingScore: item.passingScore,
          });
        }
      });
    }

    // 2. From initial preview milestones (ensuring any existing class syllabus topics are covered)
    if (preview?.milestones && Array.isArray(preview.milestones)) {
      preview.milestones.forEach((m) => {
        (m.topics || []).forEach((t) => {
          if (t.blockType === "EVENT") return;
          if (t.topicCode) {
            const key = `${t.topicCode}___${t.topicVersion || "1.0"}`;
            if (!map.has(key)) {
              map.set(key, {
                code: t.topicCode,
                name: t.topicName || t.topicCode,
                version: t.topicVersion || "1.0",
                passingScore: t.passingScore,
              });
            }
          }
        });
      });
    }

    // 3. From current milestones state
    milestones.forEach((m) => {
      (m.topics || []).forEach((t) => {
        if (t.blockType === "EVENT") return;
        if (t.topicCode) {
          const key = `${t.topicCode}___${t.topicVersion || "1.0"}`;
          if (!map.has(key)) {
            map.set(key, {
              code: t.topicCode,
              name: t.topicName || t.topicCode,
              version: t.topicVersion || "1.0",
              passingScore: t.passingScore,
            });
          }
        }
      });
    });

    return Array.from(map.entries()).map(([key, val]) => ({
      key,
      ...val,
    }));
  }, [topicsData?.content, preview?.milestones, milestones]);

  // Sync state when preview data is loaded
  useEffect(() => {
    if (preview && preview.milestones) {
      const initialMilestones: ClassMilestoneRequest[] = preview.milestones.map(
        (m) => ({
          id: m.id,
          milestoneKey: m.milestoneKey,
          name: m.name,
          startDate: m.startDate,
          endDate: m.endDate,
          checkpointType: m.checkpointType || "STANDARD",
          salaryPaid: Boolean(m.salaryPaid),
          orderIndex: m.orderIndex,
          topics: (m.topics || []).map((t) => {
            const isEvent = t.blockType === "EVENT";
            const sDate = t.startDate || m.startDate;
            const eDate = t.endDate || m.endDate;
            const calculatedMinutes = isEvent ? 0 : calculateWeightedMinutes(sDate, eDate);
            const finalWeighted = isEvent
              ? 0
              :
              t.weightedNumber &&
              t.weightedNumber > 0 &&
              (t.weightedNumber !== 480 || calculatedMinutes === 480)
                ? t.weightedNumber
                : calculatedMinutes;
            return {
              id: t.id,
              topicCode: t.topicCode,
              topicName: t.topicName,
              topicVersion: t.topicVersion || "1.0",
              startDate: sDate,
              endDate: eDate,
              maxScore: isEvent ? 0 : (t.maxScore ?? 10),
              passingScore: isEvent ? 0 : (t.passingScore ?? 6),
              weightedNumber: finalWeighted,
              calendarBlockId: t.calendarBlockId,
              blockType: t.blockType || (isEvent ? "EVENT" : "TOPIC"),
              flag: t.flag || "NONE",
            };
          }),
        }),
      );
      setMilestones(initialMilestones);
      setAcknowledgeStaleBase(false);
      setReason("");
      setReflectToTrainees(true);
      setStep(1);
    }
  }, [preview]);

  const handleClose = () => {
    if (!pending) {
      setStep(1);
      onOpenChange(false);
    }
  };

  // --- Handlers for Step 1 (Milestones & Topics) ---
  const handleAddMilestone = () => {
    const today = new Date().toISOString().slice(0, 10);
    const orderIndex = milestones.length + 1;
    const newM: ClassMilestoneRequest = {
      milestoneKey: `NEW_${Date.now()}`,
      name: `Milestone ${orderIndex}`,
      startDate: today,
      endDate: today,
      checkpointType: "STANDARD",
      salaryPaid: false,
      orderIndex,
      topics: [],
    };
    setMilestones([...milestones, newM]);
  };

  const handleDeleteMilestone = (mIndex: number) => {
    const target = milestones[mIndex];
    if (target.salaryPaid) {
      toast.error("Cannot delete a milestone with Salary Paid = Yes.");
      return;
    }
    const updated = milestones.filter((_, idx) => idx !== mIndex);
    setMilestones(updated);
  };

  const handleMilestoneFieldChange = <K extends keyof ClassMilestoneRequest>(
    mIndex: number,
    field: K,
    value: ClassMilestoneRequest[K],
  ) => {
    const target = milestones[mIndex];
    if (target.salaryPaid && (field === "startDate" || field === "endDate")) {
      toast.error("Cannot modify dates of a salary-paid milestone.");
      return;
    }
    const updated = [...milestones];
    updated[mIndex] = { ...updated[mIndex], [field]: value };
    setMilestones(updated);
  };

  const handleAddTopic = (mIndex: number) => {
    const m = milestones[mIndex];
    const prevTopics = m.topics || [];
    const lastTopic =
      prevTopics.length > 0 ? prevTopics[prevTopics.length - 1] : null;

    let initStart = m.startDate;
    let initEnd = m.endDate;

    if (lastTopic?.endDate) {
      const nextDay = dayjs(lastTopic.endDate).add(1, "day");
      // Skip weekends (Saturday, Sunday)
      const nextWorking =
        nextDay.day() === 6
          ? nextDay.add(2, "day").format("YYYY-MM-DD")
          : nextDay.day() === 0
            ? nextDay.add(1, "day").format("YYYY-MM-DD")
            : nextDay.format("YYYY-MM-DD");
      initStart = nextWorking;
      initEnd = nextWorking;
    }

    const newTopic: ClassMilestoneTopicRequest = {
      topicCode: "",
      topicName: "",
      topicVersion: "1.0",
      startDate: initStart,
      endDate: initEnd,
      maxScore: 10,
      passingScore: 6,
      weightedNumber: 480,
      flag: "NEW",
    };
    const updated = [...milestones];
    updated[mIndex] = {
      ...m,
      topics: [...prevTopics, newTopic],
    };
    setMilestones(updated);
  };

  const handleSelectTopic = (
    mIndex: number,
    tIndex: number,
    compoundKey: string,
  ) => {
    const selected = availableTopicOptions.find(
      (opt) => opt.key === compoundKey,
    );
    if (!selected) return;

    const updated = [...milestones];
    const m = updated[mIndex];
    const currentTopic = m.topics[tIndex];

    const targetTopic: ClassMilestoneTopicRequest = {
      ...currentTopic,
      topicCode: selected.code,
      topicName: selected.name,
      topicVersion: selected.version || "1.0",
      passingScore: selected.passingScore ?? currentTopic.passingScore ?? 6,
      flag: currentTopic.flag || "NEW",
    };

    const newTopics = [...m.topics];
    newTopics[tIndex] = targetTopic;
    updated[mIndex] = { ...m, topics: newTopics };
    setMilestones(updated);
  };

  const handleDeleteTopic = (mIndex: number, tIndex: number) => {
    const updated = [...milestones];
    const m = updated[mIndex];
    const newTopics = m.topics.filter((_, idx) => idx !== tIndex);
    updated[mIndex] = { ...m, topics: newTopics };
    setMilestones(updated);
  };

  const handleMoveTopic = (
    mIndex: number,
    fromIndex: number,
    direction: "UP" | "DOWN",
  ) => {
    const toIndex = direction === "UP" ? fromIndex - 1 : fromIndex + 1;
    const updated = [...milestones];
    const m = updated[mIndex];
    if (toIndex < 0 || toIndex >= (m.topics || []).length) return;

    const topics = [...m.topics];
    const [removed] = topics.splice(fromIndex, 1);
    topics.splice(toIndex, 0, removed);
    updated[mIndex] = { ...m, topics };
    setMilestones(updated);
  };

  const handleDropTopic = (targetMIndex: number, targetTIndex: number) => {
    if (!draggedTopic) return;
    if (draggedTopic.mIndex !== targetMIndex) {
      toast.info("Topics can only be reordered within the same milestone.");
      setDraggedTopic(null);
      setDragOverTopic(null);
      return;
    }
    if (draggedTopic.tIndex === targetTIndex) {
      setDraggedTopic(null);
      setDragOverTopic(null);
      return;
    }

    const updated = [...milestones];
    const m = updated[targetMIndex];
    const topics = [...m.topics];
    const [removed] = topics.splice(draggedTopic.tIndex, 1);
    topics.splice(targetTIndex, 0, removed);
    updated[targetMIndex] = { ...m, topics };
    setMilestones(updated);
    setDraggedTopic(null);
    setDragOverTopic(null);
  };

  const handleSortTopicsByDate = (mIndex: number) => {
    const updated = [...milestones];
    const m = updated[mIndex];
    const sortedTopics = [...(m.topics || [])].sort((a, b) => {
      const dateA = a.startDate || "";
      const dateB = b.startDate || "";
      return dateA.localeCompare(dateB);
    });
    updated[mIndex] = { ...m, topics: sortedTopics };
    setMilestones(updated);
    toast.success(
      `Successfully sorted topics in milestone "${m.name}" by start date.`,
    );
  };

  const handleTopicFieldChange = <K extends keyof ClassMilestoneTopicRequest>(
    mIndex: number,
    tIndex: number,
    field: K,
    value: ClassMilestoneTopicRequest[K],
  ) => {
    const updated = [...milestones];
    const m = updated[mIndex];
    const targetTopic = { ...m.topics[tIndex], [field]: value };

    // Automatically recalculate Weighted (m) when startDate or endDate changes
    if ((field === "startDate" || field === "endDate") && targetTopic.blockType !== "EVENT") {
      const start =
        field === "startDate" ? (value as string) : targetTopic.startDate;
      const end = field === "endDate" ? (value as string) : targetTopic.endDate;
      if (start && end && start <= end) {
        targetTopic.weightedNumber = calculateWeightedMinutes(start, end);
      }
    }

    const newTopics = [...m.topics];
    newTopics[tIndex] = targetTopic;
    updated[mIndex] = { ...m, topics: newTopics };
    setMilestones(updated);
  };

  // Validate before transitioning to Step 2
  const handleGoToStep2 = () => {
    for (let i = 0; i < milestones.length; i++) {
      const m = milestones[i];
      if (!m.name || !m.name.trim()) {
        setValidationError({
          title: "Missing Milestone Name",
          message: `Milestone #${i + 1} does not have a name. Please enter a milestone name before proceeding.`,
        });
        return;
      }
      if (m.startDate > m.endDate) {
        setValidationError({
          title: "Invalid Milestone Date Range",
          message: `Milestone "${m.name}": Start date (${m.startDate}) cannot be after end date (${m.endDate}).`,
        });
        return;
      }
      for (let j = 0; j < (m.topics || []).length; j++) {
        const t = m.topics[j];
        const isEvent = t.blockType === "EVENT";
        if (!t.topicCode || !t.topicName) {
          setValidationError({
            title: "Topic Not Selected",
            message: `Milestone "${m.name}": Please select a topic for row #${j + 1}.`,
          });
          return;
        }
        if (!isEvent && t.passingScore > t.maxScore) {
          setValidationError({
            title: "Invalid Score Configuration",
            message: `Topic "${t.topicName}" in milestone "${m.name}": Passing score (${t.passingScore}) cannot be greater than max score (${t.maxScore}).`,
          });
          return;
        }
        if (!isEvent && t.weightedNumber <= 0) {
          setValidationError({
            title: "Invalid Duration",
            message: `Topic "${t.topicName}": Weighted duration (minutes) must be greater than 0.`,
          });
          return;
        }
        if (t.startDate && t.endDate) {
          if (t.startDate > t.endDate) {
            setValidationError({
              title: "Invalid Topic Date Range",
              message: `Topic "${t.topicName}" in milestone "${m.name}": Start date (${t.startDate}) cannot be after end date (${t.endDate}).`,
            });
            return;
          }
          if (j > 0) {
            const prevT = m.topics[j - 1];
            if (prevT.startDate && t.startDate < prevT.startDate) {
              setValidationError({
                title: "Topic Chronological Order Conflict",
                message: `Milestone "${m.name}": Topic "${t.topicName}" (starts on ${t.startDate}) is placed after topic "${prevT.topicName}" (starts on ${prevT.startDate}).\n\nSequential curriculum progress cannot have a topic starting earlier than preceding topics. Please adjust dates or click "Auto-sort by Date" to reorder automatically.`,
                milestoneIndex: i,
                milestoneName: m.name,
                canAutoSort: true,
              });
              return;
            }
          }
            const wDays = calculateWorkingDays(t.startDate, t.endDate);
          const minPossibleDays = Math.ceil((t.weightedNumber || 480) / 480);
          if (!isEvent && wDays < minPossibleDays) {
            setValidationError({
              title: "Insufficient Training Days",
              message: `Topic "${t.topicName}" in milestone "${m.name}": The range from ${t.startDate} to ${t.endDate} only provides ${wDays} working day(s), which is insufficient for the training workload (${t.weightedNumber} minutes, requires at least ${minPossibleDays} working day(s))!`,
            });
            return;
          }
        }
      }
    }
    setStep(2);
  };

  // --- Handlers for Step 2 (Confirmation) ---
  const handleConfirmActivation = () => {
    const isStale = Boolean(preview?.staleBase || preview?.isStaleBase);
    const willRevert = Boolean(
      preview?.willRevertCompletedClass || preview?.isClassCompleted,
    );

    if (isStale && !acknowledgeStaleBase) {
      toast.error("Please acknowledge activation from a stale base version.");
      return;
    }
    if ((isStale || willRevert) && !reason.trim()) {
      toast.error(
        "Please enter an activation reason (required when system warnings are present).",
      );
      return;
    }

    const payload: CalendarActivateRequest = {
      reason: reason.trim(),
      reflectToTrainees,
      acknowledgeStaleBase,
      expectedVersionLock: preview?.versionLock,
      milestones,
    };

    onConfirm(payload);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[96vw] max-w-[96vw] sm:max-w-[96vw] md:max-w-[96vw] lg:max-w-[96vw] xl:max-w-[1500px] h-[92vh] max-h-[92vh] flex flex-col p-0 overflow-hidden shadow-2xl rounded-2xl border">
        {/* Wizard Header */}
        <DialogHeader className="px-6 py-4 border-b bg-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <DialogTitle className="text-xl font-bold text-foreground">
                Activate Calendar
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {versionName || preview?.calendarName || "Schedule Activation"}
              </DialogDescription>
            </div>

            {/* Stepper Display */}
            <div className="flex items-center gap-6">
              <div
                className={`flex items-center gap-2.5 text-sm font-semibold transition-colors ${
                  step === 1 ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step === 1
                      ? "bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/20"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  1
                </span>
                <span>Configure Class Milestones</span>
              </div>

              <ChevronRight className="h-4 w-4 text-muted-foreground/40" />

              <div
                className={`flex items-center gap-2.5 text-sm font-semibold transition-colors ${
                  step === 2 ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step === 2
                      ? "bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/20"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  2
                </span>
                <span>Reflect Milestones to Trainees</span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Wizard Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 bg-background space-y-6">
          {isPreviewLoading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium">
                Loading milestone suggestions from training calendar...
              </p>
            </div>
          ) : isPreviewError ? (
            <Alert variant="destructive" className="my-6">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Failed to load activation data</AlertTitle>
              <AlertDescription className="text-xs">
                {(previewError as any)?.response?.data?.message ||
                  "An error occurred while verifying calendar data. Please try again later."}
              </AlertDescription>
            </Alert>
          ) : (
            <>
              {/* STEP 1: CONFIGURE CLASS MILESTONES */}
              {step === 1 && (
                <div className="space-y-4">
                  {/* Instructions & Legend */}
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-muted/30 p-3 rounded-lg border">
                    <div className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                      <p className="font-medium text-foreground">
                        Here is a preview of calendar training program:
                      </p>
                      <p>
                        Please update class milestones accordingly to the
                        calendar training program if necessary. These changes
                        will be applied when the calendar is activated.
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-600 inline-block" />
                        New Topic
                      </span>
                      <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                        <span className="h-2 w-2 rounded-full bg-amber-600 inline-block" />
                        Over-scheduled Topic
                      </span>
                    </div>
                  </div>

                  {/* Main Milestone Table */}
                  <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
                    <Table>
                      <TableHeader className="bg-sky-50/70 border-b">
                        <TableRow className="text-xs font-semibold text-slate-700">
                          <TableHead className="w-12 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={handleAddMilestone}
                              className="h-7 w-7 text-primary hover:bg-primary/10 rounded-full"
                              title="Add new milestone"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </TableHead>
                          <TableHead className="w-64">Milestone Name</TableHead>
                          <TableHead className="w-36">Start Date</TableHead>
                          <TableHead className="w-36">End Date</TableHead>
                          <TableHead className="w-40">
                            Checkpoint Type
                          </TableHead>
                          <TableHead className="w-32">Salary Paid</TableHead>
                          <TableHead className="w-16 text-center">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {milestones.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={7}
                              className="h-28 text-center text-muted-foreground text-xs"
                            >
                              No milestones created yet. Click (+) to add a new
                              milestone.
                            </TableCell>
                          </TableRow>
                        ) : (
                          milestones.map((m, mIdx) => (
                            <React.Fragment key={m.milestoneKey || mIdx}>
                              {/* Level 1 Milestone Row */}
                              <TableRow className="bg-sky-50/30 font-medium hover:bg-sky-50/50 transition-colors border-t">
                                <TableCell className="text-center font-bold text-slate-700">
                                  {mIdx + 1}
                                </TableCell>

                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Input
                                      type="text"
                                      value={m.name}
                                      onChange={(e) =>
                                        handleMilestoneFieldChange(
                                          mIdx,
                                          "name",
                                          e.target.value,
                                        )
                                      }
                                      className="h-8 text-xs font-semibold w-full max-w-xs"
                                    />
                                    {preview?.milestones?.[mIdx]?.baselined && (
                                      <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] px-1.5 py-0 font-bold">
                                        Baselined
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>

                                <TableCell>
                                  <Input
                                    type="date"
                                    value={m.startDate || ""}
                                    disabled={m.salaryPaid}
                                    onChange={(e) =>
                                      handleMilestoneFieldChange(
                                        mIdx,
                                        "startDate",
                                        e.target.value,
                                      )
                                    }
                                    className="h-8 text-xs"
                                    title={
                                      m.salaryPaid
                                        ? "Cannot modify dates of a salary-paid milestone"
                                        : ""
                                    }
                                  />
                                </TableCell>

                                <TableCell>
                                  <Input
                                    type="date"
                                    value={m.endDate || ""}
                                    disabled={m.salaryPaid}
                                    onChange={(e) =>
                                      handleMilestoneFieldChange(
                                        mIdx,
                                        "endDate",
                                        e.target.value,
                                      )
                                    }
                                    className="h-8 text-xs"
                                  />
                                </TableCell>

                                <TableCell>
                                  <Select
                                    value={m.checkpointType}
                                    onValueChange={(val: CheckpointType) =>
                                      handleMilestoneFieldChange(
                                        mIdx,
                                        "checkpointType",
                                        val,
                                      )
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="STANDARD">
                                        Standard
                                      </SelectItem>
                                      <SelectItem value="INTERIM">
                                        Interim
                                      </SelectItem>
                                      <SelectItem value="FINAL">
                                        Final
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </TableCell>

                                <TableCell>
                                  <Select
                                    value={m.salaryPaid ? "true" : "false"}
                                    onValueChange={(val) =>
                                      handleMilestoneFieldChange(
                                        mIdx,
                                        "salaryPaid",
                                        val === "true",
                                      )
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="true">Yes</SelectItem>
                                      <SelectItem value="false">No</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </TableCell>

                                <TableCell className="text-center">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={m.salaryPaid}
                                    onClick={() => handleDeleteMilestone(mIdx)}
                                    className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                                    title={
                                      m.salaryPaid
                                        ? "Salary-paid milestone cannot be deleted"
                                        : "Delete milestone"
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </TableCell>
                              </TableRow>

                              {/* Level 2 Sub-table: Topics */}
                              <TableRow className="bg-muted/10 hover:bg-muted/10 border-b">
                                <TableCell
                                  colSpan={7}
                                  className="p-0 pl-10 pr-4 pb-3 pt-1"
                                >
                                  <div className="rounded-lg border bg-background overflow-hidden">
                                    <Table>
                                      <TableHeader className="bg-muted/40">
                                        <TableRow className="text-[11px] text-muted-foreground">
                                          <TableHead className="w-16 text-center">
                                            <div className="flex items-center justify-center gap-0.5">
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                  handleAddTopic(mIdx)
                                                }
                                                className="h-6 w-6 text-primary hover:bg-primary/10 rounded-full"
                                                title="Add topic to milestone"
                                              >
                                                <Plus className="h-3 w-3" />
                                              </Button>
                                              {(m.topics || []).length > 1 && (
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="icon"
                                                  onClick={() =>
                                                    handleSortTopicsByDate(mIdx)
                                                  }
                                                  className="h-6 w-6 text-muted-foreground hover:text-primary hover:bg-muted rounded-full"
                                                  title="Auto-sort topics by start date"
                                                >
                                                  <ArrowUpDown className="h-3 w-3" />
                                                </Button>
                                              )}
                                            </div>
                                          </TableHead>
                                          <TableHead>Topic</TableHead>
                                          <TableHead className="w-32">
                                            Start Date
                                          </TableHead>
                                          <TableHead className="w-32">
                                            End Date
                                          </TableHead>
                                          <TableHead className="w-24">
                                            Max Score
                                          </TableHead>
                                          <TableHead className="w-24">
                                            Passing Score
                                          </TableHead>
                                          <TableHead className="w-28">
                                            Weighted (m)
                                          </TableHead>
                                          <TableHead className="w-12 text-center" />
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {(m.topics || []).length === 0 ? (
                                          <TableRow>
                                            <TableCell
                                              colSpan={8}
                                              className="h-14 text-center text-xs text-muted-foreground italic"
                                            >
                                              No topics in this milestone yet.
                                              Click (+) to add.
                                            </TableCell>
                                          </TableRow>
                                        ) : (
                                          m.topics.map((t, tIdx) => {
                                            const isEvent = t.blockType === "EVENT";
                                            const prevStartDate =
                                              tIdx > 0
                                                ? m.topics[tIdx - 1]?.startDate
                                                : undefined;
                                            const isChronologyConflict =
                                              Boolean(
                                                prevStartDate &&
                                                t.startDate &&
                                                t.startDate < prevStartDate,
                                              );
                                            return (
                                              <TableRow
                                                key={t.topicCode + tIdx}
                                                onDragOver={(e) => {
                                                  e.preventDefault();
                                                  if (
                                                    draggedTopic?.mIndex ===
                                                      mIdx &&
                                                    dragOverTopic?.tIndex !==
                                                      tIdx
                                                  ) {
                                                    setDragOverTopic({
                                                      mIndex: mIdx,
                                                      tIndex: tIdx,
                                                    });
                                                  }
                                                }}
                                                onDrop={(e) => {
                                                  e.preventDefault();
                                                  handleDropTopic(mIdx, tIdx);
                                                }}
                                                className={`text-xs hover:bg-muted/20 transition-all ${
                                                  dragOverTopic?.mIndex ===
                                                    mIdx &&
                                                  dragOverTopic?.tIndex === tIdx
                                                    ? "border-t-2 border-t-primary bg-primary/5"
                                                    : ""
                                                }`}
                                              >
                                                <TableCell className="text-center font-medium text-muted-foreground w-16 p-1">
                                                  <div className="flex items-center justify-center gap-1">
                                                    <div
                                                      draggable
                                                      onDragStart={(e) => {
                                                        setDraggedTopic({
                                                          mIndex: mIdx,
                                                          tIndex: tIdx,
                                                        });
                                                        e.dataTransfer.effectAllowed =
                                                          "move";
                                                        e.dataTransfer.setData(
                                                          "text/plain",
                                                          `${mIdx}-${tIdx}`,
                                                        );
                                                      }}
                                                      onDragEnd={() => {
                                                        setDraggedTopic(null);
                                                        setDragOverTopic(null);
                                                      }}
                                                      className="cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground p-0.5 rounded hover:bg-muted"
                                                      title="Drag to reorder topics"
                                                    >
                                                      <GripVertical className="h-3.5 w-3.5" />
                                                    </div>

                                                    <span className="font-semibold text-muted-foreground w-3.5 text-center text-xs">
                                                      {tIdx + 1}
                                                    </span>

                                                    <div className="flex flex-col -space-y-1">
                                                      <button
                                                        type="button"
                                                        disabled={tIdx === 0}
                                                        onClick={() =>
                                                          handleMoveTopic(
                                                            mIdx,
                                                            tIdx,
                                                            "UP",
                                                          )
                                                        }
                                                        className="text-muted-foreground hover:text-primary disabled:opacity-20 p-0.5 transition-colors"
                                                        title="Move up"
                                                      >
                                                        <ChevronUp className="h-3 w-3" />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        disabled={
                                                          tIdx ===
                                                          (m.topics || [])
                                                            .length -
                                                            1
                                                        }
                                                        onClick={() =>
                                                          handleMoveTopic(
                                                            mIdx,
                                                            tIdx,
                                                            "DOWN",
                                                          )
                                                        }
                                                        className="text-muted-foreground hover:text-primary disabled:opacity-20 p-0.5 transition-colors"
                                                        title="Move down"
                                                      >
                                                        <ChevronDown className="h-3 w-3" />
                                                      </button>
                                                    </div>
                                                  </div>
                                                </TableCell>

                                                <TableCell className="min-w-[320px]">
                                                  <div className="flex flex-col gap-1.5">
                                                    {isEvent ? (
                                                      <div className="flex items-center gap-2 py-1">
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300 uppercase tracking-wider shrink-0">
                                                          Event
                                                        </span>
                                                        <span className="font-semibold text-foreground text-xs">{t.topicName}</span>
                                                      </div>
                                                    ) : (
                                                    <Select
                                                      value={
                                                        t.topicCode
                                                          ? `${t.topicCode}___${t.topicVersion || "1.0"}`
                                                          : ""
                                                      }
                                                      onValueChange={(val) =>
                                                        handleSelectTopic(
                                                          mIdx,
                                                          tIdx,
                                                          val,
                                                        )
                                                      }
                                                    >
                                                      <SelectTrigger className="h-8 text-xs font-medium bg-background w-full">
                                                        <SelectValue placeholder="-- Select a Topic --" />
                                                      </SelectTrigger>
                                                      <SelectContent className="max-h-72">
                                                        {availableTopicOptions.length ===
                                                        0 ? (
                                                          <div className="p-2 text-xs text-muted-foreground italic text-center">
                                                            Loading topics
                                                            list...
                                                          </div>
                                                        ) : (
                                                          availableTopicOptions.map(
                                                            (opt) => (
                                                              <SelectItem
                                                                key={opt.key}
                                                                value={opt.key}
                                                                className="text-xs"
                                                              >
                                                                <span className="font-semibold text-primary">
                                                                  [{opt.code}]
                                                                </span>{" "}
                                                                {opt.name}{" "}
                                                                <span className="text-muted-foreground text-[10px]">
                                                                  (v
                                                                  {opt.version})
                                                                </span>
                                                              </SelectItem>
                                                            ),
                                                          )
                                                        )}
                                                      </SelectContent>
                                                    </Select>
                                                    )}

                                                    {!isEvent && (
                                                      <div className="flex items-center gap-1.5 flex-wrap">
                                                      {t.topicCode ? (
                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                          [{t.topicCode}] v
                                                          {t.topicVersion ||
                                                            "1.0"}
                                                        </span>
                                                      ) : (
                                                        <span className="text-[10px] text-amber-600 italic">
                                                          * Topic not selected
                                                        </span>
                                                      )}
                                                      {!isEvent && t.flag === "NEW" && (
                                                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                                          New Topic
                                                        </span>
                                                      )}
                                                      {isChronologyConflict && (
                                                        <span
                                                          className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-900 border border-rose-300 flex items-center gap-1 cursor-help"
                                                          title={`Topic starts on ${t.startDate}, which is earlier than preceding topic (starts on ${m.topics[tIdx - 1]?.startDate}). Chronological order conflict!`}
                                                        >
                                                          <AlertTriangle className="h-2.5 w-2.5 text-rose-600" />
                                                          Order Conflict
                                                        </span>
                                                      )}
                                                      {(() => {
                                                        const isBeforeStart =
                                                          Boolean(
                                                            m.startDate &&
                                                            t.startDate &&
                                                            t.startDate <
                                                              m.startDate,
                                                          );
                                                        const isAfterEnd =
                                                          Boolean(
                                                            m.endDate &&
                                                            t.endDate &&
                                                            t.endDate >
                                                              m.endDate,
                                                          );
                                                        const isOver =
                                                          isBeforeStart ||
                                                          isAfterEnd;

                                                        if (!isOver)
                                                          return null;

                                                        const reasonText =
                                                          isBeforeStart
                                                            ? `Topic start date (${t.startDate}) is before milestone start date (${m.startDate})`
                                                            : `Topic end date (${t.endDate}) is after milestone end date (${m.endDate})`;

                                                        return (
                                                          <span
                                                            className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 cursor-help"
                                                            title={reasonText}
                                                          >
                                                            Over-scheduled Topic
                                                          </span>
                                                        );
                                                      })()}
                                                    </div>
                                                    )}
                                                  </div>
                                                </TableCell>

                                                <TableCell>
                                                  <Input
                                                    type="date"
                                                    value={t.startDate || ""}
                                                    onChange={(e) =>
                                                      handleTopicFieldChange(
                                                        mIdx,
                                                        tIdx,
                                                        "startDate",
                                                        e.target.value,
                                                      )
                                                    }
                                                    className={`h-7 text-xs ${
                                                      isChronologyConflict
                                                        ? "border-rose-400 bg-rose-50/70 text-rose-900 font-medium focus-visible:ring-rose-500"
                                                        : ""
                                                    }`}
                                                  />
                                                </TableCell>

                                                <TableCell>
                                                  <Input
                                                    type="date"
                                                    value={t.endDate || ""}
                                                    onChange={(e) =>
                                                      handleTopicFieldChange(
                                                        mIdx,
                                                        tIdx,
                                                        "endDate",
                                                        e.target.value,
                                                      )
                                                    }
                                                    className="h-7 text-xs"
                                                  />
                                                </TableCell>

                                                <TableCell>
                                                  {isEvent ? (
                                                    <div className="h-7 flex items-center justify-center text-muted-foreground font-mono text-xs bg-muted/20 rounded border border-dashed">
                                                      —
                                                    </div>
                                                  ) : (
                                                    <Input
                                                      type="number"
                                                      min={0}
                                                      max={100}
                                                      step={1}
                                                      value={t.maxScore}
                                                      onChange={(e) =>
                                                        handleTopicFieldChange(
                                                          mIdx,
                                                          tIdx,
                                                          "maxScore",
                                                          Number(e.target.value),
                                                        )
                                                      }
                                                      className="h-7 text-xs"
                                                    />
                                                  )}
                                                </TableCell>

                                                <TableCell>
                                                  {isEvent ? (
                                                    <div className="h-7 flex items-center justify-center text-muted-foreground font-mono text-xs bg-muted/20 rounded border border-dashed">
                                                      —
                                                    </div>
                                                  ) : (
                                                    <Input
                                                      type="number"
                                                      min={0}
                                                      max={t.maxScore}
                                                      step={0.5}
                                                      value={t.passingScore}
                                                      onChange={(e) =>
                                                        handleTopicFieldChange(
                                                          mIdx,
                                                          tIdx,
                                                          "passingScore",
                                                          Number(e.target.value),
                                                        )
                                                      }
                                                      className="h-7 text-xs"
                                                    />
                                                  )}
                                                </TableCell>

                                                <TableCell>
                                                  {isEvent ? (
                                                    <div className="flex flex-col gap-0.5">
                                                      <Input
                                                        type="number"
                                                        value={0}
                                                        disabled
                                                        className="h-7 text-xs font-mono bg-muted/30 cursor-not-allowed opacity-60 text-muted-foreground"
                                                      />
                                                      <span className="text-[10px] text-muted-foreground whitespace-nowrap italic font-medium">
                                                        0m (Not weighted)
                                                      </span>
                                                    </div>
                                                  ) : (
                                                    <div className="flex flex-col gap-0.5">
                                                      <Input
                                                        type="number"
                                                        min={1}
                                                        step={60}
                                                        value={t.weightedNumber}
                                                        onChange={(e) =>
                                                          handleTopicFieldChange(
                                                            mIdx,
                                                            tIdx,
                                                            "weightedNumber",
                                                            Number(
                                                              e.target.value,
                                                            ),
                                                          )
                                                        }
                                                        className="h-7 text-xs font-mono"
                                                        title={`Total duration: ${formatWeightedDuration(t.weightedNumber)}`}
                                                      />
                                                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                                        {formatWeightedDuration(
                                                          t.weightedNumber,
                                                        )}
                                                      </span>
                                                    </div>
                                                  )}
                                                </TableCell>

                                                <TableCell className="text-center">
                                                  <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() =>
                                                      handleDeleteTopic(
                                                        mIdx,
                                                        tIdx,
                                                      )
                                                    }
                                                    className="h-6 w-6 text-red-500 hover:text-red-700 hover:bg-red-50"
                                                  >
                                                    <Trash2 className="h-3 w-3" />
                                                  </Button>
                                                </TableCell>
                                              </TableRow>
                                            );
                                          })
                                        )}
                                      </TableBody>
                                    </Table>
                                  </div>
                                </TableCell>
                              </TableRow>
                            </React.Fragment>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* STEP 2: REFLECT MILESTONES TO TRAINEES */}
              {step === 2 &&
                (() => {
                  const totalTrainees =
                    preview?.impactSummary?.totalTrainees ??
                    preview?.totalTrainees ??
                    0;
                  const activeTrainees =
                    preview?.impactSummary?.activeTrainees ??
                    preview?.activeTraineesCount ??
                    0;
                  const lateJoinTrainees =
                    preview?.impactSummary?.lateJoinTrainees ??
                    preview?.lateJoinTraineesCount ??
                    0;
                  const deferredTrainees =
                    preview?.impactSummary?.deferredTrainees ??
                    preview?.deferredTraineesCount ??
                    0;
                  const droppedTrainees =
                    preview?.impactSummary?.droppedOutTrainees ??
                    preview?.droppedTraineesCount ??
                    0;
                  const displayVersion =
                    preview?.version ||
                    preview?.calendarName?.match(/_version_([0-9.]+)/)?.[1] ||
                    versionName?.match(/_version_([0-9.]+)/)?.[1] ||
                    "";
                  const isStale = Boolean(
                    preview?.staleBase || preview?.isStaleBase,
                  );
                  const willRevert = Boolean(
                    preview?.willRevertCompletedClass ||
                    preview?.isClassCompleted,
                  );

                  return (
                    <div className="space-y-6 py-2 max-w-5xl mx-auto">
                      {/* Calendar Activation Info Card */}
                      <div className="rounded-xl border bg-muted/30 p-5 space-y-3">
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                          <div>
                            <h4 className="text-sm font-bold text-foreground">
                              Ready to activate version{" "}
                              {preview?.calendarName || versionName}{" "}
                              {displayVersion ? `(v${displayVersion})` : ""}
                            </h4>
                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                              Once activated, this version will become the
                              official <strong>ACTIVE</strong> schedule of the
                              class. Any previous ACTIVE version will
                              automatically be marked as{" "}
                              <strong>INACTIVE</strong>.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Trainee Impact Summary Card */}
                      <div className="rounded-xl border p-5 bg-card space-y-4 shadow-sm">
                        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                          <Users className="h-4 w-4 text-primary" />
                          <span>Trainee Impact Summary</span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <div className="rounded-lg border bg-muted/20 p-3 text-center">
                            <span className="text-[11px] text-muted-foreground block font-medium">
                              Total Trainees
                            </span>
                            <span className="text-xl font-bold text-foreground mt-1 block">
                              {totalTrainees}
                            </span>
                          </div>

                          <div className="rounded-lg border bg-emerald-50/50 border-emerald-200 p-3 text-center">
                            <span className="text-[11px] text-emerald-700 block font-medium">
                              Active
                            </span>
                            <span className="text-xl font-bold text-emerald-700 mt-1 block">
                              {activeTrainees}
                            </span>
                          </div>

                          <div className="rounded-lg border bg-blue-50/50 border-blue-200 p-3 text-center">
                            <span className="text-[11px] text-blue-700 block font-medium">
                              Late Join
                            </span>
                            <span className="text-xl font-bold text-blue-700 mt-1 block">
                              {lateJoinTrainees}
                            </span>
                          </div>

                          <div className="rounded-lg border bg-amber-50/50 border-amber-200 p-3 text-center">
                            <span className="text-[11px] text-amber-700 block font-medium">
                              Deferred
                            </span>
                            <span className="text-xl font-bold text-amber-700 mt-1 block">
                              {deferredTrainees}
                            </span>
                          </div>

                          <div className="rounded-lg border bg-red-50/50 border-red-200 p-3 text-center">
                            <span className="text-[11px] text-red-700 block font-medium">
                              Dropout
                            </span>
                            <span className="text-xl font-bold text-red-700 mt-1 block">
                              {droppedTrainees}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-muted-foreground italic">
                          * Completed past milestones with scores or pass/fail
                          results will be preserved intact.
                        </p>
                      </div>

                      {/* Warning: Stale Base Version */}
                      {isStale && (
                        <Alert className="border-amber-300 bg-amber-50/70 text-amber-900">
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                          <AlertTitle className="font-bold text-amber-800">
                            Warning: Draft is based on an older Base Version
                          </AlertTitle>
                          <AlertDescription className="text-xs text-amber-800/90 space-y-2 mt-1">
                            <p>
                              This draft was not cloned from the current ACTIVE
                              version (
                              {preview?.currentActiveVersionName ||
                                `Version #${preview?.currentActiveVersionId}`}
                              ). Activating this draft may overwrite
                              configurations made by others.
                            </p>
                            <div className="flex items-center space-x-2 pt-1">
                              <Checkbox
                                id="stale-ack"
                                checked={acknowledgeStaleBase}
                                onCheckedChange={(c) =>
                                  setAcknowledgeStaleBase(Boolean(c))
                                }
                              />
                              <Label
                                htmlFor="stale-ack"
                                className="text-xs font-semibold cursor-pointer"
                              >
                                I have reviewed and acknowledge activating this
                                version (Acknowledge Stale Base)
                              </Label>
                            </div>
                          </AlertDescription>
                        </Alert>
                      )}

                      {/* Warning: Will Revert Completed Class */}
                      {willRevert && (
                        <Alert className="border-orange-300 bg-orange-50/80 text-orange-950">
                          <AlertTriangle className="h-4 w-4 text-orange-600" />
                          <AlertTitle className="font-bold text-orange-900">
                            Warning: Class is Completed (Training Completed)
                          </AlertTitle>
                          <AlertDescription className="text-xs text-orange-900/90 mt-1">
                            This training class is currently in{" "}
                            <strong>Completed</strong> status. Activating a new
                            calendar will{" "}
                            <strong>
                              automatically revert the class status to 'In
                              Progress'
                            </strong>{" "}
                            with your provided reason.
                          </AlertDescription>
                        </Alert>
                      )}

                      {/* Reason for Activation */}
                      <div className="space-y-2">
                        <Label
                          htmlFor="reason"
                          className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                        >
                          <span>Activation Reason / Notes</span>
                          {(isStale || willRevert) && (
                            <span className="text-red-500 font-bold">
                              * (Required)
                            </span>
                          )}
                        </Label>
                        <Textarea
                          id="reason"
                          rows={3}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Enter activation reason or notes explaining changes..."
                          className="text-xs"
                        />
                      </div>

                      {/* Reflect to Trainees Checkbox */}
                      <div className="flex items-start space-x-3 rounded-xl border p-4 bg-muted/20 hover:bg-muted/40 transition-colors">
                        <Checkbox
                          id="reflect-trainees"
                          checked={reflectToTrainees}
                          onCheckedChange={(c) =>
                            setReflectToTrainees(Boolean(c))
                          }
                          className="mt-0.5"
                        />
                        <div
                          className="space-y-1 cursor-pointer"
                          onClick={() =>
                            setReflectToTrainees(!reflectToTrainees)
                          }
                        >
                          <Label
                            htmlFor="reflect-trainees"
                            className="text-sm font-bold text-foreground cursor-pointer"
                          >
                            Reflect milestones to trainees
                          </Label>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            Automatically allocate schedules, update start/end
                            dates, and reflect milestones to all trainees in
                            this class based on their enrollment status (Active,
                            Late Join, Deferred, Dropped).
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
            </>
          )}
        </div>

        {/* Wizard Footer */}
        <DialogFooter className="px-6 py-4 border-t bg-muted/20 flex flex-wrap items-center justify-between gap-3">
          {step === 1 ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={handleClose}
                className="text-xs"
              >
                Back to Class Detail
              </Button>

              <Button
                type="button"
                disabled={pending || isPreviewLoading || isPreviewError}
                onClick={handleGoToStep2}
                className="gap-2 text-xs bg-primary hover:bg-primary/90 font-semibold px-5"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setStep(1)}
                className="text-xs"
              >
                Back
              </Button>

              <Button
                type="button"
                disabled={pending}
                onClick={handleConfirmActivation}
                className="gap-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 shadow-sm"
              >
                {pending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Activating...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirm & Activate</span>
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>

        {/* Validation Error Popup Modal */}
        {validationError && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setValidationError(null)}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg bg-card text-card-foreground rounded-2xl shadow-2xl border border-red-200 dark:border-red-900 overflow-hidden animate-in zoom-in-95 duration-200"
            >
              {/* Header with error icon */}
              <div className="p-5 pb-4 border-b bg-red-50/70 dark:bg-red-950/30 flex items-start gap-3.5">
                <div className="h-10 w-10 rounded-full bg-red-100 dark:bg-red-900/50 text-red-600 flex items-center justify-center shrink-0 shadow-xs">
                  <AlertCircle className="h-6 w-6 text-red-600" />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <h3 className="text-base font-bold text-red-900 dark:text-red-200">
                    {validationError.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Please review the configuration before proceeding to the
                    next step
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setValidationError(null)}
                  className="text-muted-foreground hover:text-foreground rounded-lg p-1 transition"
                  aria-label="Close error dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4">
                <div className="bg-red-50/50 dark:bg-red-950/10 border border-red-200/80 rounded-xl p-4 text-sm text-foreground leading-relaxed whitespace-pre-line">
                  {validationError.message}
                </div>

                {validationError.canAutoSort &&
                  validationError.milestoneIndex !== undefined && (
                    <div className="flex items-center gap-2.5 p-3 bg-sky-50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800 rounded-lg text-xs text-sky-800 dark:text-sky-200">
                      <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                      <span>
                        Hint: You can click <strong>"Auto-sort by Date"</strong>{" "}
                        below to automatically reorder topics by their start
                        dates.
                      </span>
                    </div>
                  )}
              </div>

              {/* Footer */}
              <div className="p-4 bg-muted/30 border-t flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setValidationError(null)}
                  className="px-4 text-xs font-medium"
                >
                  {validationError.canAutoSort
                    ? "Close & Adjust Manually"
                    : "Got it"}
                </Button>
                {validationError.canAutoSort &&
                  validationError.milestoneIndex !== undefined && (
                    <Button
                      type="button"
                      onClick={() => {
                        const mIdx = validationError.milestoneIndex!;
                        handleSortTopicsByDate(mIdx);
                        setValidationError(null);
                      }}
                      className="px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground flex items-center gap-1.5 shadow-sm"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5" />
                      Auto-sort by Date
                    </Button>
                  )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
