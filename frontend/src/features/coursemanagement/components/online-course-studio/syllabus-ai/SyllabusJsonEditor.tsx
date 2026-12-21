import type { SyllabusDraft } from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { AlertCircle, Check, Copy, RotateCcw, Wand2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface SyllabusJsonEditorProps {
  rawJson: string;
  jsonError: string | null;
  lastValidDraft: SyllabusDraft | null;
  onChangeRawJson: (nextRaw: string) => void;
  onFormatJson: () => void;
  onRevertToLastValid: () => void;
}

export function SyllabusJsonEditor({
  rawJson,
  jsonError,
  lastValidDraft,
  onChangeRawJson,
  onFormatJson,
  onRevertToLastValid,
}: SyllabusJsonEditorProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawJson);
      setCopied(true);
      toast.success("Syllabus JSON copied to clipboard.");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Unable to copy JSON to clipboard.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
        <span className="text-xs font-medium text-slate-600">
          Structured Syllabus JSON (Zod-validated in real time)
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={!rawJson.trim()}
            onClick={onFormatJson}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Format JSON
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={!rawJson.trim()}
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy JSON
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={!lastValidDraft}
            onClick={onRevertToLastValid}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Revert to last valid
          </Button>
        </div>
      </div>

      {jsonError ? (
        <Alert variant="destructive" className="border-rose-300 bg-rose-50/80">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="text-xs font-semibold">
            Invalid Syllabus JSON
          </AlertTitle>
          <AlertDescription className="text-xs">{jsonError}</AlertDescription>
        </Alert>
      ) : null}

      <Textarea
        aria-label="Syllabus JSON Editor"
        value={rawJson}
        onChange={(e) => onChangeRawJson(e.target.value)}
        placeholder='{\n  "title": "Course Title",\n  "level": "INTERMEDIATE",\n  "estimatedHours": 6,\n  "modules": []\n}'
        spellCheck={false}
        className="min-h-[480px] font-mono text-xs leading-relaxed"
      />
    </div>
  );
}
