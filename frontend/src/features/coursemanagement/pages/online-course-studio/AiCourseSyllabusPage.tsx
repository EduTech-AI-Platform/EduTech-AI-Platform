import { COURSE_GRADIENT_PRESETS } from "@/features/coursemanagement/components/online-course-studio/course-studio-constants";
import { AiSettingsDialog } from "@/features/coursemanagement/components/online-course-studio/syllabus-ai/AiSettingsDialog";
import { SyllabusChatPane } from "@/features/coursemanagement/components/online-course-studio/syllabus-ai/SyllabusChatPane";
import { SyllabusJsonEditor } from "@/features/coursemanagement/components/online-course-studio/syllabus-ai/SyllabusJsonEditor";
import { SyllabusTreeEditor } from "@/features/coursemanagement/components/online-course-studio/syllabus-ai/SyllabusTreeEditor";
import { useCourseKnowledgeLinksQuery } from "@/features/coursemanagement/hooks/useKnowledgeDocuments";
import { useStudioCourseDetailQuery } from "@/features/coursemanagement/hooks/useOnlineCourses";
import {
  useAiSettingsQuery,
  useApplySyllabusExistingCourseMutation,
  useApplySyllabusNewCourseMutation,
  useGenerateSyllabusMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourseSyllabusAi";
import type { KnowledgeCitation } from "@/features/coursemanagement/types/knowledge-base.types";
import type {
  ApplySyllabusMode,
  SyllabusChatMessage,
  SyllabusCourseMetadata,
  SyllabusDraft,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import {
  parseSyllabusJson,
  validateSyllabusDraft,
} from "@/features/coursemanagement/utils/syllabus-draft.schema";
import {
  clearSyllabusSession,
  hasPersistedSyllabusContent,
  loadSyllabusSession,
  saveSyllabusSession,
} from "@/features/coursemanagement/utils/syllabus-session-storage";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { usePermissions } from "@/shared/hooks/usePermissions";
import axios from "axios";
import {
  ArrowLeft,
  Code2,
  FolderTree,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const responseMessage = (error.response?.data as { message?: string } | undefined)
      ?.message;
    if (responseMessage) return responseMessage;
    if (error.message) return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function buildCourseMetadata(draft: SyllabusDraft): SyllabusCourseMetadata {
  return {
    title: draft.title,
    subtitle: draft.subtitle,
    description: draft.description,
    category: draft.category,
    level: draft.level,
    estimatedHours: draft.estimatedHours,
    skills: draft.skills,
    learningOutcomes: draft.learningOutcomes,
  };
}

export default function AiCourseSyllabusPage() {
  const { courseId } = useParams<{ courseId?: string }>();
  return (
    <AiCourseSyllabusWorkspace
      key={courseId ?? "__new__"}
      courseId={courseId}
    />
  );
}

function AiCourseSyllabusWorkspace({ courseId }: { courseId?: string }) {
  const isExistingCourse = Boolean(courseId);
  const navigate = useNavigate();
  const { user } = usePermissions();

  const {
    data: existingCourse,
    isLoading: isCourseLoading,
    isError: isCourseError,
  } = useStudioCourseDetailQuery(courseId);

  const { data: aiSettings } = useAiSettingsQuery();
  const { data: courseKnowledgeLinks = [] } = useCourseKnowledgeLinksQuery(courseId);
  const generateMutation = useGenerateSyllabusMutation();
  const applyNewMutation = useApplySyllabusNewCourseMutation();
  const applyExistingMutation = useApplySyllabusExistingCourseMutation();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"tree" | "json">("tree");

  const initialSessionRef = useRef<ReturnType<typeof loadSyllabusSession> | undefined>(
    undefined,
  );
  if (initialSessionRef.current === undefined) {
    initialSessionRef.current = loadSyllabusSession(courseId);
  }
  const initialSession = initialSessionRef.current;

  const [messages, setMessages] = useState<SyllabusChatMessage[]>(
    () => initialSession?.messages ?? [],
  );
  const [draft, setDraft] = useState<SyllabusDraft | null>(
    () => initialSession?.draft ?? null,
  );
  const [lastValidDraft, setLastValidDraft] = useState<SyllabusDraft | null>(
    () => initialSession?.lastValidDraft ?? initialSession?.draft ?? null,
  );
  const [rawJson, setRawJson] = useState(() => {
    if (initialSession?.rawJson) return initialSession.rawJson;
    return initialSession?.draft
      ? JSON.stringify(initialSession.draft, null, 2)
      : "";
  });
  const [jsonError, setJsonError] = useState<string | null>(() => {
    const initialRaw =
      initialSession?.rawJson ||
      (initialSession?.draft
        ? JSON.stringify(initialSession.draft, null, 2)
        : "");
    if (!initialRaw.trim()) return null;
    const parsed = parseSyllabusJson(initialRaw);
    return parsed.success ? null : parsed.errorMessage;
  });
  const [warnings, setWarnings] = useState<string[]>(
    () => initialSession?.warnings ?? [],
  );
  const [promptInput, setPromptInput] = useState(
    () => initialSession?.promptInput ?? "",
  );
  const [failedPrompt, setFailedPrompt] = useState<string | null>(
    () => initialSession?.failedPrompt ?? null,
  );
  const [lastError, setLastError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const [applyMode, setApplyMode] = useState<ApplySyllabusMode>(
    () => initialSession?.applyMode ?? "APPEND",
  );
  const [updateCourseMetadata, setUpdateCourseMetadata] = useState(
    () => initialSession?.updateCourseMetadata ?? false,
  );
  const [openBatchSlidesAfterApply, setOpenBatchSlidesAfterApply] = useState(true);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>(
    () => initialSession?.selectedDocumentIds ?? [],
  );
  const [citations, setCitations] = useState<KnowledgeCitation[]>(
    () => initialSession?.citations ?? [],
  );
  const prefilledCourseDocsRef = useRef(false);
  useEffect(() => {
    if (
      isExistingCourse &&
      !prefilledCourseDocsRef.current &&
      selectedDocumentIds.length === 0 &&
      courseKnowledgeLinks.length > 0
    ) {
      prefilledCourseDocsRef.current = true;
      setSelectedDocumentIds(
        Array.from(new Set(courseKnowledgeLinks.map((l) => l.document_id))),
      );
    }
  }, [isExistingCourse, courseKnowledgeLinks, selectedDocumentIds.length]);
  const [replaceConfirmOpen, setReplaceConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const inFlightRef = useRef<{
    prompt: string;
    previousMessages: SyllabusChatMessage[];
  } | null>(null);
  const latestSessionRef = useRef({
    messages,
    draft,
    lastValidDraft,
    rawJson,
    warnings,
    promptInput,
    failedPrompt,
    applyMode,
    updateCourseMetadata,
    selectedDocumentIds,
    citations,
  });

  useEffect(() => {
    latestSessionRef.current = {
      messages,
      draft,
      lastValidDraft,
      rawJson,
      warnings,
      promptInput,
      failedPrompt,
      applyMode,
      updateCourseMetadata,
      selectedDocumentIds,
      citations,
    };
    saveSyllabusSession(courseId, latestSessionRef.current);
  }, [
    courseId,
    messages,
    draft,
    lastValidDraft,
    rawJson,
    warnings,
    promptInput,
    failedPrompt,
    applyMode,
    updateCourseMetadata,
    selectedDocumentIds,
    citations,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (inFlightRef.current) {
        const pending = inFlightRef.current;
        saveSyllabusSession(courseId, {
          ...latestSessionRef.current,
          messages: pending.previousMessages,
          promptInput:
            latestSessionRef.current.promptInput.trim() || pending.prompt,
          failedPrompt: pending.prompt,
        });
        inFlightRef.current = null;
      }
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [courseId]);

  const slideLessonCount = draft
    ? draft.modules.reduce(
        (sum, mod) =>
          sum + mod.lessons.filter((lesson) => lesson.type === "SLIDE").length,
        0,
      )
    : 0;

  const isGenerating = generateMutation.isPending;
  const isApplying = applyNewMutation.isPending || applyExistingMutation.isPending;
  const canApply = !jsonError && Boolean(draft) && !isGenerating && !isApplying;
  const hasSavedSession = hasPersistedSyllabusContent({
    messages,
    draft,
    lastValidDraft,
    rawJson,
    warnings,
    promptInput,
    failedPrompt,
    applyMode,
    updateCourseMetadata,
  });
  const hasUnsavedWork = hasSavedSession || isGenerating;

  useEffect(() => {
    if (typeof window === "undefined" || !hasUnsavedWork) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedWork]);

  const canReplace = existingCourse
    ? existingCourse.status === "DRAFT" ||
      (!existingCourse.status && !existingCourse.published)
    : false;

  const handleCancelGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const handleSendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isGenerating) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      setPromptInput(trimmed);
      setFailedPrompt(trimmed);
      const offlineMsg =
        "You are currently offline. Your prompt and conversation are saved locally — click Retry once reconnected.";
      setLastError(offlineMsg);
      toast.error(offlineMsg);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const nextHistory: SyllabusChatMessage[] = [...messages];
    inFlightRef.current = { prompt: trimmed, previousMessages: nextHistory };
    setFailedPrompt(null);
    setLastError(null);
    setPromptInput("");
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    try {
      const response = await generateMutation.mutateAsync({
        request: {
          prompt: trimmed,
          ...(courseId ? { targetCourseId: courseId } : {}),
          ...(draft ? { currentDraft: draft } : {}),
          history: nextHistory,
          ...(selectedDocumentIds.length > 0
            ? { knowledgeDocumentIds: selectedDocumentIds }
            : {}),
        },
        signal: controller.signal,
      });

      inFlightRef.current = null;
      if (!isMountedRef.current) return;
      const formattedJson = JSON.stringify(response.syllabus, null, 2);
      setDraft(response.syllabus);
      setLastValidDraft(response.syllabus);
      setRawJson(formattedJson);
      setJsonError(null);
      setWarnings(response.warnings ?? []);
      setCitations(response.citations ?? []);
      setFailedPrompt(null);
      setLastError(null);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: response.assistantMessage },
      ]);
    } catch (error) {
      inFlightRef.current = null;
      if (!isMountedRef.current) return;

      // Roll back unanswered user message and restore the prompt so user never loses what they typed
      setMessages(nextHistory);
      setPromptInput((current) => (current.trim() ? current : trimmed));

      if (
        (axios.isCancel && axios.isCancel(error)) ||
        (error instanceof Error && error.name === "AbortError") ||
        (error instanceof Error && error.name === "CanceledError")
      ) {
        toast.info("Generation cancelled. Your prompt was kept in the input box.");
      } else {
        const message = extractErrorMessage(
          error,
          "Failed to generate syllabus. Your prompt was preserved — please retry.",
        );
        setFailedPrompt(trimmed);
        setLastError(message);
        toast.error(message);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleRetryFailedPrompt = () => {
    const candidate = failedPrompt?.trim() || promptInput.trim();
    if (!candidate || isGenerating) return;
    void handleSendPrompt(candidate);
  };

  const handleResetSession = () => {
    clearSyllabusSession(courseId);
    setMessages([]);
    setDraft(null);
    setLastValidDraft(null);
    setRawJson("");
    setJsonError(null);
    setWarnings([]);
    setPromptInput("");
    setFailedPrompt(null);
    setLastError(null);
    setApplyMode("APPEND");
    setUpdateCourseMetadata(false);
    setSelectedDocumentIds([]);
    setCitations([]);
    setResetConfirmOpen(false);
    toast.info("Cleared saved syllabus session.");
  };

  const handleTreeChange = (nextDraft: SyllabusDraft) => {
    setDraft(nextDraft);
    setRawJson(JSON.stringify(nextDraft, null, 2));
    const validated = validateSyllabusDraft(nextDraft);
    if (validated.success) {
      setLastValidDraft(validated.data);
      setJsonError(null);
    } else {
      setJsonError(validated.errorMessage);
    }
  };

  const handleRawJsonChange = (nextRaw: string) => {
    setRawJson(nextRaw);
    const parsed = parseSyllabusJson(nextRaw);
    if (parsed.success) {
      setDraft(parsed.data);
      setLastValidDraft(parsed.data);
      setJsonError(null);
    } else {
      setJsonError(parsed.errorMessage);
    }
  };

  const handleFormatJson = () => {
    const parsed = parseSyllabusJson(rawJson);
    if (parsed.success) {
      const formatted = JSON.stringify(parsed.data, null, 2);
      setRawJson(formatted);
      setDraft(parsed.data);
      setLastValidDraft(parsed.data);
      setJsonError(null);
    } else {
      setJsonError(parsed.errorMessage);
    }
  };

  const handleRevertToLastValid = () => {
    if (!lastValidDraft) return;
    setDraft(lastValidDraft);
    setRawJson(JSON.stringify(lastValidDraft, null, 2));
    setJsonError(null);
  };

  const executeApplyExisting = async () => {
    if (!courseId || !draft) return;
    try {
      const updated = await applyExistingMutation.mutateAsync({
        courseId,
        request: {
          mode: applyMode,
          modules: draft.modules,
          updateCourseMetadata,
          ...(updateCourseMetadata
            ? { courseMetadata: buildCourseMetadata(draft) }
            : {}),
          ...(selectedDocumentIds.length > 0
            ? { knowledgeDocumentIds: selectedDocumentIds }
            : {}),
        },
      });
      clearSyllabusSession(courseId);
      setReplaceConfirmOpen(false);
      toast.success(
        applyMode === "REPLACE"
          ? `Replaced syllabus in "${updated.title}"`
          : `Appended ${draft.modules.length} module(s) to "${updated.title}"`,
      );
      const targetUrl =
        openBatchSlidesAfterApply && slideLessonCount > 0
          ? `/manage-courses/${updated.id}?openBatchSlides=1`
          : `/manage-courses/${updated.id}`;
      navigate(targetUrl);
    } catch (error) {
      toast.error(
        extractErrorMessage(error, "Failed to apply syllabus to course."),
      );
    }
  };

  const handleApplyPrimary = async () => {
    if (!canApply || !draft) return;

    if (!isExistingCourse) {
      const defaultInstructorName =
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        "Course Author";
      try {
        const created = await applyNewMutation.mutateAsync({
          syllabus: draft,
          instructorName: defaultInstructorName,
          instructorTitle: "Lead Instructor",
          thumbnailGradient: COURSE_GRADIENT_PRESETS[0].value,
          ...(selectedDocumentIds.length > 0
            ? { knowledgeDocumentIds: selectedDocumentIds }
            : {}),
        });
        clearSyllabusSession(courseId);
        toast.success(`Created draft course "${created.title}"`);
        const targetUrl =
          openBatchSlidesAfterApply && slideLessonCount > 0
            ? `/manage-courses/${created.id}?openBatchSlides=1`
            : `/manage-courses/${created.id}`;
        navigate(targetUrl);
      } catch (error) {
        toast.error(
          extractErrorMessage(error, "Failed to create course from syllabus."),
        );
      }
      return;
    }

    if (applyMode === "REPLACE") {
      if (!canReplace) {
        toast.error("Replace mode is only available for DRAFT courses.");
        return;
      }
      setReplaceConfirmOpen(true);
      return;
    }

    await executeApplyExisting();
  };

  if (isExistingCourse && isCourseLoading) {
    return (
      <MainLayout pathName={{ "manage-courses": "Online Course Studio" }}>
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <Skeleton className="h-24 rounded-lg" />
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-[520px] rounded-xl lg:col-span-5" />
            <Skeleton className="h-[520px] rounded-xl lg:col-span-7" />
          </div>
        </div>
      </MainLayout>
    );
  }

  if (isExistingCourse && (isCourseError || !existingCourse)) {
    return (
      <MainLayout pathName={{ "manage-courses": "Online Course Studio" }}>
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-lg border bg-card p-10 text-center">
          <h1 className="text-xl font-semibold">Course not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The target course could not be loaded.
          </p>
          <Button asChild className="mt-4 bg-blue-700 text-white hover:bg-blue-800">
            <Link to="/manage-courses">Back to Course Studio</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const backHref = isExistingCourse
    ? `/manage-courses/${existingCourse!.id}`
    : "/manage-courses";

  return (
    <MainLayout
      pathName={{
        "manage-courses": "Online Course Studio",
        ...(existingCourse
          ? { [existingCourse.id]: existingCourse.title }
          : {}),
        "ai-syllabus": "AI Syllabus Generator",
      }}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 pb-12">
        <header className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 h-7 text-muted-foreground"
              onClick={() => {
                if (hasUnsavedWork) {
                  setLeaveConfirmOpen(true);
                } else {
                  navigate(backHref);
                }
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              {isExistingCourse ? "Back to Course Builder" : "All Courses"}
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                <Sparkles className="h-5 w-5 text-blue-700" />
                {isExistingCourse
                  ? `AI Syllabus Generator — ${existingCourse!.title}`
                  : "AI Course Syllabus Generator"}
              </h1>
            </div>

            <p className="text-xs text-slate-500">
              {isExistingCourse
                ? "Generate and refine modules in conversation, preview in the tree or JSON editor, and append or replace curriculum."
                : "Design a complete Coursera-style course syllabus with Gemini, refine it live in Tree or JSON view, and save as a Draft course."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {slideLessonCount > 0 ? (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="open-batch-slides-after-apply"
                  checked={openBatchSlidesAfterApply}
                  onCheckedChange={(checked) =>
                    setOpenBatchSlidesAfterApply(checked === true)
                  }
                />
                <Label
                  htmlFor="open-batch-slides-after-apply"
                  className="cursor-pointer text-xs font-medium text-slate-700"
                >
                  Open Batch Slide Generator after applying ({slideLessonCount} slide lesson
                  {slideLessonCount === 1 ? "" : "s"})
                </Label>
              </div>
            ) : null}

            <Button
              type="button"
              size="sm"
              disabled={!canApply}
              onClick={handleApplyPrimary}
              className="bg-blue-700 text-white hover:bg-blue-800"
            >
              {isApplying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Applying...
                </>
              ) : isExistingCourse ? (
                "Apply to Course"
              ) : (
                "Create Course (Draft)"
              )}
            </Button>
          </div>
        </header>

        {isExistingCourse ? (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Apply Mode
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setApplyMode("APPEND")}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    applyMode === "APPEND"
                      ? "bg-blue-700 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Append Modules
                </button>
                <button
                  type="button"
                  disabled={!canReplace}
                  title={
                    canReplace
                      ? "Replace all existing modules in this Draft course"
                      : "Replace mode is only available when the course is in DRAFT status"
                  }
                  onClick={() => setApplyMode("REPLACE")}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    applyMode === "REPLACE"
                      ? "bg-rose-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Replace Curriculum (Draft Only)
                </button>
              </div>
              {!canReplace ? (
                <span className="text-xs text-muted-foreground">
                  Replace is disabled because this course is not in Draft status.
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="update-course-metadata"
                checked={updateCourseMetadata}
                onCheckedChange={(checked) =>
                  setUpdateCourseMetadata(checked === true)
                }
              />
              <Label
                htmlFor="update-course-metadata"
                className="cursor-pointer text-xs font-medium text-slate-700"
              >
                Also update course title, summary, skills &amp; metadata
              </Label>
            </div>
          </section>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SyllabusChatPane
              messages={messages}
              warnings={warnings}
              isGenerating={isGenerating}
              hasDraft={Boolean(draft)}
              isExistingCourse={isExistingCourse}
              aiConfigured={aiSettings?.configured}
              prompt={promptInput}
              onPromptChange={setPromptInput}
              isOnline={isOnline}
              failedPrompt={failedPrompt}
              lastError={lastError}
              hasSavedSession={hasSavedSession}
              onSendPrompt={handleSendPrompt}
              onRetryFailedPrompt={handleRetryFailedPrompt}
              onCancel={handleCancelGeneration}
              onClearSession={() => setResetConfirmOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              courseId={courseId}
              selectedDocumentIds={selectedDocumentIds}
              onSelectedDocumentIdsChange={setSelectedDocumentIds}
              citations={citations}
            />
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <Tabs
                value={activeTab}
                onValueChange={(value) => setActiveTab(value as "tree" | "json")}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TabsList>
                    <TabsTrigger value="tree">
                      <FolderTree className="h-4 w-4" />
                      Tree Preview &amp; Quick Edit
                    </TabsTrigger>
                    <TabsTrigger value="json">
                      <Code2 className="h-4 w-4" />
                      JSON Editor
                    </TabsTrigger>
                  </TabsList>

                  {jsonError ? (
                    <Badge
                      variant="outline"
                      className="border-rose-300 bg-rose-50 text-rose-700"
                    >
                      JSON Validation Error
                    </Badge>
                  ) : draft ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-200 bg-emerald-50 text-emerald-700"
                    >
                      Valid Draft
                    </Badge>
                  ) : null}
                </div>

                <TabsContent value="tree">
                  <SyllabusTreeEditor draft={draft} onChange={handleTreeChange} />
                </TabsContent>

                <TabsContent value="json">
                  <SyllabusJsonEditor
                    rawJson={rawJson}
                    jsonError={jsonError}
                    lastValidDraft={lastValidDraft}
                    onChangeRawJson={handleRawJsonChange}
                    onFormatJson={handleFormatJson}
                    onRevertToLastValid={handleRevertToLastValid}
                  />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>

      <AiSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />

      <ConfirmDialog
        open={replaceConfirmOpen}
        title="Replace Existing Curriculum?"
        description={`This will permanently remove all existing modules and lessons in "${existingCourse?.title ?? "this course"}" and replace them with the generated syllabus.`}
        confirmLabel="Yes, Replace Curriculum"
        cancelLabel="Cancel"
        loading={applyExistingMutation.isPending}
        onConfirm={executeApplyExisting}
        onCancel={() => setReplaceConfirmOpen(false)}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        title="Leave AI Syllabus Generator?"
        description="Your syllabus draft has not been applied to a course yet, but your conversation, prompt, and draft are auto-saved locally in this browser. You can come back anytime to continue."
        confirmLabel="Leave (Keep Draft Saved)"
        cancelLabel="Stay & Continue"
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          navigate(backHref);
        }}
        onCancel={() => setLeaveConfirmOpen(false)}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Saved Syllabus Session?"
        description="This will clear your current conversation, prompt, and unsaved syllabus draft from this browser."
        confirmLabel="Clear Session"
        cancelLabel="Cancel"
        onConfirm={handleResetSession}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </MainLayout>
  );
}
