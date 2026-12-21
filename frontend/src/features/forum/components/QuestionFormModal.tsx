import { useEffect, useState } from "react";
import { Tag as TagIcon, X } from "lucide-react";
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
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";
import { ForumRichTextEditor, hasRichTextContent } from "./ForumRichTextEditor";
import type { CreateQuestionRequest, TagResponse } from "../types/forum.types";

interface QuestionFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  tags: TagResponse[];
  initialValues?: {
    title: string;
    content: string;
    codeSnippet: string | null;
    tagIds: number[];
  };
  isSubmitting: boolean;
  onSubmit: (payload: CreateQuestionRequest) => Promise<void>;
}

export function QuestionFormModal({
  open,
  onOpenChange,
  mode,
  tags,
  initialValues,
  isSubmitting,
  onSubmit,
}: QuestionFormModalProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(initialValues?.title ?? "");
      setContent(initialValues?.content ?? "");
      setSelectedTagIds(initialValues?.tagIds ?? []);
      setValidationError(null);
    }
  }, [open, initialValues]);

  const toggleTag = (tagId: number) => {
    setValidationError(null);
    setSelectedTagIds((prev) => {
      if (prev.includes(tagId)) {
        return prev.filter((id) => id !== tagId);
      }
      if (prev.length >= 5) {
        setValidationError("Mỗi câu hỏi chỉ được chọn tối đa 5 tag.");
        return prev;
      }
      return [...prev, tagId];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle) {
      setValidationError("Vui lòng nhập tiêu đề câu hỏi.");
      return;
    }
    if (trimmedTitle.length > 50) {
      setValidationError("Tiêu đề không được vượt quá 50 ký tự.");
      return;
    }
    if (!hasRichTextContent(trimmedContent)) {
      setValidationError("Vui lòng nhập nội dung chi tiết câu hỏi.");
      return;
    }
    if (selectedTagIds.length < 1 || selectedTagIds.length > 5) {
      setValidationError("Vui lòng chọn từ 1 đến 5 tag.");
      return;
    }

    setValidationError(null);
    try {
      await onSubmit({
        title: trimmedTitle,
        content: trimmedContent,
        codeSnippet: initialValues?.codeSnippet ?? null,
        tagIds: selectedTagIds,
      });
    } catch {
      // Error toast is handled by the parent mutation onError
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Đặt câu hỏi mới" : "Chỉnh sửa câu hỏi"}
          </DialogTitle>
          <DialogDescription>
            Mô tả rõ lỗi gặp phải, ngữ cảnh và đoạn code minh họa (nếu có) để mọi người hỗ trợ nhanh nhất.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {validationError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {validationError}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="forum-question-title">
                Tiêu đề <span className="text-destructive">*</span>
              </Label>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {title.trim().length}/50
              </span>
            </div>
            <Input
              id="forum-question-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Lỗi LazyInitializationException ở Spring"
              maxLength={50}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="forum-question-content">
              Nội dung chi tiết <span className="text-destructive">*</span>
            </Label>
            <ForumRichTextEditor
              id="forum-question-content"
              value={content}
              onChange={setContent}
              onUploadingChange={setIsUploadingImages}
              placeholder="Trình bày vấn đề, thông báo lỗi..."
              disabled={isSubmitting}
              minHeightClass="min-h-[160px]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-1.5">
                <TagIcon className="h-4 w-4 text-muted-foreground" />
                Chọn Tag <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs text-muted-foreground">
                Đã chọn {selectedTagIds.length}/5 (tối thiểu 1)
              </span>
            </div>

            {tags.length === 0 ? (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                Chưa có tag nào trong hệ thống. Vui lòng liên hệ Admin tạo tag trước khi đặt câu hỏi.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 rounded-md border p-3">
                {tags.map((tag) => {
                  const selected = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      disabled={isSubmitting}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        selected
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-border bg-background text-foreground hover:bg-muted",
                      )}
                    >
                      <span>{tag.name}</span>
                      {selected && <X className="h-3 w-3" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploadingImages || tags.length === 0}>
              {isUploadingImages
                ? "Đang tải ảnh..."
                : isSubmitting
                  ? "Đang lưu..."
                  : mode === "create"
                    ? "Đăng câu hỏi"
                    : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

