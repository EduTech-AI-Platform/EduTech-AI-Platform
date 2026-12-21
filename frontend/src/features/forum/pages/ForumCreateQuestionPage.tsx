import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  Loader2,
  MessageSquareText,
  PenLine,
  Search,
  Send,
  Tag as TagIcon,
  X,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { forumApi } from "../api/forum.api";
import { useForumActor } from "../hooks/useForumActor";
import {
  ForumRichTextContent,
  ForumRichTextEditor,
  hasRichTextContent,
} from "../components/ForumRichTextEditor";
import type { CreateQuestionRequest } from "../types/forum.types";

const TITLE_MAX_LENGTH = 50;
const TITLE_RECOMMENDED_MIN = 15;

export default function ForumCreateQuestionPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAdmin } = useForumActor();

  useEffect(() => {
    if (isAdmin) {
      navigate("/forum", { replace: true });
    }
  }, [isAdmin, navigate]);

  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [tagSearch, setTagSearch] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);

  const tagsQuery = useQuery({
    queryKey: ["forum", "tags"],
    queryFn: forumApi.getTags,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const tags = tagsQuery.data ?? [];

  const filteredTags = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    if (!q) return tags;
    return tags.filter(
      (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [tags, tagSearch]);

  const selectedTags = useMemo(
    () => tags.filter((t) => selectedTagIds.includes(t.id)),
    [tags, selectedTagIds],
  );

  const createMutation = useMutation({
    mutationFn: (payload: CreateQuestionRequest) => forumApi.createQuestion(payload),
    onSuccess: (created) => {
      toast.success("Đã đăng câu hỏi mới.");
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"] });
      navigate(`/forum/${created.id}`, { replace: true });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể đăng câu hỏi."));
    },
  });

  const trimmedTitle = title.trim();
  const hasContent = hasRichTextContent(content);

  const isDirty =
    !createMutation.isSuccess &&
    (trimmedTitle.length > 0 || hasContent || selectedTagIds.length > 0);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const checklist = useMemo(() => {
    const items = [
      {
        label: `Tiêu đề rõ ràng (≥ ${TITLE_RECOMMENDED_MIN} ký tự)`,
        done: trimmedTitle.length >= TITLE_RECOMMENDED_MIN,
      },
      {
        label: "Có nội dung mô tả hoặc ảnh chụp lỗi",
        done: hasContent,
      },
      {
        label: "Đã chọn 1–5 thẻ kỹ thuật",
        done: selectedTagIds.length >= 1 && selectedTagIds.length <= 5,
      },
    ];
    const doneCount = items.filter((i) => i.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    return { items, percent };
  }, [trimmedTitle.length, hasContent, selectedTagIds.length]);

  const toggleTag = (tagId: number) => {
    setValidationError(null);
    setSelectedTagIds((prev) => {
      if (prev.includes(tagId)) {
        return prev.filter((id) => id !== tagId);
      }
      if (prev.length >= 5) {
        toast.warning("Mỗi câu hỏi chỉ được chọn tối đa 5 thẻ kỹ thuật.");
        return prev;
      }
      return [...prev, tagId];
    });
  };

  const handleRequestLeave = () => {
    if (isDirty) {
      setLeaveDialogOpen(true);
      return;
    }
    navigate("/forum");
  };

  const handleSubmit = () => {
    if (!trimmedTitle) {
      setValidationError("Vui lòng nhập tiêu đề câu hỏi.");
      setViewMode("edit");
      return;
    }
    if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      setValidationError(`Tiêu đề không được vượt quá ${TITLE_MAX_LENGTH} ký tự.`);
      setViewMode("edit");
      return;
    }
    if (!hasContent) {
      setValidationError("Vui lòng nhập nội dung chi tiết hoặc chèn ảnh minh họa.");
      setViewMode("edit");
      return;
    }
    if (selectedTagIds.length < 1 || selectedTagIds.length > 5) {
      setValidationError("Vui lòng chọn từ 1 đến 5 thẻ kỹ thuật phù hợp.");
      return;
    }

    setValidationError(null);
    createMutation.mutate({
      title: trimmedTitle,
      content: content.trim(),
      codeSnippet: null,
      tagIds: selectedTagIds,
    });
  };

  return (
    <MainLayout pathName={{ forum: "Diễn đàn Hỏi & Đáp", new: "Đặt câu hỏi mới" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 pb-12">
        {/* Sticky Top Bar */}
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/95 px-4 py-3 shadow-xs backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-full px-3 text-xs"
              onClick={handleRequestLeave}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Quay lại Diễn đàn
            </Button>

            <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-white">
                <MessageSquareText className="h-3.5 w-3.5" />
              </div>
              <span>Diễn đàn Hỏi &amp; Đáp</span>
              <span>/</span>
              <span className="font-semibold text-foreground">Đặt câu hỏi mới</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Edit / Preview Segmented Toggle */}
            <div className="flex items-center rounded-full border bg-muted/50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                  viewMode === "edit"
                    ? "bg-background font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                Soạn thảo
              </button>
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                  viewMode === "preview"
                    ? "bg-background font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Xem trước
              </button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-full px-3 text-xs"
              onClick={handleRequestLeave}
              disabled={createMutation.isPending}
            >
              Hủy
            </Button>

            <Button
              type="button"
              size="sm"
              className="h-8 rounded-full bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              onClick={handleSubmit}
              disabled={createMutation.isPending || isUploadingImages}
            >
              {isUploadingImages ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Đang tải ảnh...
                </>
              ) : createMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Đang đăng...
                </>
              ) : (
                <>
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  Đăng câu hỏi
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Validation Banner */}
        {validationError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <span className="flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {validationError}
            </span>
            <button
              type="button"
              onClick={() => setValidationError(null)}
              className="text-rose-500 hover:text-rose-700"
              aria-label="Đóng thông báo lỗi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Main Workspace: 2 columns in edit mode, clean focused layout in preview mode */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left / Main Column */}
          <div
            className={`flex min-w-0 flex-col gap-5 ${
              viewMode === "preview" ? "mx-auto w-full max-w-4xl lg:col-span-12" : "lg:col-span-8"
            }`}
          >
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Đặt câu hỏi kỹ thuật mới
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                Mô tả rõ ngữ cảnh lỗi và đính kèm ảnh chụp màn hình để Giảng viên &amp; đồng đội hỗ trợ nhanh nhất.
              </p>
            </div>

            {viewMode === "edit" ? (
              <>
                {/* Card 1: Title */}
                <div className="rounded-2xl border bg-card p-5 shadow-xs">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label
                      htmlFor="forum-new-title"
                      className="text-sm font-semibold text-foreground"
                    >
                      Tiêu đề câu hỏi <span className="text-rose-500">*</span>
                    </label>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        trimmedTitle.length > TITLE_MAX_LENGTH
                          ? "font-semibold text-rose-600"
                          : "text-muted-foreground"
                      }`}
                    >
                      {trimmedTitle.length}/{TITLE_MAX_LENGTH}
                    </span>
                  </div>

                  <Input
                    id="forum-new-title"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="Ví dụ: Lỗi LazyInitializationException ở Spring"
                    maxLength={TITLE_MAX_LENGTH}
                    disabled={createMutation.isPending}
                    className="h-10 rounded-xl text-sm"
                  />

                  <p className="mt-2 text-xs text-muted-foreground">
                    Nêu ngắn gọn tên lỗi hoặc công nghệ liên quan (khuyên dùng từ{" "}
                    {TITLE_RECOMMENDED_MIN} ký tự trở lên).
                  </p>
                </div>

                {/* Card 2: Rich Text Content (Single clean frame, no nested borders) */}
                <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
                  <div className="border-b px-5 py-3">
                    <label
                      htmlFor="forum-new-content"
                      className="text-sm font-semibold text-foreground"
                    >
                      Nội dung chi tiết <span className="text-rose-500">*</span>
                    </label>
                  </div>

                  <ForumRichTextEditor
                    id="forum-new-content"
                    value={content}
                    onChange={(html) => {
                      setContent(html);
                      if (validationError) setValidationError(null);
                    }}
                    onUploadingChange={setIsUploadingImages}
                    placeholder="Trình bày vấn đề, thông báo lỗi, các bước đã thử..."
                    disabled={createMutation.isPending}
                    minHeightClass="min-h-[260px]"
                    borderless
                  />
                </div>
              </>
            ) : (
              /* Preview Mode */
              <div className="rounded-2xl border bg-card p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between gap-2 border-b pb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                    <Eye className="h-3.5 w-3.5" />
                    Chế độ Xem trước (ảnh hiển thị kích thước đầy đủ)
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => setViewMode("edit")}
                  >
                    <PenLine className="mr-1 h-3 w-3" />
                    Quay lại soạn thảo
                  </Button>
                </div>

                <h2 className="text-xl font-bold leading-snug text-foreground">
                  {trimmedTitle || (
                    <span className="italic text-muted-foreground">Chưa nhập tiêu đề câu hỏi...</span>
                  )}
                </h2>

                <div className="mt-4">
                  {hasContent ? (
                    <ForumRichTextContent content={content} />
                  ) : (
                    <p className="text-sm italic text-muted-foreground">
                      Chưa có nội dung chi tiết.
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t pt-4">
                  {selectedTags.length > 0 ? (
                    selectedTags.map((tag) => (
                      <span
                        key={tag.id}
                        className="rounded-md bg-muted px-2.5 py-1 font-mono text-xs text-muted-foreground"
                      >
                        #{tag.slug}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs italic text-muted-foreground">
                      Chưa chọn thẻ kỹ thuật nào.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Sticky Sidebar (hidden in preview mode so preview stays clean) */}
          {viewMode === "edit" && (
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[80px] lg:col-span-4">
            {/* Card 1: Tag Picker */}
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <TagIcon className="h-4 w-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-foreground">
                    Chọn Thẻ kỹ thuật <span className="text-rose-500">*</span>
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    selectedTagIds.length >= 1
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  Đã chọn {selectedTagIds.length}/5
                </span>
              </div>

              {/* Quick filter input */}
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  placeholder="Tìm thẻ kỹ thuật..."
                  className="h-8 rounded-lg pl-8 pr-7 text-xs"
                />
                {tagSearch && (
                  <button
                    type="button"
                    onClick={() => setTagSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Xóa từ khóa lọc thẻ"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {selectedTags.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5 border-b pb-3">
                  {selectedTags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 font-mono text-[11px] font-medium text-white transition hover:bg-blue-700"
                    >
                      #{tag.slug}
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                Thẻ gợi ý (bấm để chọn):
              </p>

              {tagsQuery.isLoading ? (
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Skeleton key={i} className="h-7 w-20 rounded-full" />
                  ))}
                </div>
              ) : filteredTags.length === 0 ? (
                <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
                  {tags.length === 0
                    ? "Chưa có thẻ kỹ thuật nào trong hệ thống."
                    : "Không tìm thấy thẻ phù hợp."}
                </p>
              ) : (
                <div className="flex max-h-60 flex-wrap gap-1.5 overflow-y-auto pr-1">
                  {filteredTags.map((tag) => {
                    const selected = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleTag(tag.id)}
                        disabled={createMutation.isPending}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-xs transition ${
                          selected
                            ? "border-blue-600 bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            : "border-border bg-background text-muted-foreground hover:border-blue-300 hover:text-foreground"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        #{tag.slug}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedTagIds.length === 0 && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  Vui lòng chọn từ 1 đến 5 thẻ kỹ thuật phù hợp.
                </p>
              )}
            </div>

            {/* Card 2: Real-time Completeness Checklist */}
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">Độ đầy đủ câu hỏi</h2>
                <span className="text-xs font-bold tabular-nums text-foreground">
                  {checklist.percent}%
                </span>
              </div>

              <div className="mb-3.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    checklist.percent >= 75
                      ? "bg-emerald-500"
                      : checklist.percent >= 50
                        ? "bg-amber-500"
                        : "bg-blue-500"
                  }`}
                  style={{ width: `${checklist.percent}%` }}
                />
              </div>

              <ul className="space-y-2">
                {checklist.items.map((item) => (
                  <li
                    key={item.label}
                    className={`flex items-start gap-2 text-xs ${
                      item.done
                        ? "font-medium text-emerald-700 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                    )}
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
          )}
        </div>
      </div>

      {/* Confirm Leave Dialog */}
      <Dialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rời khỏi trang soạn câu hỏi?</DialogTitle>
            <DialogDescription>
              Bạn đang có nội dung câu hỏi chưa đăng. Nếu rời trang ngay lúc này, các thông tin đã
              nhập sẽ bị mất.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-row justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setLeaveDialogOpen(false)}>
              Ở lại soạn tiếp
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setLeaveDialogOpen(false);
                navigate("/forum");
              }}
            >
              Rời trang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

