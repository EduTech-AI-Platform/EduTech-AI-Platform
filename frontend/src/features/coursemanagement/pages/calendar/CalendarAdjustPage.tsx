import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Loader2,
  Plus,
  RefreshCw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { calendarApi, calendarQueryKeys, type SlotSectionOption } from "../../api/calendar.api";
import {
  getClassTrainingFormatOptions,
  getClassUserOptions,
  trainingClassLookupQueryKeys,
} from "../../api/training-class-lookups.api";
import { trainingRoomApi, trainingRoomQueryKeys } from "../../api/training-room.api";
import type { TrainingRoomOption } from "../../types/training-room.types";
import { CalendarStatusBadge } from "../../components/calendar/CalendarStatusBadge";
import { SaveAsNewVersionModal } from "../../components/calendar/SaveAsNewVersionModal";
import { RemoveDayConfirmModal } from "../../components/calendar/RemoveDayConfirmModal";
import { SortableBlockCard } from "../../components/calendar/SortableBlockCard";
import { AddTopicWithSyllabusModal } from "../../components/calendar/add-topic/AddTopicWithSyllabusModal";
import { AddTopicWithoutSyllabusModal } from "../../components/calendar/add-topic/AddTopicWithoutSyllabusModal";
import { AddRecurrentTopicModal } from "../../components/calendar/add-topic/AddRecurrentTopicModal";
import { AddActivitiesForMultipleDaysModal } from "../../components/calendar/add-topic/AddActivitiesForMultipleDaysModal";
import { AddEventDayForMultipleDaysModal } from "../../components/calendar/add-topic/AddEventDayForMultipleDaysModal";
import type { TrainingFormatOption } from "../../components/calendar/DayActivitiesEditor";
import type {
  CalendarRecalculatePreviewRequest,
  CalendarSaveAsNewRequest,
  CalendarSaveDraftRequest,
  EditableActivity,
  EditableBlock,
  EditableDay,
} from "../../types/calendar.types";
import {
  autoAssignSections,
  countValidationErrors,
  createDefaultActivitiesForDay,
  guessContributionType,
  mergePreview,
  newUid,
  sectionsForDay,
  toEditableBlocks,
  toPayloadBlocks,
  type UserOption,
} from "../../utils/calendar-editor.utils";

export function CalendarAdjustPage() {
  const { classId, versionId } = useParams<{ classId: string; versionId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const cId = Number(classId);
  const vId = Number(versionId);

  // Load calendar detail
  const { data: initialDetail, isLoading: isLoadingDetail } = useQuery({
    queryKey: calendarQueryKeys.detail(vId),
    queryFn: () => calendarApi.getDetail(vId),
    enabled: Boolean(vId),
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });

  // Load slot patterns options
  const { data: slotPatterns = [] } = useQuery({
    queryKey: calendarQueryKeys.slotPatterns,
    queryFn: () => calendarApi.getSlotPatterns(),
  });

  // State for editable blocks
  const [actualStartDate, setActualStartDate] = useState<string>("");
  const [blocks, setBlocks] = useState<EditableBlock[]>([]);
  const blocksRef = useRef<EditableBlock[]>(blocks);
  blocksRef.current = blocks;
  const [isDirty, setIsDirty] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const [extractingDayUid, setExtractingDayUid] = useState<string | null>(null);
  const recalcSeq = useRef(0);
  const initializedVersionRef = useRef<number | null>(null);

  // Modals state
  const [saveAsNewOpen, setSaveAsNewOpen] = useState(false);
  const [removeDayTarget, setRemoveDayTarget] = useState<{
    blockIdx: number;
    dayIdx: number;
    dayNo: number;
    dayName: string;
  } | null>(null);

  // Add Topic & Activities 5 options modals state
  const [addWithSyllabusOpen, setAddWithSyllabusOpen] = useState(false);
  const [addWithoutSyllabusOpen, setAddWithoutSyllabusOpen] = useState(false);
  const [addRecurrentOpen, setAddRecurrentOpen] = useState(false);
  const [addActivitiesOpen, setAddActivitiesOpen] = useState(false);
  const [addEventDaysOpen, setAddEventDaysOpen] = useState(false);

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  // Initialize editable state from query data
  useEffect(() => {
    if (initialDetail && initializedVersionRef.current !== initialDetail.id) {
      initializedVersionRef.current = initialDetail.id;
      setActualStartDate(initialDetail.actualLearningStartDate || "");
      const loadedBlocks = toEditableBlocks(initialDetail);
      setBlocks(loadedBlocks);
      blocksRef.current = loadedBlocks;
      setIsDirty(false);
    }
  }, [initialDetail]);

  // Warn before leaving page if there are unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  /* ------------------------------------------------------------------ */
  /* Lookups: sections per slot pattern, staff (PIC/Trainer/Mentor), formats */
  /* ------------------------------------------------------------------ */

  const patternIds = useMemo(
    () =>
      Array.from(
        new Set(blocks.map((b) => b.slotPatternId).filter((id): id is number => Boolean(id)))
      ),
    [blocks]
  );

  const sectionQueries = useQueries({
    queries: patternIds.map((id) => ({
      queryKey: calendarQueryKeys.slotSections(id),
      queryFn: () => calendarApi.getSlotSections(id),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const sectionsByPattern: Record<number, SlotSectionOption[]> = {};
  patternIds.forEach((id, i) => {
    sectionsByPattern[id] = sectionQueries[i]?.data ?? [];
  });

  const getDaySections = (block: EditableBlock, day: EditableDay): SlotSectionOption[] =>
    block.slotPatternId ? sectionsForDay(sectionsByPattern[block.slotPatternId], day.dayOfWeek) : [];

  const staffsQuery = useQuery({
    queryKey: calendarQueryKeys.classStaffs(cId),
    queryFn: () => calendarApi.getClassStaffs(cId),
    enabled: Boolean(cId),
    retry: false,
  });

  // Fallback when no staff has been assigned to the class yet
  const noClassStaff = staffsQuery.isFetched && (staffsQuery.data?.length ?? 0) === 0;
  const usersQuery = useQuery({
    queryKey: trainingClassLookupQueryKeys.users,
    queryFn: getClassUserOptions,
    enabled: noClassStaff,
    retry: false,
  });

  const formatsQuery = useQuery({
    queryKey: calendarQueryKeys.trainingFormats,
    queryFn: getClassTrainingFormatOptions,
    retry: false,
  });

  const roomsQuery = useQuery({
    queryKey: trainingRoomQueryKeys.active,
    queryFn: () => trainingRoomApi.getActiveRooms(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const { data: occupiedRooms = [] } = useQuery({
    queryKey: calendarQueryKeys.occupiedRooms(vId),
    queryFn: () => calendarApi.getOccupiedRooms(vId),
    enabled: Boolean(vId),
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });

  const userOptions: UserOption[] = useMemo(() => {
    const map = new Map<number, string>();
    (staffsQuery.data ?? []).forEach((s) =>
      map.set(s.userId, s.userFullName || s.userEmail || `User #${s.userId}`)
    );
    if (noClassStaff) {
      (usersQuery.data ?? []).forEach((u) => {
        if (u.id == null) return;
        const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || u.email || `User #${u.id}`;
        map.set(u.id, name);
      });
    }
    // Always keep people that are already assigned in the current calendar selectable
    initialDetail?.calendarBlocks.forEach((b) => {
      [...b.trainers, ...b.mentors].forEach((u) => {
        if (!map.has(u.id)) map.set(u.id, u.fullName);
      });
      b.calendarDays.forEach((d) =>
        d.scheduledActivities.forEach((a) => {
          if (a.picId && !map.has(a.picId)) map.set(a.picId, a.picName || `User #${a.picId}`);
        })
      );
    });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [staffsQuery.data, usersQuery.data, noClassStaff, initialDetail]);

  const formatOptions: TrainingFormatOption[] = useMemo(
    () =>
      (formatsQuery.data ?? [])
        .filter((f) => f.id != null)
        .map((f) => ({ id: f.id as number, name: f.name })),
    [formatsQuery.data]
  );

  const roomOptions: TrainingRoomOption[] = useMemo(() => {
    const list = [...(roomsQuery.data ?? [])];
    const existingIds = new Set(list.map((r) => r.id));
    initialDetail?.calendarBlocks.forEach((b) => {
      b.calendarDays.forEach((d) => {
        d.scheduledActivities.forEach((a) => {
          if (a.trainingRoomId && !existingIds.has(a.trainingRoomId)) {
            existingIds.add(a.trainingRoomId);
            list.push({
              id: a.trainingRoomId,
              code: a.trainingRoomCode || `ROOM_${a.trainingRoomId}`,
              name: a.trainingRoomName || a.venue || `Room #${a.trainingRoomId}`,
            });
          }
        });
      });
    });
    return list;
  }, [roomsQuery.data, initialDetail]);

  /* ------------------------------------------------------------------ */
  /* Recalculate (domino effect)                                         */
  /* ------------------------------------------------------------------ */

  const triggerRecalculate = async (
    newBlocks: EditableBlock[],
    newStartDate: string = actualStartDate
  ) => {
    // Optimistic update so the UI reacts immediately; dates are refreshed below.
    setBlocks(newBlocks);
    blocksRef.current = newBlocks;
    setIsDirty(true);

    const seq = ++recalcSeq.current;
    try {
      setIsRecalculating(true);
      const payload: CalendarRecalculatePreviewRequest = {
        actualLearningStartDate: newStartDate || undefined,
        blocks: toPayloadBlocks(newBlocks, roomOptions),
      };
      console.log("[CalendarAdjust] Recalculate Preview Payload:", payload);
      const preview = await calendarApi.previewRecalculate(vId, payload);
      if (seq !== recalcSeq.current) return; // a newer recalculation is in flight
      setBlocks((prev) => {
        const merged = mergePreview(prev, preview);
        blocksRef.current = merged;
        return merged;
      });
    } catch {
      toast.error("Failed to recalculate preview dates.");
    } finally {
      if (seq === recalcSeq.current) setIsRecalculating(false);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Immutable state helpers                                             */
  /* ------------------------------------------------------------------ */

  const patchBlock = (bIdx: number, patch: Partial<EditableBlock>) => {
    setBlocks((prev) => {
      const next = prev.map((b, i) => (i === bIdx ? { ...b, ...patch } : b));
      blocksRef.current = next;
      return next;
    });
    setIsDirty(true);
  };

  const patchDay = (bIdx: number, dIdx: number, patch: Partial<EditableDay>) => {
    setBlocks((prev) => {
      const next = prev.map((b, i) =>
        i !== bIdx
          ? b
          : { ...b, days: b.days.map((d, j) => (j === dIdx ? { ...d, ...patch } : d)) }
      );
      blocksRef.current = next;
      console.log(
        `[CalendarAdjustPage] patchDay applied to block[${bIdx}].days[${dIdx}], activities:`,
        patch.activities?.map((a) => ({
          name: a.name,
          trainingRoomId: a.trainingRoomId,
          trainingRoomCode: a.trainingRoomCode,
          trainingRoomName: a.trainingRoomName,
          venue: a.venue,
        }))
      );
      return next;
    });
    setIsDirty(true);
  };

  // Reordering blocks with Drag & Drop
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = blocks.findIndex((b) => b.uid === active.id);
    const newIndex = blocks.findIndex((b) => b.uid === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(blocks, oldIndex, newIndex);
    const reindexed = reordered.map((b, idx) => ({ ...b, sequenceNo: idx + 1 }));

    // Reset prerequisite if any dependency is now placed at or after the dependent block
    let resetCount = 0;
    const validated = reindexed.map((b, bIdx) => {
      if (!b.prerequisiteBlockId) return b;
      const prereqIdx = reindexed.findIndex(
        (pb) => pb.id === b.prerequisiteBlockId || (pb.id == null && pb.sequenceNo === b.prerequisiteBlockId)
      );
      if (prereqIdx === -1 || prereqIdx >= bIdx) {
        resetCount++;
        return { ...b, prerequisiteBlockId: undefined };
      }
      return b;
    });

    if (resetCount > 0) {
      toast.info(`Reset prerequisite for ${resetCount} module(s) due to order reordering.`);
    }

    void triggerRecalculate(validated);
  };

  const handleAddBlock = (newBlock: EditableBlock, insertAfterIndex?: number) => {
    let updated: EditableBlock[];
    if (insertAfterIndex !== undefined) {
      const insertAt = insertAfterIndex === -1 ? 0 : insertAfterIndex + 1;
      updated = [
        ...blocks.slice(0, insertAt),
        newBlock,
        ...blocks.slice(insertAt),
      ];
    } else {
      updated = [...blocks, newBlock];
    }
    const reindexed = updated.map((b, idx) => ({ ...b, sequenceNo: idx + 1 }));
    void triggerRecalculate(reindexed);
  };

  const handleAddActivitiesToDays = (
    blockUid: string,
    dayUids: string[],
    template: Omit<EditableActivity, "uid" | "orderNo">
  ) => {
    const updated = blocks.map((b) => {
      if (b.uid !== blockUid) return b;
      return {
        ...b,
        days: b.days.map((d) => {
          if (!dayUids.includes(d.uid)) return d;
          const newAct: EditableActivity = {
            ...template,
            uid: newUid("a"),
            orderNo: d.activities.length + 1,
          };
          const acts = [...d.activities, newAct];
          return {
            ...d,
            activities: autoAssignSections(acts, getDaySections(b, d)),
          };
        }),
      };
    });
    setBlocks(updated);
    blocksRef.current = updated;
    setIsDirty(true);
  };

  // Change slot pattern for a block
  const handleSlotPatternChange = (blockIdx: number, newSlotPatternId: number) => {
    const newBlocks = blocks.map((b, i) =>
      i === blockIdx ? { ...b, slotPatternId: newSlotPatternId, startSectionNo: 1 } : b
    );
    void triggerRecalculate(newBlocks);
  };

  // Change start section for a block (enables instant parallel scheduling preview)
  const handleStartSectionChange = (blockIdx: number, newStartSectionNo: number) => {
    const newBlocks = blocks.map((b, i) => {
      if (i !== blockIdx) return b;
      const patternSecs = b.slotPatternId ? sectionsByPattern[b.slotPatternId] ?? [] : [];
      const validSecs = patternSecs.filter((s) => s.sectionNo >= newStartSectionNo);
      const updatedDays = b.days.map((d) => {
        const dSecs = sectionsForDay(validSecs, d.dayOfWeek);
        return {
          ...d,
          activities: dSecs.length > 0 ? autoAssignSections(d.activities, dSecs) : d.activities,
        };
      });
      return { ...b, startSectionNo: newStartSectionNo, days: updatedDays };
    });
    void triggerRecalculate(newBlocks);
  };

  // Change prerequisite module for a block
  const handlePrerequisiteChange = (blockIdx: number, prerequisiteBlockId?: number) => {
    const newBlocks = blocks.map((b, i) =>
      i === blockIdx ? { ...b, prerequisiteBlockId } : b
    );
    void triggerRecalculate(newBlocks);
  };

  // Toggle Fixed Date
  const handleToggleFixedDate = (blockIdx: number, dayIdx: number, checked: boolean) => {
    const newBlocks = blocks.map((b, i) =>
      i !== blockIdx
        ? b
        : {
            ...b,
            days: b.days.map((d, j) => (j === dayIdx ? { ...d, isFixedDate: checked } : d)),
          }
    );
    void triggerRecalculate(newBlocks);
  };

  // Add Day (S052)
  const handleAddDay = (blockIdx: number) => {
    const block = blocks[blockIdx];
    const nextDayNo = block.days.length + 1;
    const sections = block.slotPatternId
      ? sectionsForDay(sectionsByPattern[block.slotPatternId], undefined)
      : [];

    const newDay: EditableDay = {
      uid: newUid("d"),
      dayNo: nextDayNo,
      name: `Review & Evaluation ${nextDayNo}`,
      isOffDay: false,
      isFixedDate: false,
      activities: createDefaultActivitiesForDay(sections, `Day ${nextDayNo}`),
    };

    const newBlocks = blocks.map((b, i) =>
      i === blockIdx ? { ...b, days: [...b.days, newDay] } : b
    );
    setExpandedDays((prev) => ({ ...prev, [newDay.uid]: true }));
    void triggerRecalculate(newBlocks);
    toast.success(`Day ${nextDayNo} added to ${block.title || "block"}.`);
  };

  // Remove Day (S053)
  const confirmRemoveDay = () => {
    if (!removeDayTarget) return;
    const { blockIdx, dayIdx } = removeDayTarget;
    const newBlocks = blocks.map((b, i) =>
      i !== blockIdx
        ? b
        : {
            ...b,
            days: b.days.filter((_, j) => j !== dayIdx).map((d, idx) => ({ ...d, dayNo: idx + 1 })),
          }
    );

    void triggerRecalculate(newBlocks);
    setRemoveDayTarget(null);
    toast.success("Day removed successfully. Schedule shifted domino.");
  };

  // Extract Activities: reload the original activities of the day's source topic session
  const handleExtractActivities = async (blockIdx: number, dayIdx: number) => {
    const block = blocks[blockIdx];
    const day = block.days[dayIdx];
    if (!day.sourceTopicSessionId) {
      toast.info("This day has no source session in the topic outline.");
      return;
    }
    if (
      day.activities.length > 0 &&
      !window.confirm("Replace the current activities with the original ones from the topic outline?")
    ) {
      return;
    }

    try {
      setExtractingDayUid(day.uid);
      const source = await calendarApi.getTopicSessionActivities(day.sourceTopicSessionId);
      if (source.length === 0) {
        toast.info("The topic outline has no activity for this session.");
        return;
      }
      const mapped: EditableActivity[] = source.map((s, idx) => ({
        uid: newUid("a"),
        orderNo: idx + 1,
        name: s.content,
        contributionType: guessContributionType(s.content),
        trainingFormatId: s.trainingFormatId,
        durationMinutes: s.durationMinutes,
        notes: s.materialsNote ?? undefined,
        sourceTopicActivityId: s.id,
      }));
      patchDay(blockIdx, dayIdx, {
        activities: autoAssignSections(mapped, getDaySections(block, day)),
      });
      toast.success(`Extracted ${mapped.length} activities from the topic outline.`);
    } catch {
      toast.error("Failed to extract activities.");
    } finally {
      setExtractingDayUid(null);
    }
  };

  const errorCount = countValidationErrors(blocks, getDaySections);
  const hasErrors = errorCount > 0;

  // Save Draft Mutation
  const saveDraftMutation = useMutation({
    mutationFn: (blocksToSave?: EditableBlock[]) => {
      const currentBlocks =
        blocksToSave && blocksToSave.length > 0
          ? blocksToSave
          : (blocks && blocks.length > 0 ? blocks : blocksRef.current);
      console.log(
        "[CalendarAdjust] Save Draft blocks to persist:",
        currentBlocks.map((b) => ({
          title: b.title,
          days: b.days.map((d) => ({
            name: d.name,
            activities: d.activities.map((a) => ({
              name: a.name,
              trainingRoomId: a.trainingRoomId,
              trainingRoomCode: a.trainingRoomCode,
              trainingRoomName: a.trainingRoomName,
              venue: a.venue,
            })),
          })),
        }))
      );
      const payload: CalendarSaveDraftRequest = {
        actualLearningStartDate: actualStartDate || undefined,
        blocks: toPayloadBlocks(currentBlocks, roomOptions),
      };
      console.log("[CalendarAdjust] Save Draft (PUT) Payload:", payload);
      return calendarApi.saveDraft(vId, payload);
    },
    onSuccess: (savedDetail) => {
      queryClient.setQueryData(calendarQueryKeys.detail(vId), savedDetail);
      toast.success("Calendar draft changes saved successfully!");
      setIsDirty(false);
      void queryClient.invalidateQueries({ queryKey: calendarQueryKeys.detail(vId) });
      navigate(`/classes/${cId}/calendars/${vId}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to save draft changes.");
    },
  });

  // Save as New Version Mutation
  const saveAsNewMutation = useMutation({
    mutationFn: ({
      historyChange,
      blocksToSave,
    }: {
      historyChange: string;
      blocksToSave?: EditableBlock[];
    }) => {
      const currentBlocks =
        blocksToSave && blocksToSave.length > 0
          ? blocksToSave
          : (blocks && blocks.length > 0 ? blocks : blocksRef.current);
      console.log(
        "[CalendarAdjust] Save As New blocks to persist:",
        currentBlocks.map((b) => ({
          title: b.title,
          days: b.days.map((d) => ({
            name: d.name,
            activities: d.activities.map((a) => ({
              name: a.name,
              trainingRoomId: a.trainingRoomId,
              trainingRoomCode: a.trainingRoomCode,
              trainingRoomName: a.trainingRoomName,
              venue: a.venue,
            })),
          })),
        }))
      );
      const payload: CalendarSaveAsNewRequest = {
        historyChange,
        actualLearningStartDate: actualStartDate || undefined,
        blocks: toPayloadBlocks(currentBlocks, roomOptions),
      };
      console.log("[CalendarAdjust] Save As New Version (POST) Payload:", payload);
      return calendarApi.saveAsNew(vId, payload);
    },
    onSuccess: (newVersion) => {
      queryClient.setQueryData(calendarQueryKeys.detail(newVersion.id), newVersion);
      toast.success(`New version ${newVersion.version} created successfully!`);
      setSaveAsNewOpen(false);
      void queryClient.invalidateQueries({ queryKey: calendarQueryKeys.versions(cId) });
      navigate(`/classes/${cId}/calendars/${newVersion.id}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to create new version.");
    },
  });

  // Reload from Topic Syllabus Mutation
  const reloadMutation = useMutation({
    mutationFn: () => calendarApi.reloadFromSyllabus(vId),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["class_activity"] });
      toast.success("Calendar reloaded from latest Topic Syllabus successfully!");
      setActualStartDate(data.actualLearningStartDate || "");
      const loaded = toEditableBlocks(data);
      setBlocks(loaded);
      blocksRef.current = loaded;
      setIsDirty(false);
      void queryClient.invalidateQueries({ queryKey: calendarQueryKeys.detail(vId) });
      void queryClient.invalidateQueries({ queryKey: calendarQueryKeys.versions(cId) });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to reload from syllabus.");
    },
  });

  const isActive = initialDetail?.status === "ACTIVE";

  return (
    <MainLayout
      pathName={{
        classes: "Class List",
        detail: "Class Details",
        calendar: "Calendar Adjust",
      }}
    >
      <div className="w-full space-y-6 pb-20">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => navigate(`/classes/${cId}/calendars/${vId}`)}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight">Calendar Adjust</h1>
                {initialDetail && (
                  <>
                    <Badge variant="outline" className="font-mono text-xs font-semibold">
                      v{initialDetail.version}
                    </Badge>
                    <CalendarStatusBadge status={initialDetail.status} />
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Customizing calendar schedule and activities before activation
              </p>
            </div>
          </div>

          {/* Header Action: Learning Start Date + Reload from Syllabus + Add New Topic & Activities Menu */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="actualStartDate" className="text-xs font-semibold whitespace-nowrap">
                Learning Start Date:
              </Label>
              <Input
                id="actualStartDate"
                type="date"
                className="w-40 h-8 text-xs font-medium"
                value={actualStartDate}
                onChange={(e) => {
                  setActualStartDate(e.target.value);
                  void triggerRecalculate(blocks, e.target.value);
                }}
              />
            </div>

            {!isActive && (
              <Button
                variant="outline"
                size="sm"
                className="text-xs gap-1.5 h-8 font-medium"
                disabled={reloadMutation.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      "Are you sure you want to reload all calendar blocks and activities from latest Topic Outline? Custom changes will be reset."
                    )
                  ) {
                    reloadMutation.mutate();
                  }
                }}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${reloadMutation.isPending ? "animate-spin" : ""}`}
                />
                <span>Reload from Topic Syllabus</span>
              </Button>
            )}

            {/* Dropdown Menu 5 Options - TC020 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="bg-primary hover:bg-primary/90 text-white font-semibold text-xs h-8 gap-1.5 px-3.5 shadow-sm">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add New Topic & Activities</span>
                  <ChevronDown className="h-3 w-3 ml-0.5 opacity-80" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 p-1.5 shadow-xl">
                <DropdownMenuItem
                  className="text-xs py-2 cursor-pointer font-medium"
                  onClick={() => setAddWithSyllabusOpen(true)}
                >
                  Add topic with syllabus
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-xs py-2 cursor-pointer font-medium"
                  onClick={() => setAddWithoutSyllabusOpen(true)}
                >
                  Add new topic without syllabus
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-xs py-2 cursor-pointer font-medium"
                  onClick={() => setAddRecurrentOpen(true)}
                >
                  Add recurrent topic
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-xs py-2 cursor-pointer font-medium"
                  onClick={() => setAddActivitiesOpen(true)}
                >
                  Add activities for multiple days
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-xs py-2 cursor-pointer font-medium"
                  onClick={() => setAddEventDaysOpen(true)}
                >
                  Add event day for multiple days
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Notice for ACTIVE versions */}
        {isActive && (
          <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Notice:</strong> This calendar version is currently <strong>ACTIVE</strong>.
              Direct overwriting is locked to prevent affecting ongoing operations. Please click{" "}
              <strong>"Save as New Version"</strong> to save your changes into a new DRAFT.
            </div>
          </div>
        )}

        {isLoadingDetail && (
          <div className="flex items-center justify-center p-20 text-muted-foreground gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span>Loading schedule blocks...</span>
          </div>
        )}

        {/* Blocks Adjust List with Drag & Drop */}
        {!isLoadingDetail && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={blocks.map((b) => b.uid)} strategy={verticalListSortingStrategy}>
              <div className="space-y-6">
                {blocks.map((block, bIdx) => (
                  <SortableBlockCard
                    key={block.uid}
                    block={block}
                    bIdx={bIdx}
                    blocks={blocks}
                    slotPatterns={slotPatterns}
                    sectionsByPattern={sectionsByPattern}
                    userOptions={userOptions}
                    formatOptions={formatOptions}
                    roomOptions={roomOptions}
                    occupiedRooms={occupiedRooms}
                    expandedDays={expandedDays}
                    extractingDayUid={extractingDayUid}
                    getDaySections={getDaySections}
                    onPatchBlock={patchBlock}
                    onPatchDay={patchDay}
                    onSlotPatternChange={handleSlotPatternChange}
                    onStartSectionChange={handleStartSectionChange}
                    onPrerequisiteChange={handlePrerequisiteChange}
                    onToggleFixedDate={handleToggleFixedDate}
                    onToggleExpandDay={(uid) =>
                      setExpandedDays((prev) => ({ ...prev, [uid]: !prev[uid] }))
                    }
                    onExtractActivities={handleExtractActivities}
                    onAddDay={handleAddDay}
                    onRemoveDay={setRemoveDayTarget}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

        {/* Sticky Footer Bar with Save Options */}
        <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-4 border-t bg-background/95 backdrop-blur-xs px-6 py-3 shadow-lg sm:px-12">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(`/classes/${cId}/calendars/${vId}`)}
          >
            Cancel
          </Button>

          <div className="flex items-center gap-3">
            {hasErrors && (
              <span className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                <AlertCircle className="h-4 w-4" />
                {errorCount} required field{errorCount > 1 ? "s" : ""} missing
              </span>
            )}

            {/* Save changes (direct overwrite for DRAFT) */}
            {!isActive && (
              <Button
                type="button"
                variant="outline"
                disabled={saveDraftMutation.isPending || isRecalculating || hasErrors}
                onClick={() => saveDraftMutation.mutate(blocks)}
                className="gap-2"
              >
                {saveDraftMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save changes
              </Button>
            )}

            {/* Save as New Version (available for both, mandatory for ACTIVE) */}
            <Button
              type="button"
              className={isActive ? "bg-primary" : "bg-emerald-600 hover:bg-emerald-700 text-white"}
              onClick={() => setSaveAsNewOpen(true)}
              disabled={isRecalculating || saveAsNewMutation.isPending || hasErrors}
            >
              Save as New Version
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Confirm Remove Day (S053) */}
      <RemoveDayConfirmModal
        open={removeDayTarget !== null}
        dayNo={removeDayTarget?.dayNo}
        dayName={removeDayTarget?.dayName}
        onOpenChange={(open) => !open && setRemoveDayTarget(null)}
        onConfirm={confirmRemoveDay}
      />

      {/* Modal Save as New Version (S046) */}
      <SaveAsNewVersionModal
        open={saveAsNewOpen}
        pending={saveAsNewMutation.isPending}
        onOpenChange={setSaveAsNewOpen}
        onConfirm={(reason) =>
          saveAsNewMutation.mutate({ historyChange: reason, blocksToSave: blocks })
        }
      />

      {/* 5 Modals for "Add New Topic & Activities" (TC020 / FAMS Options) */}
      <AddTopicWithSyllabusModal
        open={addWithSyllabusOpen}
        onOpenChange={setAddWithSyllabusOpen}
        slotPatterns={slotPatterns}
        existingBlocks={blocks}
        onAddBlock={handleAddBlock}
      />

      <AddTopicWithoutSyllabusModal
        open={addWithoutSyllabusOpen}
        onOpenChange={setAddWithoutSyllabusOpen}
        slotPatterns={slotPatterns}
        existingBlocks={blocks}
        onAddBlock={handleAddBlock}
      />

      <AddRecurrentTopicModal
        open={addRecurrentOpen}
        onOpenChange={setAddRecurrentOpen}
        slotPatterns={slotPatterns}
        existingBlocks={blocks}
        onAddBlock={handleAddBlock}
      />

      <AddActivitiesForMultipleDaysModal
        open={addActivitiesOpen}
        onOpenChange={setAddActivitiesOpen}
        blocks={blocks}
        userOptions={userOptions}
        formatOptions={formatOptions}
        roomOptions={roomOptions}
        onAddActivitiesToDays={handleAddActivitiesToDays}
      />

      <AddEventDayForMultipleDaysModal
        open={addEventDaysOpen}
        onOpenChange={setAddEventDaysOpen}
        slotPatterns={slotPatterns}
        existingBlocks={blocks}
        onAddBlock={handleAddBlock}
      />
    </MainLayout>
  );
}
