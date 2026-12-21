import { shouldUseMockMediaAdapter } from "@/features/coursemanagement/api/lesson-media.api";
import {
  useDeleteSlideTemplateMutation,
  useSlideTemplatesQuery,
  useUploadSlideTemplateMutation,
} from "@/features/coursemanagement/hooks/useSlideStudio";
import type { SlideTemplate } from "@/features/coursemanagement/types/slide-studio.types";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";
import { Check, FileUp, LayoutTemplate, Loader2, Trash2 } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

const MAX_PPTX_BYTES = 25 * 1024 * 1024;

interface PptxTemplateSelectorProps {
  courseId: string;
  selectedTemplateId?: string;
  disabled?: boolean;
  onSelectTemplate: (template: SlideTemplate | null) => void;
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

export function PptxTemplateSelector({
  courseId,
  selectedTemplateId,
  disabled,
  onSelectTemplate,
}: PptxTemplateSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const enabled = !shouldUseMockMediaAdapter() && /^\d+$/.test(courseId);

  const { data: templates = [], isLoading } = useSlideTemplatesQuery(courseId, enabled);
  const uploadMutation = useUploadSlideTemplateMutation(courseId);
  const deleteMutation = useDeleteSlideTemplateMutation();

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (lower.endsWith(".ppt")) {
      toast.error("Legacy .ppt is not supported. Please save your template as .pptx.");
      return;
    }
    if (!lower.endsWith(".pptx")) {
      toast.error("Please select a valid .pptx PowerPoint template file.");
      return;
    }
    if (file.size > MAX_PPTX_BYTES) {
      toast.error("Template file exceeds the 25MB limit.");
      return;
    }

    try {
      const uploaded = await uploadMutation.mutateAsync({ file });
      onSelectTemplate(uploaded);
      toast.success(`Uploaded template "${uploaded.name}" (${uploaded.layouts.length} layouts)`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to upload PPTX template."));
    }
  };

  const handleDelete = async (template: SlideTemplate) => {
    try {
      await deleteMutation.mutateAsync(template.id);
      if (selectedTemplateId === template.id) {
        onSelectTemplate(null);
      }
      toast.success(`Deleted template "${template.name}"`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to delete template."));
    }
  };

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <LayoutTemplate className="h-3.5 w-3.5 text-blue-600" />
          PPTX Template (Optional)
        </Label>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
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
          Import .pptx
        </Button>
      </div>

      {isLoading ? (
        <p className="text-[11px] text-slate-500">Loading templates...</p>
      ) : (
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectTemplate(null)}
            className={cn(
              "flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-xs transition-colors",
              !selectedTemplateId
                ? "border-blue-600 bg-blue-50/70 font-medium text-blue-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            <span>Default Clean 16:9 Theme</span>
            {!selectedTemplateId ? <Check className="h-3.5 w-3.5 text-blue-600" /> : null}
          </button>

          {templates.map((tpl) => {
            const isSelected = tpl.id === selectedTemplateId;
            return (
              <div
                key={tpl.id}
                className={cn(
                  "flex items-center justify-between gap-1.5 rounded border px-2.5 py-1.5 transition-colors",
                  isSelected
                    ? "border-blue-600 bg-blue-50/70"
                    : "border-slate-200 bg-white hover:bg-slate-50",
                )}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectTemplate(tpl)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-xs font-medium text-slate-900">{tpl.name}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                    <span>
                      {tpl.pageWidth}×{tpl.pageHeight}
                    </span>
                    <span>• {tpl.layouts.length} layouts</span>
                    <span className="inline-flex items-center gap-0.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                        style={{ backgroundColor: tpl.themePalette.backgroundColor }}
                        title={`Background: ${tpl.themePalette.backgroundColor}`}
                      />
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                        style={{ backgroundColor: tpl.themePalette.titleColor }}
                        title={`Title: ${tpl.themePalette.titleColor}`}
                      />
                    </span>
                  </div>
                </button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 shrink-0 text-slate-400 hover:text-red-600"
                  aria-label={`Delete template ${tpl.name}`}
                  disabled={disabled || deleteMutation.isPending}
                  onClick={() => void handleDelete(tpl)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {selectedTemplate ? (
        <div className="rounded bg-white px-2.5 py-1.5 text-[11px] text-slate-600">
          Layouts:{" "}
          <span className="font-mono text-[10px] text-slate-800">
            {selectedTemplate.layouts
              .slice(0, 5)
              .map((l) => l.key)
              .join(", ")}
            {selectedTemplate.layouts.length > 5 ? ` +${selectedTemplate.layouts.length - 5}` : ""}
          </span>
        </div>
      ) : null}
    </div>
  );
}
