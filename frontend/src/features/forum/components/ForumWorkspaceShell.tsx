import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpDown,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Layers,
  Lock,
  MessageCircle,
  Plus,
  Search,
  ShieldAlert,
  Tags,
  UserRound,
  X,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { forumApi } from "../api/forum.api";
import { useForumActor } from "../hooks/useForumActor";
import { ForumTrendWidget } from "./ForumTrendWidget";
import { HotspotListWidget } from "./HotspotListWidget";
import type {
  AdminWorkspaceTab,
  ForumStatsResponse,
  QuestionSortOption,
  QuestionStatus,
  TagResponse,
} from "../types/forum.types";

export type ForumStatusFilter = "ALL" | QuestionStatus;

// Temporary threshold = 1 for testing; restore to 5 for production
export const HOTSPOT_MIN_STUCK_COUNT = 1;
export const HOTSPOT_THRESHOLD = HOTSPOT_MIN_STUCK_COUNT;

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return "Vừa xong";
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

interface ForumWorkspaceShellProps {
  pathName?: Record<string, string>;
  searchValue?: string;
  onSearchSubmit?: (keyword: string) => void;
  sortBy?: QuestionSortOption;
  onSortChange?: (sort: QuestionSortOption) => void;
  sortOptions?: Array<{ value: QuestionSortOption; label: string }>;
  activeTab?: AdminWorkspaceTab;
  onSelectTab?: (tab: AdminWorkspaceTab) => void;
  activeStatusFilter?: ForumStatusFilter | null;
  activeHotspotOnly?: boolean;
  activeLockedOnly?: boolean;
  activeMineOnly?: boolean;
  activeAnsweredByMeOnly?: boolean;
  activeTagId?: number;
  onSelectQuickFilter?: (
    status: ForumStatusFilter,
    hotspotOnly: boolean,
    lockedOnly: boolean,
  ) => void;
  onSelectPersonalFilter?: (mode: "mine" | "answered") => void;
  onSelectTag?: (tagId: number | undefined) => void;
  children: (ctx: {
    stats: ForumStatsResponse | undefined;
    tags: TagResponse[];
    openAskModal: () => void;
  }) => ReactNode;
}

export function ForumWorkspaceShell({
  pathName = { forum: "Diễn đàn Hỏi & Đáp" },
  searchValue,
  onSearchSubmit,
  sortBy,
  onSortChange,
  sortOptions,
  activeTab = "posts",
  onSelectTab,
  activeStatusFilter = null,
  activeHotspotOnly = false,
  activeLockedOnly = false,
  activeMineOnly = false,
  activeAnsweredByMeOnly = false,
  activeTagId,
  onSelectQuickFilter,
  onSelectPersonalFilter,
  onSelectTag,
  children,
}: ForumWorkspaceShellProps) {
  const navigate = useNavigate();
  const { isAdmin, isInstructorOrAdmin } = useForumActor();

  const [localSearch, setLocalSearch] = useState(searchValue ?? "");
  const [visibleTagCount, setVisibleTagCount] = useState(8);

  const statsQuery = useQuery({
    queryKey: ["forum", "stats"],
    queryFn: forumApi.getStats,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const tagsQuery = useQuery({
    queryKey: ["forum", "tags"],
    queryFn: forumApi.getTags,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = localSearch.trim();
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
    } else {
      const params = new URLSearchParams();
      if (trimmed) params.set("q", trimmed);
      navigate(`/forum${params.toString() ? `?${params.toString()}` : ""}`);
    }
  };

  const handleTabClick = (nextTab: AdminWorkspaceTab) => {
    if (onSelectTab) {
      onSelectTab(nextTab);
      return;
    }
    const params = new URLSearchParams();
    if (nextTab !== "posts") params.set("tab", nextTab);
    navigate(`/forum${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const handleQuickFilterClick = (
    status: ForumStatusFilter,
    hotspot: boolean,
    locked: boolean,
  ) => {
    if (onSelectQuickFilter) {
      onSelectQuickFilter(status, hotspot, locked);
      return;
    }
    const params = new URLSearchParams();
    if (status !== "ALL") params.set("status", status);
    if (hotspot) params.set("hotspot", "1");
    if (locked) params.set("locked", "1");
    navigate(`/forum${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const handlePersonalFilterClick = (mode: "mine" | "answered") => {
    if (onSelectPersonalFilter) {
      onSelectPersonalFilter(mode);
      return;
    }
    const params = new URLSearchParams();
    if (mode === "mine") params.set("mine", "1");
    if (mode === "answered") params.set("answeredByMe", "1");
    navigate(`/forum?${params.toString()}`);
  };

  const handleTagClick = (tagId: number | undefined) => {
    if (onSelectTag) {
      onSelectTag(tagId);
      return;
    }
    const params = new URLSearchParams();
    if (tagId != null) params.set("tagId", String(tagId));
    navigate(`/forum${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const tags = useMemo(() => {
    const raw = tagsQuery.data ?? [];
    return [...raw].sort(
      (a, b) =>
        (b.questionCount ?? 0) - (a.questionCount ?? 0) ||
        a.name.localeCompare(b.name, "vi"),
    );
  }, [tagsQuery.data]);
  const stats = statsQuery.data;
  const pendingReportCount = stats?.pendingReports ?? 0;

  return (
    <MainLayout pathName={pathName}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 pb-10">
        {/* Top Bar (Sticky wrapper covers MainLayout top padding so scrolled posts never peek above) */}
        <div className="sticky -top-6 z-20 -mx-2 -mt-6 bg-background px-2 pt-6 pb-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 shadow-xs">
          {/* Left: Search bar + Compact Sort */}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
            <form
              onSubmit={handleSearchFormSubmit}
              className="flex min-w-[220px] flex-1 items-center sm:max-w-md"
            >
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Tìm theo tiêu đề, nội dung, mã lỗi..."
                  className="h-9 rounded-full bg-muted/40 pl-9 pr-8 text-xs"
                />
                {localSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalSearch("");
                      if (onSearchSubmit) onSearchSubmit("");
                    }}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </form>

            {activeTab === "posts" && sortBy && onSortChange && sortOptions && (
              <div className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-muted/40 px-3 text-xs">
                <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <select
                  aria-label="Sắp xếp câu hỏi"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as QuestionSortOption)}
                  className="cursor-pointer bg-transparent font-medium text-foreground focus:outline-none"
                >
                  {sortOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Right controls: Admin segmented 3 tabs + Ask button */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isAdmin && (
              <div className="flex items-center gap-1 rounded-full border bg-muted/50 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => handleTabClick("posts")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                    activeTab === "posts"
                      ? "bg-background font-semibold text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Bài viết
                </button>
                <button
                  type="button"
                  onClick={() => handleTabClick("reports")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                    activeTab === "reports"
                      ? "bg-background font-semibold text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                  Hàng đợi báo cáo
                  {pendingReportCount > 0 && (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                      {pendingReportCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleTabClick("tags")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                    activeTab === "tags"
                      ? "bg-background font-semibold text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Tags className="h-3.5 w-3.5" />
                  Quản lý Tag
                </button>
              </div>
            )}

            <Button
              variant={isAdmin ? "outline" : "default"}
              className={
                isAdmin
                  ? "h-9 rounded-full bg-background px-3.5 text-xs font-medium"
                  : "h-9 rounded-full bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              }
              onClick={() => navigate("/forum/new")}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Đặt câu hỏi
            </Button>
          </div>
          </div>
        </div>

        {/* 3-Column Workspace */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Sidebar: Quick Filters & Technical Tags (Sticky) */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[84px] lg:col-span-3 lg:max-h-[calc(100vh-110px)] lg:self-start lg:overflow-y-auto">
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <p className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Bộ lọc nhanh
              </p>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => handleQuickFilterClick("ALL", false, false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                    activeTab === "posts" &&
                    activeStatusFilter === "ALL" &&
                    !activeHotspotOnly &&
                    !activeLockedOnly &&
                    !activeMineOnly &&
                    !activeAnsweredByMeOnly
                      ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                      : "text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Layers className="h-4 w-4 shrink-0" />
                    Tất cả câu hỏi
                  </span>
                  <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs font-semibold tabular-nums">
                    {stats?.totalQuestions ?? 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFilterClick("OPEN", false, false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                    activeTab === "posts" &&
                    activeStatusFilter === "OPEN" &&
                    !activeHotspotOnly &&
                    !activeLockedOnly &&
                    !activeMineOnly &&
                    !activeAnsweredByMeOnly
                      ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                      : "text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0 text-blue-600" />
                    Đang mở (OPEN)
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {stats?.openQuestions ?? 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFilterClick("RESOLVED", false, false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                    activeTab === "posts" &&
                    activeStatusFilter === "RESOLVED" &&
                    !activeHotspotOnly &&
                    !activeLockedOnly &&
                    !activeMineOnly &&
                    !activeAnsweredByMeOnly
                      ? "bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    Đã giải quyết
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {stats?.resolvedQuestions ?? 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFilterClick("ALL", true, false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                    activeTab === "posts" && activeHotspotOnly
                      ? "bg-rose-50 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                      : "text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Flame className="h-4 w-4 shrink-0 text-rose-500" />
                    Điểm nóng (≥{HOTSPOT_THRESHOLD})
                  </span>
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {stats?.openHotspotQuestions ?? 0}
                  </span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleQuickFilterClick("ALL", false, true)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                      activeTab === "posts" && activeLockedOnly
                        ? "bg-amber-50 font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Lock className="h-4 w-4 shrink-0 text-amber-500" />
                      Đã khóa
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      {stats?.lockedQuestions ?? 0}
                    </span>
                  </button>
                )}
              </div>

              <div className="mt-3 border-t pt-3">
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Của tôi
                </p>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => handlePersonalFilterClick("mine")}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                      activeTab === "posts" && activeMineOnly
                        ? "bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <UserRound className="h-4 w-4 shrink-0 text-indigo-600" />
                      Câu hỏi của tôi
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                      {stats?.myQuestions ?? 0}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePersonalFilterClick("answered")}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                      activeTab === "posts" && activeAnsweredByMeOnly
                        ? "bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <MessageCircle className="h-4 w-4 shrink-0 text-indigo-600" />
                      Đã trả lời
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                      {stats?.myAnsweredQuestions ?? 0}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between px-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Thẻ phổ biến
                </p>
                {activeTagId != null && (
                  <button
                    type="button"
                    onClick={() => handleTagClick(undefined)}
                    className="text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    Bỏ lọc
                  </button>
                )}
              </div>

              {tagsQuery.isLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-7 w-full rounded-lg" />
                  ))}
                </div>
              ) : tags.length === 0 ? (
                <p className="px-1 text-xs text-muted-foreground">Chưa có tag nào.</p>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex flex-col gap-0.5">
                    {tags.slice(0, visibleTagCount).map((tag) => {
                      const active = activeTagId === tag.id;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => handleTagClick(active ? undefined : tag.id)}
                          className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                          }`}
                        >
                          <span className="truncate font-mono">#{tag.slug}</span>
                          <span className="ml-2 shrink-0 tabular-nums text-[11px] opacity-80">
                            {tag.questionCount ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {tags.length > visibleTagCount ? (
                    <button
                      type="button"
                      onClick={() => setVisibleTagCount((c) => c + 8)}
                      className="w-full rounded-lg py-1 text-center text-[11px] font-medium text-blue-600 transition hover:bg-blue-50/70 dark:text-blue-400 dark:hover:bg-blue-950/40"
                    >
                      Xem thêm ({tags.length - visibleTagCount} thẻ)
                    </button>
                  ) : (
                    tags.length > 8 && (
                      <button
                        type="button"
                        onClick={() => setVisibleTagCount(8)}
                        className="w-full rounded-lg py-1 text-center text-[11px] font-medium text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
                      >
                        Thu gọn
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* Center Main Content */}
          <section className="flex min-w-0 flex-col gap-4 lg:col-span-6">
            {children({
              stats,
              tags,
              openAskModal: () => navigate("/forum/new"),
            })}
          </section>

          {/* Right Sidebar: Activity Trend (Instructor/Admin only) + Urgent Hotspots */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[84px] lg:col-span-3 lg:max-h-[calc(100vh-110px)] lg:self-start lg:overflow-y-auto">
            {isInstructorOrAdmin && <ForumTrendWidget />}
            <HotspotListWidget />
          </aside>
        </div>
      </div>
    </MainLayout>
  );
}
