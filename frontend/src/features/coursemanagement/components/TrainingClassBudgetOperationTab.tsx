import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Save,
  ArrowLeft,
  Sliders,
  Sparkles,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Switch } from "@/shared/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  classMilestoneApi,
  classMilestoneQueryKeys,
  type ClassMilestoneOverviewResponse,
  type ClassOperatingInfoUpdateRequest,
} from "../api/class-milestone.api";
import type {
  ClassMilestoneRequest,
  ClassMilestoneResponse,
} from "../types/calendar.types";
import {
  calculateWeightedMinutes,
  calculateWorkingDays,
} from "../utils/milestone-weight.utils";

interface Props {
  classId: number;
  classCode: string;
  editable?: boolean;
}

export function TrainingClassBudgetOperationTab({
  classId,
  classCode,
  editable = true,
}: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // 1. Fetch Overview Data
  const { data, isLoading, isError, refetch } =
    useQuery<ClassMilestoneOverviewResponse>({
      queryKey: classMilestoneQueryKeys.overview(classId),
      queryFn: () => classMilestoneApi.getOverview(classId),
      enabled: classId > 0,
    });

  // Accordion states
  const [isOperatingExpanded, setIsOperatingExpanded] = useState(true);
  const [isMilestonesExpanded, setIsMilestonesExpanded] = useState(true);
  const [expandedMilestones, setExpandedMilestones] = useState<
    Record<string, boolean>
  >({});

  // Operating Info local state
  const [actualEndDate, setActualEndDate] = useState<string>("");
  const [earlyGraduatedDate, setEarlyGraduatedDate] = useState<string>("");
  const [topicMarkWeight, setTopicMarkWeight] = useState<number>(70);
  const [disciplinePointWeight, setDisciplinePointWeight] =
    useState<number>(30);
  const [bonusPointWeight, setBonusPointWeight] = useState<number>(10);
  const [penaltyPointWeight, setPenaltyPointWeight] = useState<number>(20);
  const [hasNoAllocationNeeds, setHasNoAllocationNeeds] =
    useState<boolean>(false);

  // Milestones local state (for in-place editing and domino preview)
  const [milestones, setMilestones] = useState<ClassMilestoneResponse[]>([]);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [hasDirtyChanges, setHasDirtyChanges] = useState(false);

  // Sync state from server data
  useEffect(() => {
    if (data) {
      setActualEndDate(data.actualEndDate || "");
      setEarlyGraduatedDate(data.earlyGraduatedDate || "");
      setTopicMarkWeight(data.topicMarkWeight ?? 70);
      setDisciplinePointWeight(data.disciplinePointWeight ?? 30);
      setBonusPointWeight(data.bonusPointWeight ?? 10);
      setPenaltyPointWeight(data.penaltyPointWeight ?? 20);
      setHasNoAllocationNeeds(Boolean(data.hasNoAllocationNeeds));

      const normalizedMilestones = (data.milestones || []).map((m) => ({
        ...m,
        topics: (m.topics || []).map((t) => {
          const autoM = calculateWeightedMinutes(t.startDate, t.endDate);
          const finalW =
            t.weightedNumber &&
            t.weightedNumber > 0 &&
            (t.weightedNumber !== 480 || autoM === 480)
              ? t.weightedNumber
              : autoM;
          return {
            ...t,
            weightedNumber: finalW,
          };
        }),
      }));
      setMilestones(normalizedMilestones);

      // Expand all milestones by default
      const exp: Record<string, boolean> = {};
      data.milestones?.forEach((m) => {
        exp[m.milestoneKey] = true;
      });
      setExpandedMilestones(exp);
      setHasDirtyChanges(false);
    }
  }, [data]);

  // Compute total weighted number
  const totalWeightedNumber = useMemo(() => {
    return milestones.reduce((sum, m) => {
      const topicSum = (m.topics || []).reduce(
        (tSum, t) => tSum + (Number(t.weightedNumber) || 0),
        0,
      );
      return sum + topicSum;
    }, 0);
  }, [milestones]);

  // Mutation: Save changes
  const saveMutation = useMutation({
    mutationFn: async () => {
      // 0. Validate minimum duration of topics
      for (const m of milestones) {
        for (const t of m.topics || []) {
          if (t.startDate && t.endDate) {
            const wDays = calculateWorkingDays(t.startDate, t.endDate);
            const minPossibleDays = Math.ceil(
              (Number(t.weightedNumber) || 480) / 480,
            );
            if (wDays < minPossibleDays) {
              throw new Error(
                `Topic "${t.topicName}": The duration from ${t.startDate} to ${t.endDate} only provides ${wDays} working day(s), which is insufficient for the training workload (${t.weightedNumber} minutes, requires at least ${minPossibleDays} working day(s))!`,
              );
            }
          }
        }
      }

      // 1. Update operating info
      const opPayload: ClassOperatingInfoUpdateRequest = {
        actualEndDate: actualEndDate || undefined,
        earlyGraduatedDate: earlyGraduatedDate || undefined,
        topicMarkWeight,
        disciplinePointWeight,
        bonusPointWeight,
        penaltyPointWeight,
        hasNoAllocationNeeds,
      };
      await classMilestoneApi.updateOperatingInfo(classId, opPayload);

      // 2. Update milestones & trigger domino sync
      const milestoneRequests: ClassMilestoneRequest[] = milestones.map(
        (m) => ({
          id: m.id,
          milestoneKey: m.milestoneKey,
          name: m.name,
          startDate: m.startDate,
          endDate: m.endDate,
          checkpointType: m.checkpointType,
          salaryPaid: m.salaryPaid,
          baselined: m.baselined,
          orderIndex: m.orderIndex,
          topics: (m.topics || []).map((t) => ({
            id: t.id,
            topicCode: t.topicCode,
            topicName: t.topicName,
            topicVersion: t.topicVersion || "1.0",
            startDate: t.startDate,
            endDate: t.endDate,
            maxScore: Number(t.maxScore) || 10,
            passingScore: Number(t.passingScore) || 6,
            weightedNumber: Number(t.weightedNumber) || 480,
            calendarBlockId: (t as any).calendarBlockId,
          })),
        }),
      );

      return await classMilestoneApi.updateMilestones(
        classId,
        milestoneRequests,
      );
    },
    onSuccess: (updatedData) => {
      void queryClient.invalidateQueries({ queryKey: ["class_activity"] });
      queryClient.setQueryData(
        classMilestoneQueryKeys.overview(classId),
        updatedData,
      );
      setFeedback({
        message: "Class operating info and milestones updated successfully!",
        error: false,
      });
      setHasDirtyChanges(false);
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        "An error occurred while saving milestone configuration. Please check and try again.";
      setFeedback({ message: msg, error: true });
    },
  });

  // Handler: Change start date of topic (Hybrid FAMS Standard with Domino Preview)
  async function handleTopicStartDateChange(
    milestoneIndex: number,
    topicIndex: number,
    newStartDate: string,
  ) {
    if (!newStartDate) return;

    // Clone current milestones
    const updated = JSON.parse(
      JSON.stringify(milestones),
    ) as ClassMilestoneResponse[];
    updated[milestoneIndex].topics[topicIndex].startDate = newStartDate;
    setMilestones(updated);
    setHasDirtyChanges(true);

    // Call preview API to get instant domino recalculation
    try {
      setPreviewing(true);
      const reqPayload: ClassMilestoneRequest[] = updated.map((m) => ({
        id: m.id,
        milestoneKey: m.milestoneKey,
        name: m.name,
        startDate: m.startDate,
        endDate: m.endDate,
        checkpointType: m.checkpointType,
        salaryPaid: m.salaryPaid,
        baselined: m.baselined,
        orderIndex: m.orderIndex,
        topics: (m.topics || []).map((t) => ({
          id: t.id,
          topicCode: t.topicCode,
          topicName: t.topicName,
          topicVersion: t.topicVersion || "1.0",
          startDate: t.startDate,
          endDate: t.endDate,
          maxScore: Number(t.maxScore) || 10,
          passingScore: Number(t.passingScore) || 6,
          weightedNumber: Number(t.weightedNumber) || 480,
          calendarBlockId: (t as any).calendarBlockId,
        })),
      }));

      const previewResult = await classMilestoneApi.previewMilestones(
        classId,
        reqPayload,
      );
      if (previewResult?.milestones) {
        setMilestones(previewResult.milestones);
      }
    } catch (e) {
      console.warn("Domino preview calculation error:", e);
    } finally {
      setPreviewing(false);
    }
  }

  // Handler: Change end date of topic (recalculates duration / weight)
  async function handleTopicEndDateChange(
    milestoneIndex: number,
    topicIndex: number,
    newEndDate: string,
  ) {
    if (!newEndDate) return;

    const updated = JSON.parse(
      JSON.stringify(milestones),
    ) as ClassMilestoneResponse[];
    const target = updated[milestoneIndex].topics[topicIndex];
    target.endDate = newEndDate;

    if (target.startDate && target.startDate <= newEndDate) {
      target.weightedNumber = calculateWeightedMinutes(
        target.startDate,
        newEndDate,
      );
    }

    setMilestones(updated);
    setHasDirtyChanges(true);

    try {
      setPreviewing(true);
      const reqPayload: ClassMilestoneRequest[] = updated.map((m) => ({
        id: m.id,
        milestoneKey: m.milestoneKey,
        name: m.name,
        startDate: m.startDate,
        endDate: m.endDate,
        checkpointType: m.checkpointType,
        salaryPaid: m.salaryPaid,
        baselined: m.baselined,
        orderIndex: m.orderIndex,
        topics: (m.topics || []).map((t) => ({
          id: t.id,
          topicCode: t.topicCode,
          topicName: t.topicName,
          topicVersion: t.topicVersion || "1.0",
          startDate: t.startDate,
          endDate: t.endDate,
          maxScore: Number(t.maxScore) || 10,
          passingScore: Number(t.passingScore) || 6,
          weightedNumber: Number(t.weightedNumber) || 480,
          calendarBlockId: (t as any).calendarBlockId,
        })),
      }));

      const previewResult = await classMilestoneApi.previewMilestones(
        classId,
        reqPayload,
      );
      if (previewResult?.milestones) {
        setMilestones(previewResult.milestones);
      }
    } catch (e) {
      console.warn("End date preview calculation error:", e);
    } finally {
      setPreviewing(false);
    }
  }

  // Handler: Change topic score / weight values
  function handleTopicFieldChange(
    milestoneIndex: number,
    topicIndex: number,
    field: "maxScore" | "passingScore" | "weightedNumber",
    val: number,
  ) {
    const updated = [...milestones];
    const targetTopic = {
      ...updated[milestoneIndex].topics[topicIndex],
      [field]: val,
    };
    updated[milestoneIndex].topics[topicIndex] = targetTopic;
    setMilestones(updated);
    setHasDirtyChanges(true);
  }

  // Handler: Change milestone parent date / checkpoint type
  function handleMilestoneFieldChange(
    milestoneIndex: number,
    field: "startDate" | "endDate" | "checkpointType",
    val: any,
  ) {
    const updated = [...milestones];
    const targetM = { ...updated[milestoneIndex], [field]: val };

    // Re-evaluate Over-scheduled flags for topics in this milestone
    if (field === "startDate" || field === "endDate") {
      const mStart = field === "startDate" ? val : targetM.startDate;
      const mEnd = field === "endDate" ? val : targetM.endDate;
      targetM.topics = (targetM.topics || []).map((t) => {
        let flag = t.flag;
        if (mStart && mEnd && t.startDate && t.endDate) {
          if (t.startDate < mStart || t.endDate > mEnd) {
            flag = "OVER_SCHEDULED";
          } else if (flag === "OVER_SCHEDULED") {
            flag = "NONE";
          }
        }
        return { ...t, flag };
      });
    }

    updated[milestoneIndex] = targetM;
    setMilestones(updated);
    setHasDirtyChanges(true);
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-muted-foreground">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span>Loading Budget & Operation Info...</span>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 p-6 text-center">
        <p className="text-destructive font-medium">
          Failed to load Budget & Operation Info for class {classCode}.
        </p>
        <Button variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Feedback Message */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border p-4 text-sm shadow-xs transition-all ${
            feedback.error
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.error ? (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={() => setFeedback(null)}
          >
            Close
          </Button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 1: OPERATING INFO                                                 */}
      {/* ========================================================================= */}
      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Accordion Header */}
        <button
          type="button"
          onClick={() => setIsOperatingExpanded(!isOperatingExpanded)}
          className="flex w-full items-center justify-between bg-slate-50/80 px-6 py-4 text-left transition-colors hover:bg-slate-100/80 dark:bg-slate-900/50 dark:hover:bg-slate-900"
        >
          <span className="text-base font-semibold text-slate-800 dark:text-slate-100">
            Operating Info
          </span>
          <span className="text-slate-500">
            {isOperatingExpanded ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </span>
        </button>

        {/* Accordion Body */}
        {isOperatingExpanded && (
          <div className="space-y-6 p-6">
            {/* Grid 3 Columns */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {/* Column 1: Actual Start Date & GPA Calculation */}
              <div className="space-y-6">
                <div>
                  <span className="block text-sm font-medium text-slate-600 dark:text-slate-400">
                    Actual Start Date
                  </span>
                  <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {data.actualStartDate
                      ? dayjs(data.actualStartDate).format("DD-MMM-YYYY")
                      : "Calendar not activated"}
                  </div>
                </div>

                {/* GPA Calculation with purple info icon */}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      GPA Calculation
                    </span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full bg-purple-600 text-[10px] font-bold text-white">
                            i
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs text-xs">
                          Graduation GPA formula based on topic marks,
                          discipline, bonus points, and penalty points.
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>

                  <div className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between max-w-[200px]">
                      <span>Topic Mark:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {topicMarkWeight}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between max-w-[200px]">
                      <span>Discipline Point:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {disciplinePointWeight}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between max-w-[200px]">
                      <span>Bonus Point:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {bonusPointWeight}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between max-w-[200px]">
                      <span>Penalty Point:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {penaltyPointWeight}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Column 2: Early Graduated Date */}
              <div className="space-y-6">
                <div>
                  <label
                    htmlFor="earlyGraduatedDate"
                    className="block text-sm font-medium text-slate-600 dark:text-slate-400"
                  >
                    Early Graduated Date
                  </label>
                  <div className="mt-1">
                    {editable ? (
                      <Input
                        id="earlyGraduatedDate"
                        type="date"
                        value={earlyGraduatedDate}
                        onChange={(e) => {
                          setEarlyGraduatedDate(e.target.value);
                          setHasDirtyChanges(true);
                        }}
                        className="max-w-[220px]"
                      />
                    ) : (
                      <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {earlyGraduatedDate
                          ? dayjs(earlyGraduatedDate).format("DD-MMM-YYYY")
                          : "—"}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Column 3: Actual End Date (DatePicker with Calendar icon) */}
              <div className="space-y-6">
                <div>
                  <label
                    htmlFor="actualEndDate"
                    className="block text-sm font-medium text-slate-600 dark:text-slate-400"
                  >
                    Actual End Date
                  </label>
                  <div className="mt-1">
                    {editable ? (
                      <div className="relative max-w-[220px]">
                        <Input
                          id="actualEndDate"
                          type="date"
                          value={actualEndDate}
                          onChange={(e) => {
                            setActualEndDate(e.target.value);
                            setHasDirtyChanges(true);
                          }}
                          className="pr-10"
                        />
                        <CalendarIcon className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
                      </div>
                    ) : (
                      <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {actualEndDate
                          ? dayjs(actualEndDate).format("DD-MMM-YYYY")
                          : "—"}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Button row: Config Topic Assessment and Switch Allocation Needs */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsConfigModalOpen(true)}
                className="gap-2 rounded-lg border-slate-300 shadow-xs hover:bg-slate-100 dark:border-slate-700"
              >
                <Sliders className="h-4 w-4 text-purple-600" />
                <span>Config Topic Assessment</span>
              </Button>

              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Has no allocation needs
                </span>
                <Switch
                  checked={hasNoAllocationNeeds}
                  disabled={!editable}
                  onCheckedChange={(checked) => {
                    setHasNoAllocationNeeds(checked);
                    setHasDirtyChanges(true);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SECTION 2: MILESTONE CONFIGURATION                                        */}
      {/* ========================================================================= */}
      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Accordion Header */}
        <div className="border-b bg-slate-50/80 px-6 py-4 dark:bg-slate-900/50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsMilestonesExpanded(!isMilestonesExpanded)}
                  className="flex items-center gap-2 text-left"
                >
                  <span className="text-base font-semibold text-slate-800 dark:text-slate-100">
                    Milestone Configuration
                  </span>
                  <span className="text-slate-500">
                    {isMilestonesExpanded ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </span>
                </button>
                {data.calendarVersionName && (
                  <Badge
                    variant="outline"
                    className="border-purple-300 bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
                  >
                    Calendar Version: {data.calendarVersionName}
                  </Badge>
                )}
                {previewing && (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-purple-600 animate-pulse">
                    <Sparkles className="h-3.5 w-3.5" />
                    Calculating Domino Schedule...
                  </span>
                )}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-400">
                Total Weighted Number:{" "}
                <span className="text-purple-700 dark:text-purple-400">
                  {totalWeightedNumber.toLocaleString()}
                </span>{" "}
                <span className="font-normal text-xs text-slate-500">
                  (~{Math.round(totalWeightedNumber / 60)} training hours)
                </span>
              </div>
            </div>

            {hasDirtyChanges && (
              <Badge className="bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100">
                Unsaved changes
              </Badge>
            )}
          </div>
        </div>

        {/* Accordion Body: Milestone 2-level Table */}
        {isMilestonesExpanded && (
          <div className="w-full overflow-x-auto">
            {milestones.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No milestone data available. Please create or activate a
                Calendar first.
              </div>
            ) : (
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-100/90 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
                    <th className="w-10 px-2 py-2.5 text-center">No.</th>
                    <th className="px-3 py-2.5">Name / Topic</th>
                    <th className="w-20 px-1 py-2.5 text-center">Baselined</th>
                    <th className="w-24 px-1 py-2.5 text-center">
                      <span className="block text-[11px] font-semibold uppercase leading-tight">
                        Checkpoint
                      </span>
                    </th>
                    <th className="w-20 px-1 py-2.5 text-center">
                      <span className="block text-[11px] font-semibold uppercase leading-tight">
                        Salary Paid
                      </span>
                    </th>
                    <th className="w-28 sm:w-32 px-1.5 py-2.5">Start Date</th>
                    <th className="w-28 sm:w-32 px-1.5 py-2.5">End Date</th>
                    <th className="w-16 px-1 py-2.5 text-center">
                      <span className="block text-[11px] font-semibold uppercase leading-tight">
                        Max
                      </span>
                    </th>
                    <th className="w-16 px-1 py-2.5 text-center">
                      <span className="block text-[11px] font-semibold uppercase leading-tight">
                        Passing
                      </span>
                    </th>
                    <th className="w-24 sm:w-28 px-2 py-2.5 text-right">
                      Weighted
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {milestones.map((milestone, mIdx) => {
                    const isExpanded =
                      expandedMilestones[milestone.milestoneKey] ?? true;
                    const isSalaryPaid = Boolean(milestone.salaryPaid);

                    return (
                      <React.Fragment key={milestone.milestoneKey || mIdx}>
                        {/* ======================================================= */}
                        {/* LEVEL 1: MILESTONE ROW (Parent Level - Gray Row)       */}
                        {/* ======================================================= */}
                        <tr className="bg-slate-50 font-semibold text-slate-800 hover:bg-slate-100/80 dark:bg-slate-900/60 dark:text-slate-200">
                          {/* No. */}
                          <td className="px-2 py-2.5 text-center font-bold">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedMilestones((prev) => ({
                                    ...prev,
                                    [milestone.milestoneKey]: !isExpanded,
                                  }))
                                }
                                className="text-slate-500 hover:text-slate-700 p-0.5"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <span className="text-xs">
                                {milestone.orderIndex || mIdx + 1}
                              </span>
                            </div>
                          </td>

                          {/* Name (e.g. Mar - 2026) */}
                          <td className="px-3 py-2.5">
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                              {milestone.name}
                            </span>
                          </td>

                          {/* Baselined */}
                          <td className="px-1 py-2.5 text-center">
                            {milestone.baselined ? (
                              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] px-1.5 py-0.5">
                                Baselined
                              </Badge>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>

                          {/* Checkpoint Type */}
                          <td className="px-1 py-2.5 text-center">
                            <span className="inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {milestone.checkpointType || "STANDARD"}
                            </span>
                          </td>

                          {/* Salary Paid */}
                          <td className="px-1 py-2.5 text-center">
                            <span
                              className={`text-xs font-semibold ${
                                isSalaryPaid
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-slate-500"
                              }`}
                            >
                              {isSalaryPaid ? "Yes" : "No"}
                            </span>
                          </td>

                          {/* Start Date */}
                          <td className="px-1.5 py-2.5">
                            {editable && !isSalaryPaid ? (
                              <Input
                                type="date"
                                value={milestone.startDate || ""}
                                onChange={(e) =>
                                  handleMilestoneFieldChange(
                                    mIdx,
                                    "startDate",
                                    e.target.value,
                                  )
                                }
                                className="h-7 text-xs px-1.5 w-full min-w-0"
                              />
                            ) : (
                              <span className="text-xs text-slate-700 dark:text-slate-300">
                                {milestone.startDate
                                  ? dayjs(milestone.startDate).format(
                                      "DD-MMM-YYYY",
                                    )
                                  : "—"}
                              </span>
                            )}
                          </td>

                          {/* End Date */}
                          <td className="px-1.5 py-2.5">
                            {editable && !isSalaryPaid ? (
                              <Input
                                type="date"
                                value={milestone.endDate || ""}
                                onChange={(e) =>
                                  handleMilestoneFieldChange(
                                    mIdx,
                                    "endDate",
                                    e.target.value,
                                  )
                                }
                                className="h-7 text-xs px-1.5 w-full min-w-0"
                              />
                            ) : (
                              <span className="text-xs text-slate-700 dark:text-slate-300">
                                {milestone.endDate
                                  ? dayjs(milestone.endDate).format(
                                      "DD-MMM-YYYY",
                                    )
                                  : "—"}
                              </span>
                            )}
                          </td>

                          {/* Empty cells for parent row */}
                          <td className="px-1 py-2.5 text-center text-slate-400 text-xs">
                            —
                          </td>
                          <td className="px-1 py-2.5 text-center text-slate-400 text-xs">
                            —
                          </td>
                          <td className="px-2 py-2.5 text-right font-bold text-slate-700 dark:text-slate-300 text-xs">
                            {(milestone.topics || [])
                              .reduce(
                                (s, t) => s + (Number(t.weightedNumber) || 0),
                                0,
                              )
                              .toLocaleString()}
                          </td>
                        </tr>

                        {/* ======================================================= */}
                        {/* LEVEL 2: TOPIC CHILD ROWS IN MILESTONE                 */}
                        {/* ======================================================= */}
                        {isExpanded &&
                          (milestone.topics || []).map((topic, tIdx) => {
                            const isOverScheduled =
                              topic.flag === "OVER_SCHEDULED";
                            const isNew = topic.flag === "NEW";

                            return (
                              <tr
                                key={topic.id || topic.topicCode || tIdx}
                                className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/40 ${
                                  isOverScheduled
                                    ? "bg-amber-50/40 dark:bg-amber-950/20"
                                    : ""
                                }`}
                              >
                                {/* No. */}
                                <td className="px-2 py-2 text-center text-xs text-slate-500">
                                  {tIdx + 1}
                                </td>

                                {/* Topic Title & Badges */}
                                <td className="px-3 py-2 font-medium">
                                  <div className="flex flex-col gap-1 min-w-0">
                                    <span
                                      className="text-slate-900 dark:text-slate-100 text-xs sm:text-sm break-words leading-tight"
                                      title={topic.topicName || topic.topicCode}
                                    >
                                      {topic.topicName || topic.topicCode}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {isOverScheduled && (
                                        <Badge
                                          variant="outline"
                                          className="gap-1 border-amber-300 bg-amber-100/90 text-amber-900 dark:bg-amber-950 dark:text-amber-200 text-[10px] font-semibold py-0 px-1.5"
                                        >
                                          <AlertTriangle className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                                          Over-scheduled Topic
                                        </Badge>
                                      )}
                                      {isNew && (
                                        <Badge
                                          variant="outline"
                                          className="border-emerald-300 bg-emerald-100 text-emerald-800 text-[10px] py-0 px-1.5"
                                        >
                                          New Topic
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                {/* Baselined cell (empty for sub-topic) */}
                                <td className="px-1 py-2 text-center text-xs text-slate-400">
                                  —
                                </td>

                                {/* Checkpoint Type (empty for sub-topic) */}
                                <td className="px-1 py-2 text-center text-xs text-slate-400">
                                  —
                                </td>

                                {/* Salary Paid (empty for sub-topic) */}
                                <td className="px-1 py-2 text-center text-xs text-slate-400">
                                  —
                                </td>

                                {/* Topic Start Date (Editable with Domino Preview) */}
                                <td className="px-1.5 py-2">
                                  {editable ? (
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Input
                                            type="date"
                                            value={topic.startDate || ""}
                                            onChange={(e) =>
                                              handleTopicStartDateChange(
                                                mIdx,
                                                tIdx,
                                                e.target.value,
                                              )
                                            }
                                            className="h-7 text-xs px-1.5 border-purple-200 focus-visible:ring-purple-500 w-full min-w-0"
                                          />
                                        </TooltipTrigger>
                                        <TooltipContent className="text-xs">
                                          Changing start date will automatically
                                          recalculate end date and cascade
                                          downstream topics.
                                        </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  ) : (
                                    <span className="text-xs text-slate-600">
                                      {topic.startDate
                                        ? dayjs(topic.startDate).format(
                                            "DD-MMM-YYYY",
                                          )
                                        : "—"}
                                    </span>
                                  )}
                                </td>

                                {/* Topic End Date */}
                                <td className="px-1.5 py-2">
                                  {editable ? (
                                    <Input
                                      type="date"
                                      value={topic.endDate || ""}
                                      onChange={(e) =>
                                        handleTopicEndDateChange(
                                          mIdx,
                                          tIdx,
                                          e.target.value,
                                        )
                                      }
                                      className="h-7 text-xs px-1.5 border-purple-200 focus-visible:ring-purple-500 w-full min-w-0"
                                      title="Changing end date will automatically update the training duration (Weighted Number)"
                                    />
                                  ) : (
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                      <span>
                                        {topic.endDate
                                          ? dayjs(topic.endDate).format(
                                              "DD-MMM-YYYY",
                                            )
                                          : "—"}
                                      </span>
                                    </div>
                                  )}
                                </td>

                                {/* Max Score */}
                                <td className="px-1 py-2 text-center">
                                  {editable ? (
                                    <Input
                                      type="number"
                                      step="0.1"
                                      min="1"
                                      max="100"
                                      value={topic.maxScore ?? 10}
                                      onChange={(e) =>
                                        handleTopicFieldChange(
                                          mIdx,
                                          tIdx,
                                          "maxScore",
                                          parseFloat(e.target.value) || 0,
                                        )
                                      }
                                      className="h-7 w-12 text-center text-xs mx-auto px-1"
                                    />
                                  ) : (
                                    <span className="text-xs">
                                      {topic.maxScore}
                                    </span>
                                  )}
                                </td>

                                {/* Passing Score */}
                                <td className="px-1 py-2 text-center">
                                  {editable ? (
                                    <Input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      max={topic.maxScore || 10}
                                      value={topic.passingScore ?? 6}
                                      onChange={(e) =>
                                        handleTopicFieldChange(
                                          mIdx,
                                          tIdx,
                                          "passingScore",
                                          parseFloat(e.target.value) || 0,
                                        )
                                      }
                                      className="h-7 w-12 text-center text-xs mx-auto px-1"
                                    />
                                  ) : (
                                    <span className="text-xs">
                                      {topic.passingScore}
                                    </span>
                                  )}
                                </td>

                                {/* Weighted Number */}
                                <td className="px-2 py-2 text-right font-medium">
                                  {editable ? (
                                    <Input
                                      type="number"
                                      step="60"
                                      min="0"
                                      value={topic.weightedNumber ?? 480}
                                      onChange={(e) =>
                                        handleTopicFieldChange(
                                          mIdx,
                                          tIdx,
                                          "weightedNumber",
                                          parseInt(e.target.value, 10) || 0,
                                        )
                                      }
                                      className="h-7 w-16 sm:w-20 text-right text-xs ml-auto font-semibold text-slate-800 px-1.5"
                                    />
                                  ) : (
                                    <span className="text-xs font-semibold">
                                      {topic.weightedNumber}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* FOOTER ACTIONS                                                            */}
      {/* ========================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate("/classes")}
          className="gap-2 rounded-lg border-slate-300 shadow-xs hover:bg-slate-100 dark:border-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Class List</span>
        </Button>

        <div className="flex items-center gap-3">
          {hasDirtyChanges && (
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={() => {
                if (data) {
                  setMilestones(data.milestones || []);
                  setActualEndDate(data.actualEndDate || "");
                  setEarlyGraduatedDate(data.earlyGraduatedDate || "");
                  setTopicMarkWeight(data.topicMarkWeight ?? 70);
                  setDisciplinePointWeight(data.disciplinePointWeight ?? 30);
                  setBonusPointWeight(data.bonusPointWeight ?? 10);
                  setPenaltyPointWeight(data.penaltyPointWeight ?? 20);
                  setHasNoAllocationNeeds(Boolean(data.hasNoAllocationNeeds));
                  setHasDirtyChanges(false);
                }
              }}
              className="gap-1.5 text-xs text-slate-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Discard changes</span>
            </Button>
          )}

          <Button
            type="button"
            disabled={!editable || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            className="gap-2 rounded-lg bg-purple-600 px-6 py-2 font-medium text-white shadow-md hover:bg-purple-700 focus-visible:ring-purple-500"
          >
            <Save className="h-4 w-4" />
            <span>{saveMutation.isPending ? "Saving..." : "Save changes"}</span>
          </Button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: Config Topic Assessment (GPA Calculation Weights)                  */}
      {/* ========================================================================= */}
      <Dialog open={isConfigModalOpen} onOpenChange={setIsConfigModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Config Topic Assessment & GPA Weights</DialogTitle>
            <DialogDescription>
              Adjust percentage weights (%) for calculating graduation GPA for
              trainees in class.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 items-center gap-4">
              <label htmlFor="topicMarkWeight" className="text-sm font-medium">
                Topic Mark Weight (%):
              </label>
              <Input
                id="topicMarkWeight"
                type="number"
                min="0"
                max="100"
                value={topicMarkWeight}
                onChange={(e) => {
                  setTopicMarkWeight(parseFloat(e.target.value) || 0);
                  setHasDirtyChanges(true);
                }}
              />
            </div>

            <div className="grid grid-cols-2 items-center gap-4">
              <label
                htmlFor="disciplinePointWeight"
                className="text-sm font-medium"
              >
                Discipline Point Weight (%):
              </label>
              <Input
                id="disciplinePointWeight"
                type="number"
                min="0"
                max="100"
                value={disciplinePointWeight}
                onChange={(e) => {
                  setDisciplinePointWeight(parseFloat(e.target.value) || 0);
                  setHasDirtyChanges(true);
                }}
              />
            </div>

            <div className="grid grid-cols-2 items-center gap-4">
              <label htmlFor="bonusPointWeight" className="text-sm font-medium">
                Bonus Point Weight (%):
              </label>
              <Input
                id="bonusPointWeight"
                type="number"
                min="0"
                max="100"
                value={bonusPointWeight}
                onChange={(e) => {
                  setBonusPointWeight(parseFloat(e.target.value) || 0);
                  setHasDirtyChanges(true);
                }}
              />
            </div>

            <div className="grid grid-cols-2 items-center gap-4">
              <label
                htmlFor="penaltyPointWeight"
                className="text-sm font-medium"
              >
                Penalty Point Weight (%):
              </label>
              <Input
                id="penaltyPointWeight"
                type="number"
                min="0"
                max="100"
                value={penaltyPointWeight}
                onChange={(e) => {
                  setPenaltyPointWeight(parseFloat(e.target.value) || 0);
                  setHasDirtyChanges(true);
                }}
              />
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
              Total standard weight:{" "}
              <span className="font-semibold text-purple-700 dark:text-purple-300">
                Topic Mark ({topicMarkWeight}%) + Discipline (
                {disciplinePointWeight}%) = 100%
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsConfigModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-purple-600 hover:bg-purple-700 text-white"
              onClick={() => {
                setIsConfigModalOpen(false);
                setFeedback({
                  message:
                    "GPA weights updated in current session. Click 'Save changes' to save to database.",
                  error: false,
                });
              }}
            >
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
