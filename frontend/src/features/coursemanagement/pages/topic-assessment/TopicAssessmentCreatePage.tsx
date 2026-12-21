import { useState, useMemo, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Loader2, ClipboardCheck, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicApi } from "../../api/topic.api";
import { topicAssessmentApi } from "../../api/topic-assessment.api";
import type { TopicAssessmentRequestDTO, AssessmentTypeOption } from "../../types/topic-assessment.types";
import type { TopicSummaryDTO } from "../../types/topic.types";

export function TopicAssessmentCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedTopicId = searchParams.get("topicId");

  const [topicId, setTopicId] = useState<string>(preselectedTopicId || "");
  const [assessmentTypeId, setAssessmentTypeId] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("1");
  const [weightPercent, setWeightPercent] = useState<string>("20");
  const [orderNo, setOrderNo] = useState<string>("1");
  const [note, setNote] = useState<string>("");
  const [isActive, setIsActive] = useState<boolean>(true);

  // Helper to sanitize numbers and strip leading zeros ("05" -> "5", "050" -> "50")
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

    if (/^0[0-9]/.test(sanitized)) {
      sanitized = sanitized.replace(/^0+/, "");
      if (sanitized === "") sanitized = "0";
    }

    if (allowDecimal && sanitized.startsWith(".")) {
      sanitized = "0" + sanitized;
    }

    return sanitized;
  };

  // Fetch topics
  const { data: topicsData } = useQuery({
    queryKey: ["topics-for-assessment-create"],
    queryFn: () => topicApi.getPage({ page: 0, size: 100 }),
  });
  const topics: TopicSummaryDTO[] = topicsData?.content || [];

  // Fetch existing assessments for selected topic to compute remaining weight
  const { data: existingAssessments = [] } = useQuery({
    queryKey: ["topic-assessments-by-topic", topicId],
    queryFn: () => topicAssessmentApi.getByTopicId(topicId),
    enabled: !!topicId,
  });

  const currentOtherTotal = useMemo(() => {
    return existingAssessments.reduce(
      (sum, a) => sum + (Number(a.weightPercent) || 0),
      0,
    );
  }, [existingAssessments]);

  const maxAllowedWeight = useMemo(() => {
    return Math.max(0, +(100 - currentOtherTotal).toFixed(2));
  }, [currentOtherTotal]);

  const parsedWeight = parseFloat(weightPercent) || 0;
  const resultingTotal = +(currentOtherTotal + parsedWeight).toFixed(2);

  const weightValidation = useMemo(() => {
    if (!topicId) {
      return { isValid: false, error: null, message: null };
    }
    if (weightPercent.trim() === "") {
      return {
        isValid: false,
        error: null,
        message: maxAllowedWeight > 0
          ? `Remaining weight available: ${maxAllowedWeight}%`
          : `Topic already has ${currentOtherTotal}% total weight. Maximum allowed is 0%.`,
      };
    }
    if (parsedWeight <= 0) {
      return {
        isValid: false,
        error: "Weight percent (%) must be greater than 0.",
      };
    }
    if (parsedWeight > 100) {
      return {
        isValid: false,
        error: `Weight percent cannot exceed 100% (Entered: ${parsedWeight}%).`,
      };
    }
    if (resultingTotal > 100) {
      const excess = +(resultingTotal - 100).toFixed(2);
      return {
        isValid: false,
        error: `Total assessment weight will exceed 100% by ${excess}% (Current: ${currentOtherTotal}%, Adding: ${parsedWeight}% → Result: ${resultingTotal}%). Max allowed is ${maxAllowedWeight}%.`,
      };
    }
    return {
      isValid: true,
      error: null,
      message: resultingTotal === 100
        ? "Total weight will equal 100% (Ready to activate)."
        : `Resulting total weight: ${resultingTotal}% (${+(100 - resultingTotal).toFixed(2)}% remaining).`,
    };
  }, [topicId, weightPercent, parsedWeight, resultingTotal, currentOtherTotal, maxAllowedWeight]);

  // Fetch assessment types
  const { data: assessmentTypes = [] } = useQuery<AssessmentTypeOption[]>({
    queryKey: ["assessment-types-options"],
    queryFn: topicAssessmentApi.getAssessmentTypes,
  });

  const createMutation = useMutation({
    mutationFn: (payload: TopicAssessmentRequestDTO) =>
      topicAssessmentApi.createAssessment(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["topic-assessments"] });
      toast.success("Topic Assessment created successfully.");
      navigate("/topic-assessments");
    },
    onError: (err: any) => {
      const msg = extractApiErrorMessage(err, "Failed to create topic assessment.");
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!topicId) {
      toast.error("Please select a topic.");
      return;
    }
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
      toast.error("Order number must be at least 1.");
      return;
    }

    const payload: TopicAssessmentRequestDTO = {
      topicId: Number(topicId),
      assessmentTypeId: Number(assessmentTypeId),
      quantity: qNum,
      weightPercent: parsedWeight,
      orderNo: oNum,
      note: note.trim() || undefined,
      isActive,
    };

    createMutation.mutate(payload);
  };

  return (
    <MainLayout pathName={{ "topic-assessments": "Topic Assessments", create: "Create" }}>
      <div className="max-w-2xl mx-auto w-full pb-8">
        <form onSubmit={handleSubmit}>
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-primary" />
                Create Topic Assessment
              </CardTitle>
              <CardDescription>
                Configure an assessment component for a course topic curriculum (Assessment Scheme).
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 pt-5">
              <div className="space-y-1.5">
                <Label htmlFor="topicSelect" className="font-medium text-sm">
                  Course Topic <span className="text-destructive">*</span>
                </Label>
                <Select
                  key={topicId ? `create-topic-${topicId}` : "create-topic-empty"}
                  value={topicId}
                  onValueChange={setTopicId}
                >
                  <SelectTrigger id="topicSelect" className="w-full h-9">
                    <SelectValue placeholder="Select Course Topic" />
                  </SelectTrigger>
                  <SelectContent>
                    {topics.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.code} - {t.name} ({t.version || "1.0"})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="typeSelect" className="font-medium text-sm">
                  Assessment Type <span className="text-destructive">*</span>
                </Label>
                <Select
                  key={assessmentTypeId ? `create-type-${assessmentTypeId}` : "create-type-empty"}
                  value={assessmentTypeId}
                  onValueChange={setAssessmentTypeId}
                >
                  <SelectTrigger id="typeSelect" className="w-full h-9">
                    <SelectValue placeholder="Select Assessment Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {assessmentTypes.map((type) => (
                      <SelectItem key={type.id} value={String(type.id)}>
                        {type.name} ({type.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="quantity" className="font-medium text-sm">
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
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="weightPercent" className="font-medium text-sm">
                      Weight Percent (%) <span className="text-destructive">*</span>
                    </Label>
                    {topicId && (
                      <span className="text-xs text-muted-foreground">
                        Max: <span className="font-semibold text-foreground">{maxAllowedWeight}%</span>
                      </span>
                    )}
                  </div>
                  <Input
                    id="weightPercent"
                    type="text"
                    inputMode="decimal"
                    placeholder={maxAllowedWeight > 0 ? `Max ${maxAllowedWeight}` : "e.g. 25"}
                    value={weightPercent}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setWeightPercent(sanitizeNumber(e.target.value, true))}
                    className={`font-medium transition-colors ${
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

              {/* Inline feedback for weight */}
              {weightValidation.error ? (
                <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 p-2.5 rounded-lg leading-relaxed">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-destructive" />
                  <span>{weightValidation.error}</span>
                </div>
              ) : weightValidation.message ? (
                <div
                  className={`flex items-start gap-1.5 text-xs leading-tight px-1 ${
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

              <div className="space-y-1.5">
                <Label htmlFor="orderNo" className="font-medium text-sm">
                  Display Order No <span className="text-destructive">*</span>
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
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="note" className="font-medium text-sm">
                  Note
                </Label>
                <Textarea
                  id="note"
                  rows={3}
                  placeholder="e.g. Mark 3 Assignment 80%..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="resize-none text-sm"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Switch
                  id="isActive"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                />
                <Label htmlFor="isActive" className="text-sm font-medium cursor-pointer">
                  Active
                </Label>
              </div>
            </CardContent>

            <CardFooter className="flex justify-end gap-3 border-t bg-muted/5 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/topic-assessments")}
                disabled={createMutation.isPending}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary text-primary-foreground gap-2 font-medium"
                disabled={createMutation.isPending || !weightValidation.isValid || !topicId || !assessmentTypeId}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Assessment
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </MainLayout>
  );
}
