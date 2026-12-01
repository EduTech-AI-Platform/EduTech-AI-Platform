import { useState, useEffect, useMemo, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, AlertCircle, RefreshCw, Lock } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { technicalGroupApi } from "../api/technical-group.api";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";

export interface TopicGeneralInfoFormData {
  name: string;
  technicalGroupId: number;
  passingScore: number;
  passCriteriaNote: string;
  maxRetakeCount: number;
  retakeScoreCap: number;
}

interface Props {
  topic: {
    id?: number;
    code: string;
    version: string;
    name: string;
    technicalGroupId?: number;
    technicalGroupName?: string;
    technicalGroupCode?: string;
    passingScore?: number;
    passCriteriaNote?: string;
    maxRetakeCount?: number;
    retakeScoreCap?: number;
    status?: string;
  };
  onDirtyChange?: (isDirty: boolean) => void;
  onSubmit: (data: TopicGeneralInfoFormData) => Promise<void> | void;
  onCancel: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  externalError?: string | null;
  onRetry?: () => void;
}

export function TopicGeneralInfoForm({
  topic,
  onDirtyChange,
  onSubmit,
  onCancel,
  submitLabel = "Save Changes",
  cancelLabel = "Cancel",
  isSubmitting = false,
  externalError,
  onRetry,
}: Props) {
  // Initial values prefilled strictly from topic (or fallback defaults ONLY if null/undefined)
  const initialValues = useMemo<TopicGeneralInfoFormData>(() => {
    return {
      name: topic.name || "",
      technicalGroupId: topic.technicalGroupId ? Number(topic.technicalGroupId) : 0,
      passingScore: topic.passingScore !== undefined && topic.passingScore !== null ? Number(topic.passingScore) : 6.0,
      passCriteriaNote: topic.passCriteriaNote || "",
      maxRetakeCount: topic.maxRetakeCount !== undefined && topic.maxRetakeCount !== null ? Number(topic.maxRetakeCount) : 2,
      retakeScoreCap: topic.retakeScoreCap !== undefined && topic.retakeScoreCap !== null ? Number(topic.retakeScoreCap) : 7.0,
    };
  }, [topic]);

  const [name, setName] = useState(initialValues.name);
  const [technicalGroupId, setTechnicalGroupId] = useState(initialValues.technicalGroupId);
  const [passingScore, setPassingScore] = useState<string | number>(initialValues.passingScore);
  const [passCriteriaNote, setPassCriteriaNote] = useState(initialValues.passCriteriaNote);
  const [maxRetakeCount, setMaxRetakeCount] = useState<string | number>(initialValues.maxRetakeCount);
  const [retakeScoreCap, setRetakeScoreCap] = useState<string | number>(initialValues.retakeScoreCap);

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Real Technical Group API - NO mock fallback to avoid invalid IDs
  const {
    data: tgData,
    isLoading: isLoadingTg,
    isError: isErrorTg,
    error: tgError,
    refetch: refetchTg,
  } = useQuery({
    queryKey: ["technical-groups-select"],
    queryFn: () => technicalGroupApi.getPage({ page: 0, size: 100 }),
    staleTime: 5 * 60 * 1000,
  });

  const technicalGroups = useMemo(() => {
    const list = Array.isArray(tgData?.content) ? [...tgData.content] : [];
    // If current topic's technical group is not in list (e.g. inactive or newly assigned), keep it present
    if (
      technicalGroupId &&
      !list.some((tg: any) => Number(tg.id) === Number(technicalGroupId))
    ) {
      list.unshift({
        id: technicalGroupId,
        name: topic.technicalGroupName || topic.technicalGroupCode || `Technical Group #${technicalGroupId}`,
        code: topic.technicalGroupCode,
        isActive: true,
      } as any);
    }
    return list;
  }, [tgData?.content, technicalGroupId, topic]);

  // Compute dirty state
  const isDirty = useMemo(() => {
    const numPassingScore = Number(passingScore);
    const numRetakeCount = Number(maxRetakeCount);
    const numRetakeCap = Number(retakeScoreCap);

    return (
      name.trim() !== initialValues.name.trim() ||
      Number(technicalGroupId) !== Number(initialValues.technicalGroupId) ||
      numPassingScore !== initialValues.passingScore ||
      passCriteriaNote.trim() !== initialValues.passCriteriaNote.trim() ||
      numRetakeCount !== initialValues.maxRetakeCount ||
      numRetakeCap !== initialValues.retakeScoreCap
    );
  }, [name, technicalGroupId, passingScore, passCriteriaNote, maxRetakeCount, retakeScoreCap, initialValues]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!name.trim()) {
      errors.name = "Topic name is required";
    }

    if (!technicalGroupId || technicalGroupId <= 0) {
      errors.technicalGroupId = "Technical group is required";
    }

    const numPassingScore = Number(passingScore);
    if (isNaN(numPassingScore) || numPassingScore < 0 || numPassingScore > 10) {
      errors.passingScore = "Passing score must be between 0.0 and 10.0";
    }

    const numRetakeCount = Number(maxRetakeCount);
    if (
      isNaN(numRetakeCount) ||
      !Number.isInteger(numRetakeCount) ||
      numRetakeCount < 0 ||
      numRetakeCount > 10
    ) {
      errors.maxRetakeCount = "Re-Test number must be an integer between 0 and 10";
    }

    const numRetakeCap = Number(retakeScoreCap);
    if (isNaN(numRetakeCap) || numRetakeCap < 0 || numRetakeCap > 10) {
      errors.retakeScoreCap = "Retake score cap must be between 0.0 and 10.0";
    }

    setValidationErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    onSubmit({
      name: name.trim(),
      technicalGroupId: Number(technicalGroupId),
      passingScore: numPassingScore,
      passCriteriaNote: passCriteriaNote.trim(),
      maxRetakeCount: numRetakeCount,
      retakeScoreCap: numRetakeCap,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* External Error Banner (e.g. Save failed) with Retry */}
      {externalError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive flex items-start gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <p className="font-semibold text-xs tracking-tight">Save Error</p>
            <p className="text-xs text-destructive/90 leading-relaxed">{externalError}</p>
          </div>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              disabled={isSubmitting}
              className="h-7 px-2.5 text-xs border-destructive/40 hover:bg-destructive/15 text-destructive gap-1"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          )}
        </div>
      )}

      {/* Row 1: Code & Version (Read-only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/30">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground flex items-center gap-1">
            <Lock className="h-3 w-3 text-muted-foreground/70" />
            <span>Topic Code</span>
          </Label>
          <div className="font-mono text-sm font-bold text-foreground">
            {topic.code || "—"}
          </div>
        </div>

        <div className="space-y-1 sm:text-right">
          <Label className="text-xs text-muted-foreground">Version & Status</Label>
          <div className="flex items-center gap-1.5 sm:justify-end">
            <Badge variant="outline" className="font-mono text-xs font-semibold px-2">
              v{topic.version || "1.0"}
            </Badge>
            <Badge
              className={`text-[11px] font-semibold uppercase px-2 ${
                (topic.status || "DRAFT") === "ACTIVE"
                  ? "bg-emerald-600 text-white"
                  : (topic.status || "DRAFT") === "DRAFT"
                  ? "bg-amber-500 text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {topic.status || "DRAFT"}
            </Badge>
          </div>
        </div>
      </div>

      {/* Row 2: Topic Name */}
      <div className="space-y-1.5">
        <Label htmlFor="topic-edit-name" className="text-xs font-medium">
          Topic Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="topic-edit-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (validationErrors.name) {
              setValidationErrors((prev) => ({ ...prev, name: "" }));
            }
          }}
          placeholder="e.g. [NFP] ORM Framework - Hibernate"
          disabled={isSubmitting}
          className={validationErrors.name ? "border-destructive focus-visible:ring-destructive" : ""}
        />
        {validationErrors.name && (
          <p className="text-[11px] text-destructive">{validationErrors.name}</p>
        )}
      </div>

      {/* Row 3: Technical Group */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="topic-edit-tg" className="text-xs font-medium">
            Technical Group <span className="text-destructive">*</span>
          </Label>
          {isErrorTg && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void refetchTg()}
              className="h-5 px-1.5 text-[11px] text-destructive gap-1 hover:bg-destructive/10"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Retry Load</span>
            </Button>
          )}
        </div>

        {isErrorTg ? (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive flex items-center justify-between">
            <span>
              Failed to load Technical Groups: {extractApiErrorMessage(tgError, "Network error")}
            </span>
          </div>
        ) : (
          <Select
            value={technicalGroupId ? String(technicalGroupId) : ""}
            onValueChange={(val) => {
              setTechnicalGroupId(Number(val));
              if (validationErrors.technicalGroupId) {
                setValidationErrors((prev) => ({ ...prev, technicalGroupId: "" }));
              }
            }}
            disabled={isSubmitting || isLoadingTg}
          >
            <SelectTrigger
              id="topic-edit-tg"
              className={
                validationErrors.technicalGroupId
                  ? "border-destructive focus-visible:ring-destructive"
                  : ""
              }
            >
              {isLoadingTg ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading groups...</span>
                </div>
              ) : (
                <SelectValue placeholder="Select technical group" />
              )}
            </SelectTrigger>
            <SelectContent>
              {technicalGroups.map((tg: any) => (
                <SelectItem key={tg.id} value={String(tg.id)}>
                  {tg.name} {tg.code ? `(${tg.code})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {validationErrors.technicalGroupId && (
          <p className="text-[11px] text-destructive">{validationErrors.technicalGroupId}</p>
        )}
      </div>

      {/* Row 4: Passing Score & Pass Criteria */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="topic-edit-passing-score" className="text-xs font-medium">
            Passing Score
          </Label>
          <Input
            id="topic-edit-passing-score"
            type="number"
            step="0.1"
            min="0"
            max="10"
            value={passingScore}
            onChange={(e) => {
              setPassingScore(e.target.value);
              if (validationErrors.passingScore) {
                setValidationErrors((prev) => ({ ...prev, passingScore: "" }));
              }
            }}
            placeholder="e.g. 6.0"
            disabled={isSubmitting}
            className={validationErrors.passingScore ? "border-destructive" : ""}
          />
          {validationErrors.passingScore ? (
            <p className="text-[11px] text-destructive">{validationErrors.passingScore}</p>
          ) : (
            <p className="text-[11px] text-muted-foreground">Scale 0.0 - 10.0</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="topic-edit-pass-criteria" className="text-xs font-medium">
            Pass Criteria
          </Label>
          <Input
            id="topic-edit-pass-criteria"
            value={passCriteriaNote}
            onChange={(e) => setPassCriteriaNote(e.target.value)}
            placeholder="e.g. Total topic GPA >= 6/10"
            disabled={isSubmitting}
          />
          <p className="text-[11px] text-muted-foreground">Detailed pass note</p>
        </div>
      </div>

      {/* Row 5: Re-Test Number & Retake Score Cap */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="topic-edit-retake-count" className="text-xs font-medium">
            Re-Test Number
          </Label>
          <Input
            id="topic-edit-retake-count"
            type="number"
            step="1"
            min="0"
            max="10"
            value={maxRetakeCount}
            onChange={(e) => {
              setMaxRetakeCount(e.target.value);
              if (validationErrors.maxRetakeCount) {
                setValidationErrors((prev) => ({ ...prev, maxRetakeCount: "" }));
              }
            }}
            placeholder="e.g. 2"
            disabled={isSubmitting}
            className={validationErrors.maxRetakeCount ? "border-destructive" : ""}
          />
          {validationErrors.maxRetakeCount ? (
            <p className="text-[11px] text-destructive">{validationErrors.maxRetakeCount}</p>
          ) : (
            <p className="text-[11px] text-muted-foreground">Max retakes (Integer 0 - 10)</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="topic-edit-retake-cap" className="text-xs font-medium">
            Retake Score Cap
          </Label>
          <Input
            id="topic-edit-retake-cap"
            type="number"
            step="0.1"
            min="0"
            max="10"
            value={retakeScoreCap}
            onChange={(e) => {
              setRetakeScoreCap(e.target.value);
              if (validationErrors.retakeScoreCap) {
                setValidationErrors((prev) => ({ ...prev, retakeScoreCap: "" }));
              }
            }}
            placeholder="e.g. 7.0"
            disabled={isSubmitting}
            className={validationErrors.retakeScoreCap ? "border-destructive" : ""}
          />
          {validationErrors.retakeScoreCap ? (
            <p className="text-[11px] text-destructive">{validationErrors.retakeScoreCap}</p>
          ) : (
            <p className="text-[11px] text-muted-foreground">Max score capped on retake (0 - 10)</p>
          )}
        </div>
      </div>

      {/* Footer Action Buttons */}
      <div className="flex items-center justify-end gap-2 pt-3 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {cancelLabel}
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || isErrorTg}
          className="gap-1.5"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitLabel}</span>
        </Button>
      </div>
    </form>
  );
}
