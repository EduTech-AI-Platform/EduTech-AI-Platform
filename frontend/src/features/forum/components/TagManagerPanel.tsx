import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { forumApi } from "../api/forum.api";
import type { TagResponse } from "../types/forum.types";

const TAGS_PAGE_SIZE = 10;

function normalizeTagCompact(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function toSlugPreview(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface TagManagerPanelProps {
  tags: TagResponse[];
}

export function TagManagerPanel({ tags }: TagManagerPanelProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmSimilarCreate, setConfirmSimilarCreate] = useState(false);

  const [editingTagId, setEditingTagId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(0);

  const pagedTagsQuery = useQuery({
    queryKey: ["forum", "tags", "paged", appliedSearch, page],
    queryFn: () =>
      forumApi.getPagedTags({
        q: appliedSearch || undefined,
        page,
        size: TAGS_PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const { exactDuplicate, similarTags } = useMemo(() => {
    const trimmed = name.trim();
    if (!trimmed) {
      return { exactDuplicate: null as TagResponse | null, similarTags: [] as TagResponse[] };
    }
    const lower = trimmed.toLowerCase();
    const slug = toSlugPreview(trimmed);
    const compact = normalizeTagCompact(trimmed);

    const exact =
      tags.find(
        (t) =>
          t.name.trim().toLowerCase() === lower ||
          (slug.length > 0 && t.slug.toLowerCase() === slug),
      ) ?? null;

    if (exact || compact.length < 2) {
      return { exactDuplicate: exact, similarTags: [] as TagResponse[] };
    }

    const similar = tags.filter((t) => {
      const tagCompact = normalizeTagCompact(t.name);
      const slugCompact = normalizeTagCompact(t.slug);
      if (tagCompact === compact || slugCompact === compact) return true;
      if (compact.length >= 3 && (tagCompact.includes(compact) || compact.includes(tagCompact))) {
        return true;
      }
      return false;
    });

    return { exactDuplicate: null, similarTags: similar.slice(0, 5) };
  }, [name, tags]);

  const pagedData = pagedTagsQuery.data;
  const totalPages = Math.max(1, pagedData?.totalPages ?? 1);
  const totalElements = pagedData?.totalElements ?? 0;
  const safePage = Math.min(page, totalPages - 1);
  const pagedTags = pagedData?.items ?? [];

  const handleTagSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(0);
  };

  const createTagMutation = useMutation({
    mutationFn: (tagName: string) => forumApi.createTag({ name: tagName }),
    onSuccess: (createdTag) => {
      toast.success(`Đã tạo tag "${createdTag.name}" (#${createdTag.slug}).`);
      setName("");
      setError(null);
      setConfirmSimilarCreate(false);
      queryClient.setQueryData<TagResponse[]>(["forum", "tags"], (prev) => {
        if (!prev) return [createdTag];
        if (prev.some((t) => t.id === createdTag.id)) return prev;
        return [...prev, createdTag];
      });
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"], refetchType: "all" });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Không thể tạo tag mới."));
    },
  });

  const updateTagMutation = useMutation({
    mutationFn: ({ id, tagName }: { id: number; tagName: string }) =>
      forumApi.updateTag(id, { name: tagName }),
    onSuccess: (updatedTag) => {
      toast.success(`Đã cập nhật tag "${updatedTag.name}".`);
      setEditingTagId(null);
      setEditingName("");
      queryClient.setQueryData<TagResponse[]>(["forum", "tags"], (prev) =>
        prev ? prev.map((t) => (t.id === updatedTag.id ? updatedTag : t)) : [updatedTag],
      );
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"], refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Không thể cập nhật tag."));
    },
  });

  const deleteTagMutation = useMutation({
    mutationFn: (id: number) => forumApi.deleteTag(id),
    onSuccess: (_, deletedId) => {
      toast.success("Đã xóa mềm tag.");
      queryClient.setQueryData<TagResponse[]>(["forum", "tags"], (prev) =>
        prev ? prev.filter((t) => t.id !== deletedId) : [],
      );
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"], refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Không thể xóa tag."));
    },
  });

  const submitCreateTag = (forceSimilar: boolean) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Vui lòng nhập tên tag.");
      return;
    }
    if (trimmed.length > 50) {
      setError("Tên tag tối đa 50 ký tự.");
      return;
    }
    if (exactDuplicate) {
      setError(`Tag "${exactDuplicate.name}" (#${exactDuplicate.slug}) đã tồn tại.`);
      return;
    }
    if (similarTags.length > 0 && !forceSimilar) {
      setConfirmSimilarCreate(true);
      setError(null);
      return;
    }
    setError(null);
    createTagMutation.mutate(trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCreateTag(false);
  };

  const handleSaveEdit = (tagId: number) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError("Tên tag không được để trống.");
      return;
    }
    if (trimmed.length > 50) {
      setError("Tên tag tối đa 50 ký tự.");
      return;
    }
    const lower = trimmed.toLowerCase();
    const slug = toSlugPreview(trimmed);
    const conflict = tags.find(
      (t) =>
        t.id !== tagId &&
        (t.name.trim().toLowerCase() === lower || (slug.length > 0 && t.slug.toLowerCase() === slug)),
    );
    if (conflict) {
      setError(`Tên tag bị trùng với "${conflict.name}" (#${conflict.slug}).`);
      return;
    }
    setError(null);
    updateTagMutation.mutate({ id: tagId, tagName: trimmed });
  };

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
          <Tags className="h-5 w-5 text-blue-600" />
          Quản lý danh mục Tag
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Thêm, sửa hoặc xóa mềm tag kỹ thuật cho diễn đàn. Hệ thống tự động chuẩn hóa slug không dấu.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
              setConfirmSimilarCreate(false);
            }}
            placeholder="Ví dụ: Spring Boot, PostgreSQL, Docker..."
            maxLength={50}
            disabled={createTagMutation.isPending}
            className="rounded-xl"
          />
          <Button
            type="submit"
            className="rounded-xl bg-blue-600 text-white hover:bg-blue-700"
            disabled={createTagMutation.isPending || Boolean(exactDuplicate)}
          >
            <Plus className="mr-1 h-4 w-4" />
            {createTagMutation.isPending ? "Đang tạo..." : "Thêm tag"}
          </Button>
        </div>

        {exactDuplicate && (
          <p className="text-xs font-medium text-destructive">
            Tag &ldquo;{exactDuplicate.name}&rdquo; (#{exactDuplicate.slug}) đã tồn tại, không thể tạo trùng.
          </p>
        )}

        {!exactDuplicate && similarTags.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="flex-1 space-y-2">
                <p>
                  Đã có tag tương tự trong hệ thống:{" "}
                  {similarTags.map((t, idx) => (
                    <span key={t.id}>
                      {idx > 0 && ", "}
                      <strong>{t.name}</strong>{" "}
                      <span className="font-mono text-[11px] opacity-80">(#{t.slug})</span>
                    </span>
                  ))}
                  . Bạn có chắc chắn vẫn muốn tạo tag <strong>&ldquo;{name.trim()}&rdquo;</strong> không?
                </p>
                {confirmSimilarCreate && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 rounded-lg bg-amber-600 px-3 text-xs text-white hover:bg-amber-700"
                      disabled={createTagMutation.isPending}
                      onClick={() => submitCreateTag(true)}
                    >
                      Vẫn tạo tag mới
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 rounded-lg px-2.5 text-xs"
                      onClick={() => {
                        setName("");
                        setConfirmSimilarCreate(false);
                      }}
                    >
                      Hủy bỏ
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {error && <p className="text-xs text-destructive">{error}</p>}
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Danh sách hiện có ({totalElements})
          </p>
          <form onSubmit={handleTagSearchSubmit} className="flex w-full items-center gap-1.5 sm:w-auto">
            <div className="relative flex-1 sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm tên hoặc slug tag..."
                className="h-8 rounded-lg pl-8 pr-7 text-xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setAppliedSearch("");
                    setPage(0);
                  }}
                  aria-label="Xóa từ khóa lọc tag"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Button type="submit" size="sm" variant="outline" className="h-8 rounded-lg px-2.5 text-xs">
              Tìm
            </Button>
          </form>
        </div>

        {pagedTagsQuery.isLoading ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
            Đang tải danh sách tag...
          </p>
        ) : pagedTags.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {appliedSearch ? "Không tìm thấy tag phù hợp." : "Chưa có tag nào."}
          </p>
        ) : (
          <div className="space-y-1.5">
            {pagedTags.map((tag) => {
              const isEditing = editingTagId === tag.id;
              return (
                <div
                  key={tag.id}
                  className="flex items-center justify-between gap-2 rounded-xl border bg-background px-3.5 py-2 text-sm"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <Input
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        maxLength={50}
                        disabled={updateTagMutation.isPending}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-emerald-600"
                        disabled={updateTagMutation.isPending}
                        onClick={() => handleSaveEdit(tag.id)}
                        title="Lưu"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        disabled={updateTagMutation.isPending}
                        onClick={() => {
                          setEditingTagId(null);
                          setEditingName("");
                        }}
                        title="Hủy"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium">{tag.name}</span>
                        <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                          #{tag.slug}
                        </Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          ({tag.questionCount ?? 0} bài)
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          disabled={updateTagMutation.isPending || deleteTagMutation.isPending}
                          onClick={() => {
                            setError(null);
                            setEditingTagId(tag.id);
                            setEditingName(tag.name);
                          }}
                          title="Sửa tag"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={updateTagMutation.isPending || deleteTagMutation.isPending}
                          onClick={() => {
                            if (window.confirm(`Xóa mềm tag "${tag.name}"?`)) {
                              deleteTagMutation.mutate(tag.id);
                            }
                          }}
                          title="Xóa tag"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
            <span>
              Trang <strong className="text-foreground">{safePage + 1}</strong> / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-lg px-2.5 text-xs"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                Trước
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-lg px-2.5 text-xs"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Sau
                <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
