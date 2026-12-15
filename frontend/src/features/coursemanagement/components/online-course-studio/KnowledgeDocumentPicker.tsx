import {
  isKnowledgeAdapterDisabled,
  validateKnowledgeFile,
} from "@/features/coursemanagement/api/knowledge-base.api";
import {
  useCourseKnowledgeLinksQuery,
  useKnowledgeDocumentPoller,
  useKnowledgeDocumentsQuery,
  useUploadKnowledgeDocumentMutation,
} from "@/features/coursemanagement/hooks/useKnowledgeDocuments";
import type { KnowledgeDocumentSummary } from "@/features/coursemanagement/types/knowledge-base.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  FileText,
  Loader2,
  Paperclip,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface KnowledgeDocumentPickerProps {
  selectedDocumentIds: string[];
  onChange: (ids: string[]) => void;
  courseId?: string;
  variant?: "compact" | "panel";
  disabled?: boolean;
  onProcessingChange?: (hasProcessing: boolean) => void;
  className?: string;
}

export function KnowledgeDocumentPicker({
  selectedDocumentIds,
  onChange,
  courseId,
  variant = "compact",
  disabled = false,
  onProcessingChange,
  className,
}: KnowledgeDocumentPickerProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const { data: documents = [], isLoading } = useKnowledgeDocumentsQuery(true);
  const { data: courseLinks = [] } = useCourseKnowledgeLinksQuery(courseId);
  const uploadMutation = useUploadKnowledgeDocumentMutation();

  const { hasProcessing } = useKnowledgeDocumentPoller(
    selectedDocumentIds,
    documents,
  );

  useEffect(() => {
    onProcessingChange?.(hasProcessing);
  }, [hasProcessing, onProcessingChange]);

  const linkedDocIds = useMemo(
    () => new Set(courseLinks.map((l) => l.document_id)),
    [courseLinks],
  );

  const selectedDocs = useMemo(
    () =>
      selectedDocumentIds.map((id) => ({
        id,
        doc: documents.find((d) => d.id === id),
      })),
    [selectedDocumentIds, documents],
  );

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateKnowledgeFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      const res = await uploadMutation.mutateAsync({ file });
      if (!selectedDocumentIds.includes(res.document.id)) {
        onChange([...selectedDocumentIds, res.document.id]);
      }
      if (res.document.status === "READY") {
        toast.success(`Attached "${res.document.original_filename}".`);
      } else {
        toast.info(
          `Uploading & indexing "${res.document.original_filename}"...`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to upload document.",
      );
    }
  };

  const toggleDocument = (doc: KnowledgeDocumentSummary) => {
    if (selectedDocumentIds.includes(doc.id)) {
      onChange(selectedDocumentIds.filter((id) => id !== doc.id));
    } else {
      onChange([...selectedDocumentIds, doc.id]);
    }
  };

  const removeDocument = (docId: string) => {
    onChange(selectedDocumentIds.filter((id) => id !== docId));
  };

  if (isKnowledgeAdapterDisabled()) {
    return null;
  }

  return (
    <div
      className={cn(
        variant === "panel"
          ? "rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
          : "space-y-2",
        className,
      )}
    >
      <input
        id={inputId}
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.pptx,.md,.markdown"
        className="sr-only"
        disabled={disabled || uploadMutation.isPending}
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={disabled || uploadMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5 bg-white text-slate-700"
          >
            {uploadMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Paperclip className="h-3.5 w-3.5" />
            )}
            Attach file (PDF/DOCX/PPTX/MD)
          </Button>

          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={disabled}
            onClick={() => setLibraryOpen((prev) => !prev)}
            className="gap-1 text-slate-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Knowledge Library ({documents.length})
            <ChevronDown
              className={cn(
                "h-3 w-3 transition-transform",
                libraryOpen && "rotate-180",
              )}
            />
          </Button>
        </div>

        {hasProcessing ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
            <Loader2 className="h-3 w-3 animate-spin" />
            Indexing attached file...
          </span>
        ) : null}
      </div>

      {libraryOpen ? (
        <div className="max-h-44 overflow-y-auto rounded-md border border-slate-200 bg-white p-2 shadow-xs space-y-1">
          {isLoading ? (
            <p className="py-2 text-center text-xs text-slate-500">
              Loading documents...
            </p>
          ) : documents.length === 0 ? (
            <p className="py-2 text-center text-xs text-slate-500">
              No knowledge documents uploaded yet.
            </p>
          ) : (
            documents.map((doc) => {
              const checked = selectedDocumentIds.includes(doc.id);
              const isLinked = linkedDocIds.has(doc.id);
              return (
                <label
                  key={doc.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-xs hover:bg-slate-50",
                    checked && "bg-blue-50/70",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled || doc.status === "FAILED"}
                      onChange={() => toggleDocument(doc)}
                      className="accent-blue-700"
                    />
                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="truncate font-medium text-slate-800">
                      {doc.original_filename}
                    </span>
                    {isLinked ? (
                      <Badge
                        variant="secondary"
                        className="shrink-0 px-1.5 py-0 text-[10px]"
                      >
                        Course doc
                      </Badge>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-500">
                    {doc.status === "READY"
                      ? doc.page_count
                        ? `${doc.page_count}p`
                        : "READY"
                      : doc.status}
                  </span>
                </label>
              );
            })
          )}
        </div>
      ) : null}

      {selectedDocs.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedDocs.map(({ id, doc }) => {
            const status = doc?.status ?? "PROCESSING";
            const label = doc?.original_filename ?? `${id.slice(0, 8)}...`;
            return (
              <span
                key={id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs",
                  status === "READY"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : status === "FAILED"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-amber-200 bg-amber-50 text-amber-800",
                )}
              >
                {status === "READY" ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                ) : status === "FAILED" ? (
                  <AlertCircle className="h-3 w-3 shrink-0" />
                ) : (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                )}
                <span className="max-w-[200px] truncate font-medium">
                  {label}
                </span>
                {doc?.page_count ? (
                  <span className="text-[10px] opacity-75">
                    ({doc.page_count}p)
                  </span>
                ) : null}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeDocument(id)}
                  aria-label={`Remove ${label}`}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
