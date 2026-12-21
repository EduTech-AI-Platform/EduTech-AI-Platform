import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { AssessmentCourseTopicFields } from "@/features/testmanagement/components/AssessmentCourseTopicFields";
import type { AssessmentCourseTopicSelection } from "@/features/testmanagement/types/course_topic";
import { assessmentCategoryApi } from "@/features/testmanagement/api/assessment_category.api";
import { AssessmentStatusBadge } from "@/features/testmanagement/components/AssessmentStatusBadge";
import { NumericInput } from "@/features/testmanagement/components/NumericInput";
import { AssessmentBankAvailability, AssessmentBankScoringDetails, AssessmentBankScoringFields, AssessmentBankWeightField, AssessmentScoringNotice } from "@/features/testmanagement/components/AssessmentBankScoringFields";
import { validateBankScoring } from "@/features/testmanagement/utils/assessment-scoring.utils";
import type { AssessmentBankScoring, AssessmentContentType, AssessmentUpdateRequest, QuestionType } from "@/features/testmanagement/types";
import {
  DURATION_RANGE_MESSAGE,
  MAX_ASSESSMENT_DURATION_MINUTES,
  MIN_ASSESSMENT_DURATION_MINUTES,
  getAssessmentErrorMessage,
  getAssessmentTypeLabel,
  isValidDuration,
} from "@/features/testmanagement/utils/assessment.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

type FormBank = AssessmentBankScoring & { bankId: string; bankName: string; questionCount: number; easyCount: number; mediumCount: number; hardCount: number };
type AssessmentForm = {
  courseLink: AssessmentCourseTopicSelection | null;
  title: string;
  description: string;
  categoryId: string;
  contentTypes: AssessmentContentType[];
  durationMinutes: number;
  questionCount: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  isActive: boolean;
  banks: FormBank[];
};

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const contentTypeOptions: AssessmentContentType[] = ["QUIZ", "ESSAY", "CODING", "FILE_UPLOAD", "URL"];
const isQuestionBasedType = (type: AssessmentContentType): type is QuestionType =>
  type === "QUIZ" || type === "ESSAY" || type === "CODING";

function NumberField({ id, label, value, onChange, min = 0, max }: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NumericInput id={id} min={min} max={max} step="1" value={value} onValueChange={(next) => onChange(next === "" ? 0 : next)} />
    </div>
  );
}

export default function AssessmentEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<AssessmentForm | null>(null);

  const assessmentQuery = useQuery({
    queryKey: ["assessments", "detail", id],
    queryFn: () => assessmentApi.getById(id as string),
    enabled: Boolean(id),
  });
  const categoriesQuery = useQuery({
    queryKey: ["assessment-categories", "options"],
    queryFn: () => assessmentCategoryApi.getPage({ page: 0, size: 100 }),
  });
  const questionTypes = (form?.contentTypes ?? []).filter(isQuestionBasedType);
  const bankOptionsQuery = useQuery({
    queryKey: ["assessment-banks", "options", questionTypes],
    queryFn: () => assessmentApi.getBankOptions(questionTypes),
    enabled: questionTypes.length > 0,
  });
  const bankIds = (bankOptionsQuery.data ?? []).filter((bank) => bank.status === "PUBLISHED").map((bank) => bank.id);
  const bankStatsQuery = useQuery({
    queryKey: ["assessment-bank-question-stats", bankIds],
    queryFn: () => assessmentApi.getBankQuestionStats(bankIds),
    enabled: questionTypes.length > 0 && bankIds.length > 0,
  });
  const bankStatsById = new Map((bankStatsQuery.data ?? []).map((stats) => [stats.bankId, stats]));

  useEffect(() => {
    const assessment = assessmentQuery.data;
    if (!assessment) return;
    setForm({
      title: assessment.title,
      description: assessment.description ?? "",
      categoryId: assessment.categoryId ?? "",
      courseLink: assessment.topicId != null || assessment.courseAssessmentTypeId != null
        ? { topicId: assessment.topicId ?? null, courseAssessmentTypeId: assessment.courseAssessmentTypeId ?? null } : null,
      contentTypes: assessment.contentTypes?.length
        ? assessment.contentTypes
        : assessment.type === "MIXED" ? [] : [assessment.type as AssessmentContentType],
      durationMinutes: assessment.durationMinutes,
      questionCount: assessment.questionCount ?? 0,
      easyCount: assessment.easyCount ?? 0,
      mediumCount: assessment.mediumCount ?? 0,
      hardCount: assessment.hardCount ?? 0,
      isActive: assessment.isActive,
      banks: assessment.banks.map((bank) => ({
        bankId: bank.bankId,
        bankName: bank.bankName,
        questionCount: bank.questionCount,
        easyCount: bank.easyCount ?? 0,
        mediumCount: bank.mediumCount ?? 0,
        hardCount: bank.hardCount ?? 0,
        easyPoints: bank.easyPoints ?? null,
        mediumPoints: bank.mediumPoints ?? null,
        hardPoints: bank.hardPoints ?? null,
        weightPercent: bank.weightPercent ?? null,
      })),
    });
  }, [assessmentQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (payload: AssessmentUpdateRequest) => assessmentApi.update(id as string, payload),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success(updated.id === id
        ? "Assessment updated."
        : "Created draft version " + updated.versionNumber + ".");
      navigate("/assessments/" + updated.id);
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to update the assessment.")),
  });

  const assessment = assessmentQuery.data;
  const questionBased = questionTypes.length > 0;
  const easyCount = form?.banks.reduce((sum, bank) => sum + bank.easyCount, 0) ?? 0;
  const mediumCount = form?.banks.reduce((sum, bank) => sum + bank.mediumCount, 0) ?? 0;
  const hardCount = form?.banks.reduce((sum, bank) => sum + bank.hardCount, 0) ?? 0;
  const questionCount = easyCount + mediumCount + hardCount;
  const availableBanks = (bankOptionsQuery.data ?? []).filter(
    (bank) => bank.status === "PUBLISHED" && questionTypes.includes(bank.questionType),
  );

  const updateForm = <K extends keyof AssessmentForm>(key: K, value: AssessmentForm[K]) => {
    setForm((current) => current ? { ...current, [key]: value } : current);
  };

  const updateContentTypes = (type: AssessmentContentType) => {
    setForm((current) => current ? {
      ...current,
      contentTypes: current.contentTypes.includes(type)
        ? current.contentTypes.filter((selected) => selected !== type)
        : [...current.contentTypes, type],
      banks: [],
    } : current);
  };

  const updateBank = (index: number, changes: Partial<FormBank>) => {
    setForm((current) => current ? {
      ...current,
      banks: current.banks.map((bank, bankIndex) => {
        if (bankIndex !== index) return bank;
        const updated = { ...bank, ...changes };
        return { ...updated, questionCount: updated.easyCount + updated.mediumCount + updated.hardCount };
      }),
    } : current);
  };

  const addBank = () => {
    if (!form) return;
    const nextBank = availableBanks.find((bank) => !form.banks.some((selected) => selected.bankId === bank.id));
    const stats = nextBank ? bankStatsById.get(nextBank.id) : undefined;
    if (!nextBank || !stats) return;
    const defaults = {
      easyCount: stats.availableEasyCount > 0 ? 1 : 0,
      mediumCount: stats.availableEasyCount === 0 && stats.availableMediumCount > 0 ? 1 : 0,
      hardCount: stats.availableEasyCount === 0 && stats.availableMediumCount === 0 && stats.availableHardCount > 0 ? 1 : 0,
    };
    updateForm("banks", [...form.banks, { bankId: nextBank.id, bankName: nextBank.name, ...defaults,
      weightPercent: form.banks.length === 0 ? 100 : 0,
      questionCount: defaults.easyCount + defaults.mediumCount + defaults.hardCount }]);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !assessment || !id) return;
    if (form.courseLink && (!form.courseLink.topicId || !form.courseLink.courseAssessmentTypeId)) {
      toast.error("Choose a Course topic and its assessment type, or turn off the Course link.");
      return;
    }
    if (!form.title.trim() || !form.categoryId) {
      toast.error("Enter a title and category.");
      return;
    }
    if (!isValidDuration(form.durationMinutes)) {
      toast.error(DURATION_RANGE_MESSAGE);
      return;
    }
    if (form.contentTypes.length === 0) {
      toast.error("Select at least one assessment content type.");
      return;
    }
    if (questionBased) {
      const scoringError = validateBankScoring(form.banks);
      if (scoringError) {
        toast.error(scoringError);
        return;
      }
      if (bankOptionsQuery.isLoading || bankOptionsQuery.isError || bankStatsQuery.isLoading || bankStatsQuery.isError) {
        toast.error("Unable to load matching question banks. Retry before saving.");
        return;
      }
      if (questionCount > 100) {
        toast.error("An assessment can have at most 100 questions.");
        return;
      }
      const bankTotal = form.banks.reduce((sum, bank) => sum + bank.easyCount + bank.mediumCount + bank.hardCount, 0);
      const uniqueBankIds = new Set(form.banks.map((bank) => bank.bankId));
      if (questionCount < 1) {
        toast.error("Choose between 1 and 100 questions across the selected banks.");
        return;
      }
      if (!form.banks.length || form.banks.some((bank) => !bank.bankId || bank.questionCount < 1
        || bank.questionCount !== bank.easyCount + bank.mediumCount + bank.hardCount)
        || uniqueBankIds.size !== form.banks.length || bankTotal !== questionCount) {
        toast.error("Set at least one question in each selected bank and match its difficulty total.");
        return;
      }
      if (form.banks.some((bank) => !availableBanks.some((option) => option.id === bank.bankId))) {
        toast.error("Select only active question banks that match the selected question types.");
        return;
      }
      if (form.banks.some((bank) => {
        const stats = bankStatsById.get(bank.bankId);
        return !stats || bank.easyCount > stats.availableEasyCount
          || bank.mediumCount > stats.availableMediumCount || bank.hardCount > stats.availableHardCount;
      })) {
        toast.error("A selected bank does not have enough active questions for its configured difficulty counts.");
        return;
      }
    }

    updateMutation.mutate({
      topicId: form.courseLink?.topicId ?? null,
      courseAssessmentTypeId: form.courseLink?.courseAssessmentTypeId ?? null,
      title: form.title.trim(),
      description: form.description.trim(),
      categoryId: form.categoryId,
      type: form.contentTypes.length === 1 ? form.contentTypes[0] : "MIXED",
      contentTypes: form.contentTypes,
      durationMinutes: form.durationMinutes,
      questionCount: questionBased ? questionCount : null,
      easyCount: questionBased ? easyCount : null,
      mediumCount: questionBased ? mediumCount : null,
      hardCount: questionBased ? hardCount : null,
      isActive: form.isActive,
      banks: questionBased
        ? form.banks.map(({ bankId, questionCount, easyCount, mediumCount, hardCount, easyPoints, mediumPoints, hardPoints, weightPercent }) => ({
          bankId, questionCount, easyCount, mediumCount, hardCount,
          easyPoints: easyPoints ?? null, mediumPoints: mediumPoints ?? null,
          hardPoints: hardPoints ?? null, weightPercent: weightPercent ?? null,
        }))
        : [],
    });
  };

  return (
    <MainLayout pathName={{ assessments: "Assessments", edit: "Edit" }}>
      <div className="w-full space-y-5 pb-6">


        {!id ? (
          <Card><CardContent className="p-6 text-sm text-destructive">Assessment ID is missing.</CardContent></Card>
        ) : assessmentQuery.isError ? (
          <Card><CardContent className="p-6 text-sm text-destructive">
            {getAssessmentErrorMessage(assessmentQuery.error, "Unable to load the assessment.")}
          </CardContent></Card>
        ) : assessmentQuery.isLoading || !form ? (
          <Card><CardContent className="p-6 text-sm text-muted-foreground">Loading assessment...</CardContent></Card>
        ) : assessment?.status === "ARCHIVED" ? (
          <Card><CardContent className="p-6 text-sm text-muted-foreground">Archived versions cannot be edited.</CardContent></Card>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle>Edit assessment</CardTitle>
                  {assessment && <AssessmentStatusBadge status={assessment.status} />}
                </div>
                <CardDescription>
                  {assessment?.status === "PUBLISHED" || assessment?.status === "CLOSED"
                    ? "Saving changes will create a new DRAFT version with its own ID; the published version will remain unchanged."
                    : "Edit the configuration of the current draft."}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5 sm:grid-cols-2">
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="assessment-title">Title</Label>
                  <Input id="assessment-title" value={form.title} onChange={(event) => updateForm("title", event.target.value)} maxLength={100} required />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="assessment-description">Description</Label>
                  <Textarea id="assessment-description" value={form.description} onChange={(event) => updateForm("description", event.target.value)} maxLength={1000} rows={3} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="assessment-category">Category</Label>
                  <select id="assessment-category" value={form.categoryId} onChange={(event) => updateForm("categoryId", event.target.value)} className={selectClassName} required>
                    {!categoriesQuery.data?.content.some((category) => String(category.id) === form.categoryId) && (
                      <option value={form.categoryId}>{assessment?.categoryName || form.categoryId}</option>
                    )}
                    {categoriesQuery.data?.content.filter((category) => category.id != null).map((category) => (
                      <option key={String(category.id)} value={String(category.id)}>{category.name || category.code || category.id}</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <fieldset className="grid gap-2 sm:col-span-2">
                    <legend className="text-sm font-medium">Assessment content types</legend>
                    <p className="text-xs text-muted-foreground">Choose one or more types. Question banks apply to Quiz, Essay, and Coding sections.</p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {contentTypeOptions.map((type) => (
                        <label key={type} className="flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-sm">
                          <input
                            type="checkbox"
                            checked={form.contentTypes.includes(type)}
                            disabled={form.contentTypes.length === 1 && form.contentTypes[0] === type}
                            onChange={() => updateContentTypes(type)}
                            className="h-4 w-4 accent-primary"
                          />
                          <span>{getAssessmentTypeLabel(type)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
                <AssessmentCourseTopicFields idPrefix="edit-assessment-course" value={form.courseLink}
                  onChange={value => updateForm("courseLink", value)} />
                <NumberField id="assessment-duration" label="Duration (minutes)" value={form.durationMinutes} min={MIN_ASSESSMENT_DURATION_MINUTES} max={MAX_ASSESSMENT_DURATION_MINUTES} onChange={(value) => updateForm("durationMinutes", value)} />
                <div className="flex items-center gap-3 sm:col-span-2">
                  <Switch id="assessment-active" checked={form.isActive} onCheckedChange={(value) => updateForm("isActive", value)} />
                  <Label htmlFor="assessment-active">Active</Label>
                </div>
              </CardContent>
            </Card>

            {questionBased && (
              <Card className="w-full gap-3 py-4">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-4">
                  <CardTitle>Question configuration</CardTitle>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addBank}
                    className="border-blue-800 bg-blue-800 font-semibold text-white hover:bg-blue-900 hover:text-white dark:border-blue-800 dark:bg-blue-800 dark:text-white dark:hover:bg-blue-900"
                    disabled={bankStatsQuery.isLoading || bankStatsQuery.isError
                      || !availableBanks.some((option) => bankStatsById.has(option.id) && !form.banks.some((bank) => bank.bankId === option.id))}
                  >
                    <Plus className="h-4 w-4" /> Add bank
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3 px-4">
                  <AssessmentScoringNotice banks={form.banks} />
                  <div className="space-y-3">
                    {form.banks.map((bank, index) => {
                      const stats = bankStatsById.get(bank.bankId);
                      return <div key={index} className="w-full min-w-0 space-y-3 rounded-xl border border-foreground/20 bg-card p-4 shadow-md">
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                          <div className="grid min-w-0 flex-1 gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Label htmlFor={"assessment-bank-" + index}>Question bank</Label>
                              <AssessmentBankAvailability bank={bank} stats={stats} />
                            </div>
                            {availableBanks.length ? (
                              <select
                                id={"assessment-bank-" + index}
                                value={bank.bankId}
                                onChange={(event) => {
                                  const option = availableBanks.find((item) => item.id === event.target.value);
                                  if (!option) return;
                                  const nextStats = bankStatsById.get(option.id);
                                  const defaults = {
                                    easyCount: nextStats?.availableEasyCount ? 1 : 0,
                                    mediumCount: !nextStats?.availableEasyCount && nextStats?.availableMediumCount ? 1 : 0,
                                    hardCount: !nextStats?.availableEasyCount && !nextStats?.availableMediumCount && nextStats?.availableHardCount ? 1 : 0,
                                  };
                                  updateBank(index, { bankId: event.target.value, bankName: option.name, ...defaults,
                                    easyPoints: null, mediumPoints: null, hardPoints: null });
                                }}
                                className={`${selectClassName} h-11 bg-background font-semibold text-blue-800 dark:text-blue-200`}
                              >
                                {!bank.bankId && <option value="">Select a question bank</option>}
                                {bank.bankId && !availableBanks.some((option) => option.id === bank.bankId) && (
                                  <option value={bank.bankId}>{bank.bankName || bank.bankId}</option>
                                )}
                                {availableBanks.map((option) => <option key={option.id} value={option.id}>{option.name} · {getAssessmentTypeLabel(option.questionType)}</option>)}
                              </select>
                            ) : <Input id={"assessment-bank-" + index} value={bank.bankName || "Loading question bank name..."} readOnly />}
                          </div>
                          <div className="col-start-1 row-start-2 w-40 sm:col-start-auto sm:row-start-auto sm:w-auto">
                            <AssessmentBankWeightField id={`assessment-bank-${index}`} bank={bank} onChange={(changes) => updateBank(index, changes)} />
                          </div>
                          <div className="col-start-2 row-start-1 flex gap-2 sm:col-start-auto sm:row-start-auto">
                            <AssessmentBankScoringDetails bank={bank} stats={stats} />
                            <Button type="button" variant="outline" size="icon" className="h-11 w-11 text-destructive hover:bg-destructive/10 hover:text-destructive" title="Remove bank" aria-label="Remove bank" onClick={() => updateForm("banks", form.banks.filter((_, bankIndex) => bankIndex !== index))}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                        <AssessmentBankScoringFields id={`assessment-bank-${index}`} bank={bank} stats={stats} onChange={(changes) => updateBank(index, changes)} />
                      </div>;
                    })}
                    {bankStatsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading question availability...</p>}
                    {bankStatsQuery.isError && <div className="flex items-center gap-2 text-sm text-destructive">Unable to load question availability.<Button type="button" variant="outline" size="sm" onClick={() => bankStatsQuery.refetch()}>Retry</Button></div>}
                    {bankOptionsQuery.isError && (
                      <div className="flex items-center gap-2 text-sm text-destructive">
                        Unable to load question banks.
                        <Button type="button" variant="outline" size="sm" onClick={() => bankOptionsQuery.refetch()}>
                          Retry
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="sticky bottom-0 z-20 -mx-6 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-6 py-3 shadow-[0_-8px_18px_-16px_rgba(0,0,0,0.8)] backdrop-blur">
              <Button type="button" variant="outline" onClick={() => navigate(id ? "/assessments/" + id : "/assessments")}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <div className="flex gap-3">
                <Button type="submit" disabled={updateMutation.isPending}>
                  <Save className="h-4 w-4" /> {updateMutation.isPending ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
