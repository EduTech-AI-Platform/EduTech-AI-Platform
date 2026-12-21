import { useState, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, ArrowLeft, Loader2, Copy, Edit } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardHeader, CardTitle, CardFooter } from "@/shared/components/ui/card";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicApi } from "../../api/topic.api";
import { topicChapterApi } from "../../api/topic-chapter.api";
import { topicSessionApi } from "../../api/topic-session.api";
import { topicActivityApi } from "../../api/topic-activity.api";
import { TopicGeneralInfoSection } from "../../components/TopicGeneralInfoSection";
import type { TopicDetailDTO } from "../../types/topic.types";
import {
  loadTopicActivityDetails,
  reorderOutline,
  transformTreeToDetailsData,
  type TopicOutlineReorderPayload,
} from "../../api/topic-outline.api";
import { buildTopicActivityDetails } from "../../utils/topic-activity.utils";
import { TopicOutlineSection } from "../../components/TopicOutlineSection";
import { TopicTimeAllocationSection } from "../../components/TopicTimeAllocationSection";
import { TopicAssessmentSchemeSection } from "../../components/TopicAssessmentSchemeSection";
import { TopicCloneModal } from "../../components/TopicCloneModal";
import { TopicGeneralInfoModal } from "../../components/TopicGeneralInfoModal";
import { TopicChapterDialog } from "../../components/TopicChapterDialog";
import { TopicActivityDialog } from "../../components/TopicActivityDialog";
import { AiOutlinePreviewModal } from "../../components/AiOutlinePreviewModal";
import { usePermissions } from "@/shared/hooks/usePermissions";
import type {
  TopicOutlineChapter,
  TopicActivitySummaryDTO,
} from "../../types/topic-activity.types";

export function TopicDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState<"syllabus" | "schedule">("syllabus");
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [generalInfoModalOpen, setGeneralInfoModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Chapter Dialog state
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<TopicOutlineChapter | null>(null);


  // Activity Dialog state
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);
  const [targetSessionId, setTargetSessionId] = useState<number | null>(null);
  const [targetSessionNo, setTargetSessionNo] = useState<number>(1);
  const [targetSessionChapterName, setTargetSessionChapterName] = useState<string>("");
  const [editingActivity, setEditingActivity] = useState<TopicActivitySummaryDTO | null>(null);

  // AI Outline Preview Modal state
  const [aiOutlineModalOpen, setAiOutlineModalOpen] = useState(false);

  const topicId = Number(id);
  const isValidTopicId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(topicId) && topicId > 0;

  const {
    data: topic,
    isLoading,
    isError,
    refetch: refetchTopic,
  } = useQuery<TopicDetailDTO>({
    queryKey: ["topic-detail", id],
    queryFn: () => topicApi.getById(String(topicId)),
    enabled: isValidTopicId,
    placeholderData: () => undefined,
  });

  const activityQuery = useQuery({
    queryKey: ["topic-activity-details", topicId],
    queryFn: () => loadTopicActivityDetails(topicId),
    enabled: isValidTopicId && topic?.id === topicId && !isError,
    staleTime: 0,
    refetchOnMount: "always",
    placeholderData: () => undefined,
  });

  const activityData = activityQuery.isError ? undefined : activityQuery.data;
  const activityStatus = activityQuery.isError ? (
    <div
      role="alert"
      className="space-y-3 rounded-lg border bg-card p-6 text-center text-sm"
    >
      <p className="text-destructive">
        Failed to load topic activities and time allocation.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={() => void activityQuery.refetch()}
      >
        Retry activity data
      </Button>
    </div>
  ) : !activityData ? (
    <div
      role="status"
      className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground"
    >
      <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
      Loading topic activities and time allocation...
    </div>
  ) : null;


  const invalidateSchedule = () =>
    queryClient.invalidateQueries({
      queryKey: ["topic-activity-details", topicId],
    });

  // Chapter Handlers
  const handleCreateChapter = () => {
    setEditingChapter(null);
    setChapterDialogOpen(true);
  };

  const handleEditChapter = (chapter: TopicOutlineChapter) => {
    setEditingChapter(chapter);
    setChapterDialogOpen(true);
  };

  const handleDeleteChapter = async (chapterId: number, chapterName: string) => {
    try {
      await topicChapterApi.delete(String(chapterId));
      await invalidateSchedule();
      toast.success(`Chapter "${chapterName}" deleted.`);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to delete chapter.");
      toast.error(msg);
    }
  };

  // Session Handlers
  const handleCreateSession = async (chapterId: number) => {
    try {
      await topicSessionApi.create({ chapterId });
      await invalidateSchedule();
      toast.success("Session created successfully.");
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to create session.");
      toast.error(msg);
    }
  };

  const handleDeleteSession = async (sessionId: number) => {
    try {
      await topicSessionApi.delete(String(sessionId));
      await invalidateSchedule();
      toast.success("Session deleted.");
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to delete session.");
      toast.error(msg);
    }
  };

  const reorderSeq = useRef(0);

  const handleReorderOutline = async (
    payload: TopicOutlineReorderPayload,
    finalOutline: TopicOutlineChapter[],
    dragStartSnapshot: TopicOutlineChapter[],
  ) => {
    // 1. Optimistically update React Query cache immediately so parent's props match localOutline
    const optimisticDetails = buildTopicActivityDetails(finalOutline);
    queryClient.setQueryData(["topic-activity-details", topicId], optimisticDetails);

    // 2. Request sequence counter to prevent race conditions on fast multiple drags
    const seq = ++reorderSeq.current;

    try {
      const tree = await reorderOutline(topicId, payload);
      // Ignore stale responses from older requests
      if (seq !== reorderSeq.current) return;
      if (tree && Array.isArray(tree)) {
        const updatedDetails = transformTreeToDetailsData(tree);
        queryClient.setQueryData(["topic-activity-details", topicId], updatedDetails);
      }
    } catch (err: any) {
      // Only rollback cache if this is still the latest request
      if (seq === reorderSeq.current) {
        queryClient.setQueryData(
          ["topic-activity-details", topicId],
          buildTopicActivityDetails(dragStartSnapshot),
        );
        await invalidateSchedule();
      }
      throw err;
    }
  };

  // Activity Handlers
  const handleCreateActivity = (
    sessionId: number,
    sessionNo: number,
    chapterName: string,
  ) => {
    setTargetSessionId(sessionId);
    setTargetSessionNo(sessionNo);
    setTargetSessionChapterName(chapterName);
    setEditingActivity(null);
    setActivityDialogOpen(true);
  };

  const handleEditActivity = (
    activity: TopicActivitySummaryDTO,
    sessionNo: number,
    chapterName: string,
  ) => {
    setTargetSessionId(activity.sessionId);
    setTargetSessionNo(sessionNo);
    setTargetSessionChapterName(chapterName);
    setEditingActivity(activity);
    setActivityDialogOpen(true);
  };

  const handleDeleteActivity = async (activityId: number) => {
    try {
      await topicActivityApi.delete(String(activityId));
      await invalidateSchedule();
      toast.success("Activity deleted.");
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to delete activity.");
      toast.error(msg);
    }
  };

  const handleDownload = async () => {
    if (!isValidTopicId) return;
    try {
      setIsExporting(true);
      const code = topic?.code || `topic_${topicId}`;
      const version = topic?.version || "1.0";
      const filename = `${code}_v${version}_Syllabus.xlsx`;
      toast.loading(`Exporting Syllabus (${filename})...`, { id: "export-syllabus" });

      const blob = await topicApi.exportSyllabus(topicId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(`Exported ${filename} successfully!`, { id: "export-syllabus" });
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to export topic syllabus.");
      toast.error(msg, { id: "export-syllabus" });
    } finally {
      setIsExporting(false);
    }
  };

  const { hasPermission } = usePermissions();

  if (!isValidTopicId) {
    return (
      <MainLayout pathName={{ topics: "Topic Detail", detail: "Detail" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Invalid Topic ID</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/topics")}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Topics
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  const isDraft = !topic || topic.status === "DRAFT";
  const canEditTopic = hasPermission("TOPIC_UPDATE") || hasPermission("TOPIC_CREATE");
  const isAiPreviewDisabled = !topic || topic.status !== "DRAFT" || !canEditTopic;
  const aiPreviewTooltip =
    topic && topic.status !== "DRAFT"
      ? "AI Outline Preview is only available for topics in DRAFT status."
      : !canEditTopic
        ? "You do not have permission to modify this topic."
        : undefined;

  return (
    <MainLayout
      pathName={{ topics: "Topic Detail", [id!]: topic?.code || "Detail" }}
    >
      <div className="flex min-w-0 flex-col gap-4 w-full pb-8">
        {/* Top Header Row matching screenshot */}
        <div className="flex items-center justify-between w-full pt-1">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/topics")}
              className="text-muted-foreground hover:text-foreground p-0 h-8 w-8"
              title="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Topic Detail
            </h1>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2">
            {topic && (
              <Button
                variant="outline"
                onClick={() => setCloneModalOpen(true)}
                className="h-10 px-4 rounded-lg font-medium gap-1.5 shadow-xs transition-all"
              >
                <Copy className="h-4 w-4" />
                <span>Clone Version</span>
              </Button>
            )}
            {topic?.status === "DRAFT" && (
              <Button
                variant="outline"
                onClick={() =>
                  navigate(`/topics/${id}/edit`, {
                    state: { from: location.pathname + location.search },
                  })
                }
                className="h-10 px-4 rounded-lg font-medium gap-1.5 shadow-xs transition-all"
              >
                <Edit className="h-4 w-4" />
                <span>Edit Topic</span>
              </Button>
            )}
            <Button
              onClick={handleDownload}
              disabled={isExporting}
              className="h-10 px-5 rounded-lg bg-[#6366f1] hover:bg-[#5254db] text-white font-medium gap-1.5 shadow-sm transition-all"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{isExporting ? "Exporting..." : "Export Syllabus"}</span>
            </Button>
          </div>
        </div>

        {/* Tab switcher matching screenshot: Syllabus Detail vs Schedule Detail */}
        <div className="flex items-center gap-6 border-b text-sm font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("syllabus")}
            aria-pressed={activeTab === "syllabus"}
            className={`pb-2.5 transition-all relative ${
              activeTab === "syllabus"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Syllabus Detail</span>
            {activeTab === "syllabus" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            aria-pressed={activeTab === "schedule"}
            className={`pb-2.5 transition-all relative ${
              activeTab === "schedule"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Schedule Detail</span>
            {activeTab === "schedule" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
            )}
          </button>
        </div>

        {/* Tab Content */}
        {isLoading ? (
          <div
            role="status"
            className="h-64 flex flex-col items-center justify-center gap-2 text-muted-foreground"
          >
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span>Loading topic detail...</span>
          </div>
        ) : isError || !topic ? (
          <div
            role="alert"
            className="space-y-3 p-8 text-center text-destructive bg-card border rounded-xl"
          >
            <p>Failed to load topic details.</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void refetchTopic()}
            >
              Retry topic details
            </Button>
          </div>
        ) : activeTab === "syllabus" ? (
          <div className="space-y-6 pt-2">
            {/* Top row: 2 Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Component 1: General Info */}
              <TopicGeneralInfoSection
                topic={topic}
                totalSessions={activityData?.totalSessions}
                canEdit={topic.status === "DRAFT"}
                onEdit={() => setGeneralInfoModalOpen(true)}
              />

              <div id="topic-time-allocation-slot" className="w-full min-w-0 h-full flex flex-col">
                {activityStatus ? (
                  <div className="space-y-3 h-full flex flex-col">
                    <h3 className="text-base font-bold tracking-tight text-foreground">
                      2. Time Allocation
                    </h3>
                    {activityStatus}
                  </div>
                ) : (
                  activityData && (
                    <TopicTimeAllocationSection
                      allocation={activityData.allocation}
                      totalDurationMinutes={activityData.totalDurationMinutes}
                    />
                  )
                )}
              </div>
            </div>

            {/* Component 3: Assessment Scheme */}
            <div id="topic-assessment-scheme-slot" className="w-full">
              <TopicAssessmentSchemeSection
                topicId={topicId}
                topicStatus={topic.status}
                readOnly={topic.status !== "DRAFT"}
              />
            </div>
          </div>
        ) : (
          <div className="w-full min-w-0 pt-2">
            {activityStatus ||
              (activityData && (
                <TopicOutlineSection
                  key={topicId}
                  topicId={topicId}
                  chapters={activityData.chapters}
                  readOnly={!isDraft}
                  onReorder={handleReorderOutline}
                  onCreateChapter={handleCreateChapter}
                  onEditChapter={handleEditChapter}
                  onDeleteChapter={handleDeleteChapter}
                  onCreateSession={handleCreateSession}
                  onDeleteSession={handleDeleteSession}
                  onCreateActivity={handleCreateActivity}
                  onEditActivity={handleEditActivity}
                  onDeleteActivity={handleDeleteActivity}
                  onAiPreview={() => setAiOutlineModalOpen(true)}
                  isAiPreviewDisabled={isAiPreviewDisabled}
                  aiPreviewTooltip={aiPreviewTooltip}
                />
              ))}
          </div>
        )}
      </div>

      {/* Chapter Dialog */}
      <TopicChapterDialog
        open={chapterDialogOpen}
        onOpenChange={setChapterDialogOpen}
        topicId={topicId}
        initialData={editingChapter}
        defaultOrderNo={(activityData?.chapters?.length ?? 0) + 1}
        onSuccess={invalidateSchedule}
      />

      {/* Activity Dialog */}
      {targetSessionId && (
        <TopicActivityDialog
          open={activityDialogOpen}
          onOpenChange={setActivityDialogOpen}
          sessionId={targetSessionId}
          sessionNo={targetSessionNo}
          chapterName={targetSessionChapterName}
          initialData={editingActivity}
          onSuccess={invalidateSchedule}
        />
      )}

      {/* AI Outline Preview Modal */}
      <AiOutlinePreviewModal
        open={aiOutlineModalOpen}
        onOpenChange={setAiOutlineModalOpen}
        topicId={topicId}
        topicCode={topic?.code}
        topicName={topic?.name}
        onSuccess={invalidateSchedule}
      />

      {/* Quick Edit General Info Modal */}
      <TopicGeneralInfoModal
        open={generalInfoModalOpen}
        onOpenChange={setGeneralInfoModalOpen}
        topic={topic || null}
        onSuccess={() => void refetchTopic()}
      />

      {/* Clone Modal */}
      <TopicCloneModal
        open={cloneModalOpen}
        onOpenChange={setCloneModalOpen}
        topic={topic || null}
        onSuccess={(newId) => {
          if (newId) navigate(`/topics/${newId}/detail`);
          else void refetchTopic();
        }}
      />
    </MainLayout>
  );
}
