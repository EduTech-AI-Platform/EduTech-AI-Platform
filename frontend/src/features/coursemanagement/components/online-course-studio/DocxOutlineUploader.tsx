import { shouldUseMockMediaAdapter } from "@/features/coursemanagement/api/lesson-media.api";
import {
  useDeleteLessonOutlineMutation,
  useLessonOutlinesQuery,
  useUploadDocxOutlineMutation,
} from "@/features/coursemanagement/hooks/useSlideStudio";
import type {
  LessonOutline,
  OutlineUsageMode,
} from "@/features/coursemanagement/types/slide-studio.types";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const MAX_DOCX_BYTES = 15 * 1024 * 1024;

interface DocxOutlineUploaderProps {
  courseId: string;
  lessonId: string;
  selectedOutlineId?: string;
  outlineOverrideText: string;
  outlineMode?: OutlineUsageMode;
  disabled?: boolean;
  onSelectOutline: (outline: LessonOutline | null) => void;
  onChangeOverrideText: (text: string) => void;
  onChangeOutlineMode?: (mode: OutlineUsageMode) => void;
  onApplySuggestedSlideCount?: (count: number) => void;
}

function extractApiError(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const maybeAxios = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    if (maybeAxios.response?.data?.message) return maybeAxios.response.data.message;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}

export function DocxOutlineUploader({
  courseId,
  lessonId,
  selectedOutlineId,
  outlineOverrideText,
  outlineMode = "GUIDE_AND_RESEARCH",
  disabled,
  onSelectOutline,
  onChangeOverrideText,
  onChangeOutlineMode,
  onApplySuggestedSlideCount,
}: DocxOutlineUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showOverrideEditor, setShowOverrideEditor] = useState(false);

  const enabled =
    !shouldUseMockMediaAdapter() && /^\d+$/.test(courseId) && /^\d+$/.test(lessonId);

  const { data: outlines = [], isLoading } = useLessonOutlinesQuery(courseId, lessonId, enabled);
  const uploadMutation = useUploadDocxOutlineMutation(courseId, lessonId);
  const deleteMutation = useDeleteLessonOutlineMutation(courseId, lessonId);

  const selectedOutline = outlines.find((o) => o.id === selectedOutlineId) ?? null;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (lower.endsWith(".doc")) {
      toast.error("Legacy .doc is not supported. Please save your Word outline as .docx.");
      return;
    }
    if (!lower.endsWith(".docx")) {
      toast.error("Please select a valid .docx Word outline file.");
      return;
    }
    if (file.size > MAX_DOCX_BYTES) {
      toast.error("DOCX outline file exceeds the 15MB limit.");
      return;
    }

    try {
      const parsed = await uploadMutation.mutateAsync(file);
      onSelectOutline(parsed);
      onChangeOverrideText("");
      toast.success(
        `Parsed "${parsed.documentTitle}" (${parsed.sections.length} sections, ~${parsed.suggestedSlideCount} slides)`,
      );
    } catch (error) {
      toast.error(extractApiError(error, "Failed to parse DOCX outline."));
    }
  };

  const handleDelete = async (outline: LessonOutline) => {
    try {
      await deleteMutation.mutateAsync(outline.id);
      if (selectedOutlineId === outline.id) {
        onSelectOutline(null);
        onChangeOverrideText("");
      }
      toast.success(`Removed outline "${outline.originalFilename}"`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to delete outline."));
    }
  };

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <FileText className="h-3.5 w-3.5 text-emerald-600" />
          DOCX Outline (Optional)
        </Label>
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => void handleFileChange(e)}
        />
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={disabled || !enabled || uploadMutation.isPending}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploadMutation.isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <FileUp className="h-3 w-3" />
          )}
          Import .docx
        </Button>
      </div>

      {isLoading ? (
        <p className="text-[11px] text-slate-500">Loading outlines...</p>
      ) : outlines.length === 0 ? (
        <p className="text-[11px] text-slate-500">
          Upload a Word (.docx) outline with headings, bullets, or tables to guide AI slide
          generation.
        </p>
      ) : (
        <div className="space-y-1.5">
          {outlines.map((outline) => {
            const isSelected = outline.id === selectedOutlineId;
            return (
              <div
                key={outline.id}
                className={cn(
                  "flex items-center justify-between gap-1.5 rounded border px-2.5 py-1.5 transition-colors",
                  isSelected
                    ? "border-emerald-600 bg-emerald-50/70"
                    : "border-slate-200 bg-white hover:bg-slate-50",
                )}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelectOutline(isSelected ? null : outline);
                    onChangeOverrideText("");
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-xs font-medium text-slate-900">
                    {outline.documentTitle || outline.originalFilename}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {outline.sections.length} sections • {outline.wordCount} words • suggests{" "}
                    {outline.suggestedSlideCount} slides
                  </p>
                </button>
                {isSelected ? (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 shrink-0 text-slate-500 hover:text-slate-900"
                    aria-label="Clear selected outline"
                    disabled={disabled}
                    onClick={() => {
                      onSelectOutline(null);
                      onChangeOverrideText("");
                    }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 shrink-0 text-slate-400 hover:text-red-600"
                  aria-label={`Delete outline ${outline.originalFilename}`}
                  disabled={disabled || deleteMutation.isPending}
                  onClick={() => void handleDelete(outline)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {selectedOutline ? (
        <div className="space-y-2 rounded border border-emerald-200 bg-white p-2.5">
          {onChangeOutlineMode ? (
            <div
              role="radiogroup"
              aria-label="DOCX outline usage mode"
              className="grid grid-cols-1 gap-1.5"
            >
              <button
                type="button"
                role="radio"
                aria-checked={outlineMode === "GUIDE_AND_RESEARCH"}
                disabled={disabled}
                onClick={() => onChangeOutlineMode("GUIDE_AND_RESEARCH")}
                className={cn(
                  "flex items-start gap-2 rounded border p-2 text-left transition-colors",
                  outlineMode === "GUIDE_AND_RESEARCH"
                    ? "border-blue-600 bg-blue-50/70"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50",
                )}
              >
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-900">
                    Gợi ý + AI Research thêm
                  </p>
                  <p className="text-[10px] leading-snug text-slate-600">
                    Dùng file Word làm khung dàn ý; AI tự tìm kiếm &amp; bổ sung ví dụ thực tế,
                    code mẫu và kiến thức mới nhất.
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={outlineMode === "STRICT_DOCX"}
                disabled={disabled}
                onClick={() => onChangeOutlineMode("STRICT_DOCX")}
                className={cn(
                  "flex items-start gap-2 rounded border p-2 text-left transition-colors",
                  outlineMode === "STRICT_DOCX"
                    ? "border-emerald-600 bg-emerald-50/70"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50",
                )}
              >
                <FileCheck2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-900">
                    Bám sát nội dung DOCX
                  </p>
                  <p className="text-[10px] leading-snug text-slate-600">
                    Giữ đúng nội dung, thuật ngữ, ví dụ và ý chính từ file Word, chỉ dàn trang
                    đẹp theo bố cục slide.
                  </p>
                </div>
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-semibold text-emerald-800">
              Parsed Outline Preview
            </span>
            {onApplySuggestedSlideCount ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="h-6 px-2 text-[11px] text-blue-700"
                disabled={disabled}
                onClick={() =>
                  onApplySuggestedSlideCount(selectedOutline.suggestedSlideCount)
                }
              >
                Use {selectedOutline.suggestedSlideCount} slides
              </Button>
            ) : null}
          </div>

          <ul className="max-h-32 space-y-1 overflow-y-auto text-[11px] text-slate-700">
            {selectedOutline.sections.map((sec, idx) => (
              <li key={`${sec.heading}-${idx}`} className="truncate">
                <span className="font-medium text-slate-900">
                  {idx + 1}. {sec.heading}
                </span>
                {sec.points.length > 0 ? (
                  <span className="text-slate-500"> ({sec.points.length} pts)</span>
                ) : null}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setShowOverrideEditor((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
          >
            {showOverrideEditor ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
            {showOverrideEditor ? "Hide outline text override" : "Edit extracted outline text"}
          </button>

          {showOverrideEditor ? (
            <Textarea
              rows={4}
              value={outlineOverrideText || selectedOutline.extractedText}
              onChange={(e) => onChangeOverrideText(e.target.value)}
              disabled={disabled}
              aria-label="Outline override text"
              className="text-xs"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
