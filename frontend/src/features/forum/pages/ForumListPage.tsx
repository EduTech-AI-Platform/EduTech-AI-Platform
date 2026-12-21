import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Lock,
  LockOpen,
  MessageSquare,
  MessageSquareText,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { forumApi } from "../api/forum.api";
import { useForumActor } from "../hooks/useForumActor";
import {
  ForumWorkspaceShell,
  HOTSPOT_THRESHOLD,
  formatRelativeTime,
  type ForumStatusFilter,
} from "../components/ForumWorkspaceShell";
import { LockQuestionDialog } from "../components/LockQuestionDialog";
import { ModerationQueuePanel } from "../components/ModerationQueuePanel";
import { TagManagerPanel } from "../components/TagManagerPanel";
import type { AdminWorkspaceTab, QuestionSortOption } from "../types/forum.types";

const SORT_OPTIONS: Array<{ value: QuestionSortOption; label: string }> = [
  { value: "newest", label: "Mới nhất" },
  { value: "most_voted", label: "Nhiều vote nhất" },
  { value: "most_stuck", label: "Nhiều điểm nóng nhất" },
  { value: "most_answered", label: "Nhiều trả lời nhất" },
  { value: "most_viewed", label: "Nhiều lượt xem nhất" },
];

function parseStatusParam(raw: string | null): ForumStatusFilter {
  if (raw === "OPEN" || raw === "RESOLVED") return raw;
  return "ALL";
}

function parseTabParam(raw: string | null): AdminWorkspaceTab {
  if (raw === "reports" || raw === "tags") return raw;
  return "posts";
}

function parseTagIdParam(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export default function ForumListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { userId, isAdmin } = useForumActor();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<AdminWorkspaceTab>(() =>
    parseTabParam(searchParams.get("tab")),
  );
  const [appliedQuery, setAppliedQuery] = useState(() => searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState<ForumStatusFilter>(() =>
    parseStatusParam(searchParams.get("status")),
  );
  const [hotspotOnly, setHotspotOnly] = useState(() => searchParams.get("hotspot") === "1");
  const [lockedOnly, setLockedOnly] = useState(() => searchParams.get("locked") === "1");
  const [mineOnly, setMineOnly] = useState(() => searchParams.get("mine") === "1");
  const [answeredByMeOnly, setAnsweredByMeOnly] = useState(
    () => searchParams.get("answeredByMe") === "1",
  );
  const [selectedTagId, setSelectedTagId] = useState<number | undefined>(() =>
    parseTagIdParam(searchParams.get("tagId")),
  );
  const [sortBy, setSortBy] = useState<QuestionSortOption>("newest");
  const [page, setPage] = useState(0);
  const [lockTargetId, setLockTargetId] = useState<number | null>(null);

  const effectiveTab: AdminWorkspaceTab = isAdmin ? activeTab : "posts";

  const syncUrlParams = (next: {
    tab?: AdminWorkspaceTab;
    q?: string;
    status?: ForumStatusFilter;
    hotspot?: boolean;
    locked?: boolean;
    mine?: boolean;
    answeredByMe?: boolean;
    tagId?: number;
  }) => {
    const params = new URLSearchParams();
    if (next.tab && next.tab !== "posts") params.set("tab", next.tab);
    if (next.q) params.set("q", next.q);
    if (next.status && next.status !== "ALL") params.set("status", next.status);
    if (next.hotspot) params.set("hotspot", "1");
    if (next.locked) params.set("locked", "1");
    if (next.mine) params.set("mine", "1");
    if (next.answeredByMe) params.set("answeredByMe", "1");
    if (next.tagId != null) params.set("tagId", String(next.tagId));
    setSearchParams(params, { replace: true });
  };

  const questionsQuery = useQuery({
    queryKey: [
      "forum",
      "questions",
      appliedQuery,
      statusFilter,
      hotspotOnly,
      lockedOnly,
      mineOnly,
      answeredByMeOnly,
      selectedTagId,
      sortBy,
      page,
    ],
    queryFn: () =>
      forumApi.getQuestions({
        q: appliedQuery || undefined,
        status: hotspotOnly ? "OPEN" : statusFilter === "ALL" ? undefined : statusFilter,
        tagId: selectedTagId,
        minStuckCount: hotspotOnly ? HOTSPOT_THRESHOLD : undefined,
        locked: lockedOnly ? true : undefined,
        mine: mineOnly ? true : undefined,
        answeredByMe: answeredByMeOnly ? true : undefined,
        sort: sortBy,
        page,
        size: 10,
      }),
    enabled: effectiveTab === "posts",
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const lockMutation = useMutation({
    mutationFn: ({
      id,
      locked,
      lockedReason,
    }: {
      id: number;
      locked: boolean;
      lockedReason?: string | null;
    }) => forumApi.lockOrUnlockQuestion(id, { locked, lockedReason }),
    onSuccess: (_, vars) => {
      toast.success(vars.locked ? "Đã khóa câu hỏi." : "Đã mở khóa câu hỏi.");
      setLockTargetId(null);
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "question", vars.id] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật trạng thái khóa."));
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: (id: number) => forumApi.deleteQuestion(id),
    onSuccess: () => {
      toast.success("Đã xóa mềm câu hỏi.");
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "moderation"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể xóa câu hỏi."));
    },
  });

  const handleSelectTab = (nextTab: AdminWorkspaceTab) => {
    setActiveTab(nextTab);
    syncUrlParams({
      tab: nextTab,
      q: appliedQuery,
      status: statusFilter,
      hotspot: hotspotOnly,
      locked: lockedOnly,
      mine: mineOnly,
      answeredByMe: answeredByMeOnly,
      tagId: selectedTagId,
    });
  };

  const handleSearch = (keyword: string) => {
    setActiveTab("posts");
    setAppliedQuery(keyword);
    setPage(0);
    syncUrlParams({
      tab: "posts",
      q: keyword,
      status: statusFilter,
      hotspot: hotspotOnly,
      locked: lockedOnly,
      mine: mineOnly,
      answeredByMe: answeredByMeOnly,
      tagId: selectedTagId,
    });
  };

  const handleQuickFilter = (
    nextStatus: ForumStatusFilter,
    nextHotspot: boolean,
    nextLocked: boolean,
  ) => {
    setActiveTab("posts");
    setStatusFilter(nextStatus);
    setHotspotOnly(nextHotspot);
    setLockedOnly(nextLocked);
    setMineOnly(false);
    setAnsweredByMeOnly(false);
    setPage(0);
    syncUrlParams({
      tab: "posts",
      q: appliedQuery,
      status: nextStatus,
      hotspot: nextHotspot,
      locked: nextLocked,
      tagId: selectedTagId,
    });
  };

  const handlePersonalFilter = (mode: "mine" | "answered") => {
    const nextMine = mode === "mine";
    const nextAnswered = mode === "answered";
    setActiveTab("posts");
    setStatusFilter("ALL");
    setHotspotOnly(false);
    setLockedOnly(false);
    setMineOnly(nextMine);
    setAnsweredByMeOnly(nextAnswered);
    setPage(0);
    syncUrlParams({
      tab: "posts",
      q: appliedQuery,
      mine: nextMine,
      answeredByMe: nextAnswered,
      tagId: selectedTagId,
    });
  };

  const handleSelectTag = (nextTagId: number | undefined) => {
    setActiveTab("posts");
    setSelectedTagId(nextTagId);
    setPage(0);
    syncUrlParams({
      tab: "posts",
      q: appliedQuery,
      status: statusFilter,
      hotspot: hotspotOnly,
      locked: lockedOnly,
      mine: mineOnly,
      answeredByMe: answeredByMeOnly,
      tagId: nextTagId,
    });
  };

  const handleClearFilters = () => {
    setActiveTab("posts");
    setAppliedQuery("");
    setStatusFilter("ALL");
    setHotspotOnly(false);
    setLockedOnly(false);
    setMineOnly(false);
    setAnsweredByMeOnly(false);
    setSelectedTagId(undefined);
    setSortBy("newest");
    setPage(0);
    setSearchParams({}, { replace: true });
  };

  const pageData = questionsQuery.data;
  const questions = pageData?.items ?? [];
  const hasActiveFilters = Boolean(
    appliedQuery ||
      statusFilter !== "ALL" ||
      hotspotOnly ||
      lockedOnly ||
      mineOnly ||
      answeredByMeOnly ||
      selectedTagId,
  );

  return (
    <ForumWorkspaceShell
      searchValue={appliedQuery}
      onSearchSubmit={handleSearch}
      sortBy={effectiveTab === "posts" ? sortBy : undefined}
      onSortChange={
        effectiveTab === "posts"
          ? (nextSort) => {
              setSortBy(nextSort);
              setPage(0);
            }
          : undefined
      }
      sortOptions={effectiveTab === "posts" ? SORT_OPTIONS : undefined}
      activeTab={effectiveTab}
      onSelectTab={handleSelectTab}
      activeStatusFilter={statusFilter}
      activeHotspotOnly={hotspotOnly}
      activeLockedOnly={lockedOnly}
      activeMineOnly={mineOnly}
      activeAnsweredByMeOnly={answeredByMeOnly}
      activeTagId={selectedTagId}
      onSelectQuickFilter={handleQuickFilter}
      onSelectPersonalFilter={handlePersonalFilter}
      onSelectTag={handleSelectTag}
    >
      {({ stats, tags, openAskModal }) => {
        if (effectiveTab === "reports") {
          return <ModerationQueuePanel />;
        }
        if (effectiveTab === "tags") {
          return <TagManagerPanel tags={tags} />;
        }

        const selectedTag = tags.find((t) => t.id === selectedTagId);
        return (
          <>
            {/* Admin Pending Reports Banner */}
            {isAdmin && stats && stats.pendingReports > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 shadow-xs dark:border-rose-900/60 dark:bg-rose-950/30">
                <div className="flex items-center gap-2.5 text-xs text-rose-900 dark:text-rose-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>
                    Có <strong>{stats.pendingReports} báo cáo vi phạm</strong> đang chờ Admin xem
                    xét xử lý.
                  </span>
                </div>
                <Button
                  size="sm"
                  className="h-8 rounded-full bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700"
                  onClick={() => handleSelectTab("reports")}
                >
                  Xử lý ngay
                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            )}

            {/* Active Filter Summary */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-3.5 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                  <span>Đang lọc:</span>
                  {appliedQuery && (
                    <span className="rounded-md bg-background px-2 py-0.5 font-medium text-foreground shadow-xs">
                      &ldquo;{appliedQuery}&rdquo;
                    </span>
                  )}
                  {statusFilter !== "ALL" && (
                    <span className="rounded-md bg-background px-2 py-0.5 font-medium text-foreground shadow-xs">
                      {statusFilter}
                    </span>
                  )}
                  {hotspotOnly && (
                    <span className="rounded-md bg-rose-100 px-2 py-0.5 font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      Điểm nóng (≥{HOTSPOT_THRESHOLD})
                    </span>
                  )}
                  {lockedOnly && (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Đã khóa
                    </span>
                  )}
                  {mineOnly && (
                    <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Câu hỏi của tôi
                    </span>
                  )}
                  {answeredByMeOnly && (
                    <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Đã trả lời
                    </span>
                  )}
                  {selectedTag && (
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      #{selectedTag.slug}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="font-medium text-blue-600 hover:underline"
                >
                  Xóa bộ lọc
                </button>
              </div>
            )}

            {/* Question List */}
            {questionsQuery.isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="rounded-2xl border bg-card p-5">
                    <Skeleton className="mb-2.5 h-5 w-1/3" />
                    <Skeleton className="mb-2 h-5 w-4/5" />
                    <Skeleton className="mb-3 h-4 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ))}
              </div>
            ) : questionsQuery.isError ? (
              <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
                <p className="text-sm font-medium text-destructive">
                  Không thể tải danh sách câu hỏi.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {getApiErrorMessage(questionsQuery.error, "Vui lòng thử lại sau.")}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => questionsQuery.refetch()}
                >
                  Thử lại
                </Button>
              </div>
            ) : questions.length === 0 ? (
              <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
                <MessageSquareText className="mx-auto h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 text-base font-medium">Chưa có câu hỏi nào phù hợp</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hasActiveFilters
                    ? "Hãy thử bỏ bớt bộ lọc hoặc đổi từ khóa tìm kiếm."
                    : "Hãy là người đầu tiên đặt câu hỏi cho cộng đồng!"}
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  {hasActiveFilters && (
                    <Button variant="outline" onClick={handleClearFilters}>
                      Xóa bộ lọc
                    </Button>
                  )}
                  <Button onClick={openAskModal}>
                    <Plus className="mr-1.5 h-4 w-4" />
                    Đặt câu hỏi
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {questions.map((q) => {
                  const isHotspot = q.status === "OPEN" && q.stuckCount >= HOTSPOT_THRESHOLD;
                  const accentBorderClass =
                    isHotspot
                      ? "border-l-rose-500"
                      : q.isLocked
                        ? "border-l-amber-400"
                        : q.status === "RESOLVED"
                          ? "border-l-emerald-500"
                          : "border-l-blue-500";

                  return (
                    <article
                      key={q.id}
                      onClick={() => navigate(`/forum/${q.id}`)}
                      className={`group cursor-pointer overflow-hidden rounded-2xl border border-l-4 ${accentBorderClass} bg-card p-5 shadow-xs transition hover:shadow-md`}
                    >
                      <div className="flex items-stretch justify-between gap-4">
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="mb-2 flex flex-wrap items-center gap-1.5">
                              {q.status === "RESOLVED" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
                                  <CheckCircle2 className="h-3 w-3" />
                                  RESOLVED
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-900">
                                  <Clock className="h-3 w-3" />
                                  OPEN
                                </span>
                              )}

                              {isHotspot && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                                  <Flame className="h-3 w-3" />
                                  Điểm nóng ({q.stuckCount})
                                </span>
                              )}

                              {q.isLocked && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-900">
                                  <Lock className="h-3 w-3" />
                                  Đã khóa
                                </span>
                              )}
                            </div>

                            <h2 className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground transition group-hover:text-blue-600 dark:group-hover:text-blue-400">
                              {q.title}
                            </h2>

                            {q.contentPreview && (
                              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                {q.contentPreview}
                              </p>
                            )}
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1.5">
                              {q.tags.map((tag) => (
                                <span
                                  key={tag.id}
                                  className="rounded-md bg-muted/70 px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
                                >
                                  #{tag.slug}
                                </span>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="font-medium text-foreground">{q.authorName}</span>
                              {userId != null && q.authorId === userId && (
                                <span className="font-semibold text-blue-600 dark:text-blue-400">
                                  (Bạn)
                                </span>
                              )}
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                                {q.authorRole}
                              </span>
                              <span>•</span>
                              <span>{formatRelativeTime(q.createdAt)}</span>
                              {q.editedAt && <span className="italic">(đã chỉnh sửa)</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex min-w-[60px] shrink-0 flex-col items-end justify-center gap-1.5 border-l pl-3.5 text-xs tabular-nums">
                          <span
                            title="Lượt vote"
                            className="inline-flex items-center gap-1 font-medium text-foreground"
                          >
                            <ArrowUp className="h-3.5 w-3.5 text-muted-foreground" />
                            {q.voteCount}
                          </span>
                          <span
                            title="Số câu trả lời"
                            className={`inline-flex items-center gap-1 font-medium ${
                              q.answerCount > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                            }`}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            {q.answerCount}
                          </span>
                          <span
                            title="Số học viên cũng bị kẹt"
                            className={`inline-flex items-center gap-1 font-medium ${
                              isHotspot
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-muted-foreground"
                            }`}
                          >
                            <Flame className="h-3.5 w-3.5" />
                            {q.stuckCount}
                          </span>
                          <span
                            title="Lượt xem"
                            className="inline-flex items-center gap-1 text-muted-foreground"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {q.viewCount}
                          </span>
                        </div>
                      </div>

                      {/* Admin Quick Actions Strip */}
                      {isAdmin && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Shield className="h-3.5 w-3.5" />
                            Thao tác nhanh Admin
                          </span>
                          <div className="flex items-center gap-1.5">
                            {q.isLocked ? (
                              <button
                                type="button"
                                disabled={lockMutation.isPending}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  lockMutation.mutate({
                                    id: q.id,
                                    locked: false,
                                    lockedReason: null,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              >
                                <LockOpen className="h-3 w-3" />
                                Mở khóa
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={lockMutation.isPending}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLockTargetId(q.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              >
                                <Lock className="h-3 w-3" />
                                Khóa bài
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={deleteQuestionMutation.isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm(`Xóa mềm câu hỏi "${q.title}"?`)) {
                                  deleteQuestionMutation.mutate(q.id);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                              Xóa
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {pageData && pageData.totalPages > 1 && (
              <div className="flex items-center justify-between rounded-2xl border bg-card px-4 py-2.5 text-xs shadow-xs">
                <span className="text-muted-foreground">
                  Trang <strong className="text-foreground">{pageData.page + 1}</strong> /{" "}
                  {pageData.totalPages} ({pageData.totalElements} câu hỏi)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pageData.page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" />
                    Trước
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pageData.page + 1 >= pageData.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Sau
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* Quick Lock Dialog */}
            <LockQuestionDialog
              open={lockTargetId != null}
              onOpenChange={(open) => {
                if (!open) setLockTargetId(null);
              }}
              isSubmitting={lockMutation.isPending}
              onConfirm={async (reason) => {
                if (lockTargetId == null) return;
                await lockMutation.mutateAsync({
                  id: lockTargetId,
                  locked: true,
                  lockedReason: reason,
                });
              }}
            />
          </>
        );
      }}
    </ForumWorkspaceShell>
  );
}
