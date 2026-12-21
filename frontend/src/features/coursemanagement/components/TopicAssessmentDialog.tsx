import { useState, useEffect, useMemo, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { toast } from "sonner";
import { topicAssessmentApi } from "../api/topic-assessment.api";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import type {
  TopicAssessmentDTO,
  TopicAssessmentRequestDTO,
  AssessmentTypeOption,
} from "../types/topic-assessment.types";
import { AlertTriangle, CheckCircle, Info, Loader2, Plus, Save } from "lucide-react";

interface TopicAssessmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicId: number;
  initialData?: TopicAssessmentDTO | null;
  existingAssessments?: TopicAssessmentDTO[];
  onSuccess: () => void;
}

export function TopicAssessmentDialog({
  open,
  onOpenChange,
  topicId,
  initialData,
  existingAssessments = [],
  onSuccess,
}: TopicAssessmentDialogProps) {
  const isEdit = !!initialData?.id;

  const normalizedInitialTypeId = useMemo(() => {
    if (!initialData) return "";
    const raw =
      initialData.assessmentTypeId ??
      (initialData as any).assessment_type_id ??
      (initialData as any).assessmentType?.id;
    return raw !== undefined && raw !== null ? String(raw) : "";
  }, [initialData]);

  const [assessmentTypeId, setAssessmentTypeId] = useState<string>(normalizedInitialTypeId);
  const [quantity, setQuantity] = useState<string>("1");
  const [weightPercent, setWeightPercent] = useState<string>("");
  const [orderNo, setOrderNo] = useState<string>("1");
  const [note, setNote] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper to sanitize numbers, prevent unwanted leading zeros ("05" -> "5", "050" -> "50")
  const sanitizeNumber = (raw: string, allowDecimal = false): string => {
    if (raw === "") return "";
    let sanitized = allowDecimal
      ? raw.replace(/[^0-9.]/g, "")
      : raw.replace(/[^0-9]/g, "");

    if (allowDecimal) {
      const parts = sanitized.split(".");
      if (parts.length > 2) {
        sanitized = parts[0] + "." + parts.slice(1).join("");
      }
    }

    // Strip leading zeros like "05" -> "5", "050" -> "50", but allow "0" or "0."
    if (/^0[0-9]/.test(sanitized)) {
      sanitized = sanitized.replace(/^0+/, "");
      if (sanitized === "") sanitized = "0";
    }

    if (allowDecimal && sanitized.startsWith(".")) {
      sanitized = "0" + sanitized;
    }

    return sanitized;
  };

  const { data: assessmentTypes = [] } = useQuery<AssessmentTypeOption[]>({
    queryKey: ["assessment-types-options"],
    queryFn: topicAssessmentApi.getAssessmentTypes,
    enabled: open,
  });

  const assessmentTypeOptions = useMemo(() => {
    const list = Array.isArray(assessmentTypes) ? [...assessmentTypes] : [];
    const currentId = assessmentTypeId || normalizedInitialTypeId;
    if (currentId && !list.some((type) => String(type.id) === String(currentId))) {
      list.unshift({
        id: Number(currentId),
        code: initialData?.assessmentTypeCode || "TYPE",
        name: initialData?.assessmentTypeName || `Assessment Type #${currentId}`,
      });
    }
    return list;
  }, [assessmentTypes, assessmentTypeId, normalizedInitialTypeId, initialData]);

  // Calculate total weight of OTHER assessments for this topic
  const currentOtherTotal = useMemo(() => {
    return existingAssessments
      .filter((a) => !isEdit || String(a.id) !== String(initialData?.id))
      .reduce((sum, a) => sum + (Number(a.weightPercent) || 0), 0);
  }, [existingAssessments, isEdit, initialData?.id]);

  const maxAllowedWeight = useMemo(() => {
    return Math.max(0, +(100 - currentOtherTotal).toFixed(2));
  }, [currentOtherTotal]);

  const parsedWeight = parseFloat(weightPercent) || 0;
  const resultingTotal = +(currentOtherTotal + parsedWeight).toFixed(2);

  // Real-time weight validation
  const weightValidation = useMemo(() => {
    if (weightPercent.trim() === "") {
      return {
        isValid: false,
        error: null,
        message: maxAllowedWeight > 0
          ? `Remaining weight available: ${maxAllowedWeight}%`
          : `Topic already has ${currentOtherTotal}% total weight. Maximum allowed is 0%.`,
        isOver100: maxAllowedWeight <= 0,
      };
    }

    if (parsedWeight <= 0) {
      return {
        isValid: false,
        error: "Weighted number (%) must be greater than 0.",
        isOver100: false,
      };
    }

    if (parsedWeight > 100) {
      return {
        isValid: false,
        error: `Weighted number cannot exceed 100% (Entered: ${parsedWeight}%).`,
        isOver100: true,
      };
    }

    if (resultingTotal > 100) {
      const excess = +(resultingTotal - 100).toFixed(2);
      return {
        isValid: false,
        error: `Total assessment weight will exceed 100% by ${excess}% (Current: ${currentOtherTotal}%, Adding: ${parsedWeight}% → Result: ${resultingTotal}%). Max allowed is ${maxAllowedWeight}%.`,
        isOver100: true,
      };
    }

    return {
      isValid: true,
      error: null,
      message: resultingTotal === 100
        ? "Total weight will equal 100% (Ready to activate)."
        : `Resulting total weight: ${resultingTotal}% (${+(100 - resultingTotal).toFixed(2)}% remaining).`,
      isOver100: false,
    };
  }, [weightPercent, parsedWeight, resultingTotal, currentOtherTotal, maxAllowedWeight]);

  useEffect(() => {
    if (open) {
      if (initialData) {
        setAssessmentTypeId(normalizedInitialTypeId);
        setQuantity(String(initialData.quantity ?? 1));
        setWeightPercent(
          initialData.weightPercent !== undefined && initialData.weightPercent !== null
            ? String(initialData.weightPercent)
            : "",
        );
        setOrderNo(String(initialData.orderNo ?? 1));
        setNote(initialData.note ?? "");
      } else {
        setAssessmentTypeId(assessmentTypes[0]?.id ? String(assessmentTypes[0].id) : "");
        setQuantity("1");
        const nextOrder = (existingAssessments?.length ?? 0) + 1;
        setOrderNo(String(nextOrder));
        // Prefill with remaining weight if available, else empty
        const remaining = Math.max(0, +(100 - currentOtherTotal).toFixed(2));
        setWeightPercent(remaining > 0 ? String(remaining) : "");
        setNote("");
      }
    }
  }, [initialData, open, normalizedInitialTypeId, existingAssessments, currentOtherTotal, assessmentTypes]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!assessmentTypeId) {
      toast.error("Please select an assessment type.");
      return;
    }
    const qNum = parseInt(quantity, 10);
    if (isNaN(qNum) || qNum < 1) {
      toast.error("Quantity must be at least 1.");
      return;
    }
    if (!weightValidation.isValid) {
      toast.error(weightValidation.error || "Please enter a valid weight percentage.");
      return;
    }
    const oNum = parseInt(orderNo, 10);
    if (isNaN(oNum) || oNum < 1) {
      toast.error("Display order number must be at least 1.");
      return;
    }

    const payload: TopicAssessmentRequestDTO = {
      topicId,
      assessmentTypeId: Number(assessmentTypeId),
      quantity: qNum,
      weightPercent: parsedWeight,
      orderNo: oNum,
      note: note.trim() || undefined,
      isActive: true,
    };

    try {
      setIsSubmitting(true);
      if (isEdit && initialData?.id) {
        await topicAssessmentApi.updateAssessment(initialData.id, payload);
        toast.success("Assessment scheme item updated successfully.");
      } else {
        await topicAssessmentApi.createAssessment(payload);
        toast.success("Assessment scheme item added successfully.");
      }
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      const msg = extractApiErrorMessage(
        err,
        "Failed to save assessment scheme item. Please try again.",
      );
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-6 rounded-2xl shadow-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              {isEdit ? <Save className="h-5 w-5 text-primary" /> : <Plus className="h-5 w-5 text-primary" />}
              {isEdit ? "Edit Assessment Scheme Item" : "Add Assessment Scheme Item"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure assessment component type, quantity, weight percentage, and notes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-1">
            {/* Assessment Type */}
            <div className="space-y-1.5">
              <Label htmlFor="assessmentType" className="text-xs font-semibold">
                Assessment Type <span className="text-destructive">*</span>
              </Label>
              <Select
                key={assessmentTypeId ? `dialog-type-${assessmentTypeId}` : "dialog-type-empty"}
                value={assessmentTypeId}
                onValueChange={setAssessmentTypeId}
              >
                <SelectTrigger id="assessmentType" className="w-full h-9">
                  <SelectValue placeholder="Select Assessment Type" />
                </SelectTrigger>
                <SelectContent>
                  {assessmentTypeOptions.map((type) => (
                    <SelectItem key={type.id} value={String(type.id)}>
                      {type.name} ({type.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Quantity and Weight */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="quantity" className="text-xs font-semibold">
                  Quantity <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="quantity"
                  type="text"
                  inputMode="numeric"
                  placeholder="1"
                  value={quantity}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setQuantity(sanitizeNumber(e.target.value, false))}
                  onBlur={() => {
                    if (quantity === "" || quantity === "0") setQuantity("1");
                  }}
                  className="h-9"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="weightPercent" className="text-xs font-semibold">
                    Weighted Number (%) <span className="text-destructive">*</span>
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    Max: <span className="font-semibold text-foreground">{maxAllowedWeight}%</span>
                  </span>
                </div>
                <Input
                  id="weightPercent"
                  type="text"
                  inputMode="decimal"
                  placeholder={maxAllowedWeight > 0 ? `Max ${maxAllowedWeight}` : "0"}
                  value={weightPercent}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setWeightPercent(sanitizeNumber(e.target.value, true))}
                  className={`h-9 font-medium transition-colors ${
                    weightValidation.error
                      ? "border-destructive focus-visible:ring-destructive bg-destructive/5 text-destructive"
                      : weightValidation.isValid && resultingTotal === 100
                      ? "border-emerald-500 focus-visible:ring-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20"
                      : ""
                  }`}
                  required
                />
              </div>
            </div>

            {/* Real-time Inline Error/Feedback for Weight */}
            {weightValidation.error ? (
              <div className="flex items-start gap-1.5 text-xs text-destructive bg-destructive/10 border border-destructive/20 p-2.5 rounded-lg leading-relaxed">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-destructive" />
                <span>{weightValidation.error}</span>
              </div>
            ) : weightValidation.message ? (
              <div
                className={`flex items-start gap-1.5 text-[11px] leading-tight px-1 ${
                  resultingTotal === 100
                    ? "text-emerald-600 dark:text-emerald-400 font-medium"
                    : "text-muted-foreground"
                }`}
              >
                {resultingTotal === 100 ? (
                  <CheckCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-muted-foreground" />
                )}
                <span>{weightValidation.message}</span>
              </div>
            ) : null}

            {/* Display Order No. */}
            <div className="space-y-1.5">
              <Label htmlFor="orderNo" className="text-xs font-semibold">
                Display Order No. <span className="text-destructive">*</span>
              </Label>
              <Input
                id="orderNo"
                type="text"
                inputMode="numeric"
                placeholder="1"
                value={orderNo}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setOrderNo(sanitizeNumber(e.target.value, false))}
                onBlur={() => {
                  if (orderNo === "" || orderNo === "0") setOrderNo("1");
                }}
                className="h-9"
                required
              />
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <Label htmlFor="note" className="text-xs font-semibold">
                Note
              </Label>
              <Textarea
                id="note"
                rows={3}
                placeholder="e.g. 25% theory (to do in 1h), 75% practice (to do in 3h)..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="text-xs resize-none"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || !weightValidation.isValid || !assessmentTypeId}
              className="bg-primary text-primary-foreground gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : isEdit ? (
                "Save Changes"
              ) : (
                "Add Assessment"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
