import { assessmentApi, type QuestionBankOption } from "@/features/testmanagement/api/assessment.api";
import { AssessmentCourseTopicFields } from "@/features/testmanagement/components/AssessmentCourseTopicFields";
import type { AssessmentCourseTopicSelection } from "@/features/testmanagement/types/course_topic";
import { assessmentCategoryApi } from "@/features/testmanagement/api/assessment_category.api";
import { useAssessmentDepartments } from "../../hooks/useAssessmentDepartments";
import { NumericInput } from "@/features/testmanagement/components/NumericInput";
import { AssessmentBankAvailability, AssessmentBankScoringDetails, AssessmentBankScoringFields, AssessmentBankWeightField, AssessmentScoringNotice } from "@/features/testmanagement/components/AssessmentBankScoringFields";
import { validateBankScoring } from "@/features/testmanagement/utils/assessment-scoring.utils";
import { AssessmentQuestionPicker } from "@/features/testmanagement/components/AssessmentQuestionPicker";
import type { AssessmentBankQuestionStats, AssessmentBankScoring, AssessmentContentType, AssessmentCreateRequest, AssessmentDTO, QuestionType } from "@/features/testmanagement/types";
import { AssessmentPolicyPanel } from "@/features/testmanagement/components/AssessmentPolicyPanel";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/shared/components/ui/tabs";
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronsUpDown, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { usePolicyUnsavedChanges } from "@/features/testmanagement/hooks/usePolicyUnsavedChanges";

type SelectedBank = AssessmentBankScoring & { bankId: string; bankName: string; questionCount: number; easyCount: number; mediumCount: number; hardCount: number };
type AvailabilityWarningDialog = {
  payload: AssessmentCreateRequest;
  checked: boolean;
  warnings: string[];
};
type NewAssessmentForm = {
  courseLink: AssessmentCourseTopicSelection | null;
  departmentId: string;
  title: string;
  description: string;
  categoryId: string;
  contentTypes: AssessmentContentType[];
  durationMinutes: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  isActive: boolean;
  banks: SelectedBank[];
};

const defaultBankDifficultyCounts = (stats?: AssessmentBankQuestionStats) => ({
  easyCount: stats?.availableEasyCount ? 1 : 0,
  mediumCount: !stats?.availableEasyCount && stats?.availableMediumCount ? 1 : 0,
  hardCount: !stats?.availableEasyCount && !stats?.availableMediumCount && stats?.availableHardCount ? 1 : 0,
});

const initialForm: NewAssessmentForm = {
  courseLink: null,
  departmentId: "",
  title: "",
  description: "",
  categoryId: "",
  contentTypes: ["QUIZ"],
  durationMinutes: 30,
  easyCount: 0,
  mediumCount: 0,
  hardCount: 0,
  isActive: true,
  banks: [],
};

function assessmentFormSnapshot(value: NewAssessmentForm | AssessmentCreateRequest): string {
  const courseLink = "courseLink" in value ? value.courseLink
    : value.topicId != null || value.courseAssessmentTypeId != null
      ? { topicId: value.topicId ?? null, courseAssessmentTypeId: value.courseAssessmentTypeId ?? null } : null;
  return JSON.stringify([
    courseLink !== null, courseLink?.topicId ?? null, courseLink?.courseAssessmentTypeId ?? null,
    String(value.departmentId), value.title.trim(), value.description.trim(), value.categoryId,
    value.contentTypes, value.durationMinutes, value.isActive,
    (value.banks ?? []).map((bank) => [bank.bankId, bank.easyCount, bank.mediumCount, bank.hardCount,
      bank.easyPoints ?? null, bank.mediumPoints ?? null, bank.hardPoints ?? null, bank.weightPercent ?? null]),
  ]);
}

const selectClassName = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const contentTypeOptions: AssessmentContentType[] = ["QUIZ", "ESSAY", "CODING", "FILE_UPLOAD", "URL"];
const questionBankTypes: QuestionType[] = ["QUIZ", "ESSAY", "CODING"];
const bankOptionsQueryKey = ["assessment-banks", "options", "assessment-create"] as const;
const bankStatsQueryKey = ["assessment-bank-question-stats", "assessment-create"] as const;
const isQuestionBasedType = (type: AssessmentContentType): type is QuestionType =>
  type === "QUIZ" || type === "ESSAY" || type === "CODING";

function NumberField({ id, label, labelClassName, value, onChange, min = 0, max }: {
  id: string;
  label: string;
  labelClassName?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className={labelClassName}>{label}</Label>
      <NumericInput id={id} min={min} max={max} step="1" value={value} onValueChange={(next) => onChange(next === "" ? 0 : next)} />
    </div>
  );
}

type SearchableOption = { value: string; label: string };

function SearchableSingleSelect({
  id,
  value,
  options,
  onValueChange,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  loading = false,
  selectedLabelFallback,
  searchValue,
  onSearchValueChange,
  className,
}: {
  id: string;
  value: string;
  options: SearchableOption[];
  onValueChange: (value: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyMessage: string;
  loading?: boolean;
  selectedLabelFallback?: string;
  searchValue?: string;
  onSearchValueChange?: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [lastSelected, setLastSelected] = useState<SearchableOption | null>(null);
  const search = searchValue ?? localSearch;
  const selectedOption = options.find((option) => option.value === value);
  const displayLabel = selectedOption?.label
    ?? (lastSelected?.value === value ? lastSelected.label : undefined)
    ?? selectedLabelFallback;
  const filteredOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  const updateSearch = (next: string) => {
    if (onSearchValueChange) onSearchValueChange(next);
    else setLocalSearch(next);
  };

  const choose = (option: SearchableOption) => {
    setLastSelected(option);
    onValueChange(option.value);
    setOpen(false);
    updateSearch("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={className ?? "h-9 w-full justify-between font-normal"}
        >
          <span className="truncate text-left">{displayLabel || placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="p-2" style={{ width: "var(--radix-popover-trigger-width)" }}>
        <Input
          autoFocus
          value={search}
          onChange={(event) => updateSearch(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
        <div role="listbox" aria-label={placeholder} className="mt-2 max-h-60 space-y-1 overflow-y-auto">
          {loading ? <p className="px-2 py-3 text-sm text-muted-foreground">Searching...</p>
            : filteredOptions.length ? filteredOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                onClick={() => choose(option)}
              >
                <Check className={`h-4 w-4 shrink-0 ${option.value === value ? "opacity-100" : "opacity-0"}`} />
                <span className="truncate">{option.label}</span>
              </button>
            )) : <p className="px-2 py-3 text-sm text-muted-foreground">{emptyMessage}</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function AssessmentCreatePage() {
  const [createdAssessment, setCreatedAssessment] = useState<AssessmentDTO | null>(null);
  const [questionPhaseComplete, setQuestionPhaseComplete] = useState(false);
  const [tab, setTab] = useState("information");
  const [questionStage, setQuestionStage] = useState<"configuration" | "selection">("configuration");
  const [informationReady, setInformationReady] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const draftId = searchParams.get("draftId");
  const queryClient = useQueryClient();
  const departmentPermission = createdAssessment ? "ASSESSMENT_UPDATE" : "ASSESSMENT_CREATE";
  const { tenantOptions, departmentsQuery, canSaveInformation, isAccessLoading, isAccessError, refetchAccess }
    = useAssessmentDepartments(departmentPermission);
  const [form, setForm] = useState<NewAssessmentForm>(initialForm);
  const [savedFormSnapshot, setSavedFormSnapshot] = useState(() => assessmentFormSnapshot(initialForm));
  const [infoDirty, setInfoDirty] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  const [availabilityWarning, setAvailabilityWarning] = useState<AvailabilityWarningDialog | null>(null);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [isReloadingBanks, setIsReloadingBanks] = useState(false);
  const [reloadWarningOpen, setReloadWarningOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [debouncedCategorySearch, setDebouncedCategorySearch] = useState("");
  const [categorySelectedLabel, setCategorySelectedLabel] = useState("");
  const questionTypes = form.contentTypes.filter(isQuestionBasedType);
  const questionBased = questionTypes.length > 0;
  const easyCount = form.banks.reduce((sum, bank) => sum + bank.easyCount, 0);
  const mediumCount = form.banks.reduce((sum, bank) => sum + bank.mediumCount, 0);
  const hardCount = form.banks.reduce((sum, bank) => sum + bank.hardCount, 0);
  const questionTotal = easyCount + mediumCount + hardCount;
  const allocatedTotal = form.banks.reduce((sum, bank) => sum + bank.questionCount, 0);
  const hasUnsavedChanges = assessmentFormSnapshot(form) !== savedFormSnapshot;
  usePolicyUnsavedChanges(hasUnsavedChanges);

  const resumeQuery = useQuery({
    queryKey: ["assessment", "draft-setup", draftId],
    queryFn: () => assessmentApi.getById(draftId as string),
    enabled: !!draftId,
  });
  useEffect(() => {
    if (!resumeQuery.data || createdAssessment || resumeQuery.data.status !== "DRAFT") return;
    const draft = resumeQuery.data;
    setCategorySelectedLabel(draft.categoryName ?? "");
    const contentTypes = draft.contentTypes?.length
      ? draft.contentTypes
      : draft.type === "MIXED" ? [] : [draft.type as AssessmentContentType];
    const restoredForm: NewAssessmentForm = {
      ...initialForm,
      departmentId: draft.departmentId == null ? "" : String(draft.departmentId),
      title: draft.title,
      description: draft.description ?? "",
      categoryId: draft.categoryId ?? "",
      courseLink: draft.topicId != null || draft.courseAssessmentTypeId != null
        ? { topicId: draft.topicId ?? null, courseAssessmentTypeId: draft.courseAssessmentTypeId ?? null } : null,
      contentTypes,
      durationMinutes: draft.durationMinutes,
      easyCount: draft.easyCount ?? 0,
      mediumCount: draft.mediumCount ?? 0,
      hardCount: draft.hardCount ?? 0,
      isActive: draft.isActive,
      banks: (draft.banks ?? []).map(({ bankId, bankName, questionCount, easyCount, mediumCount, hardCount, easyPoints, mediumPoints, hardPoints, weightPercent }) => ({
        bankId, bankName, questionCount,
        easyCount: easyCount ?? 0,
        mediumCount: mediumCount ?? 0,
        hardCount: hardCount ?? 0,
        easyPoints: easyPoints ?? null,
        mediumPoints: mediumPoints ?? null,
        hardPoints: hardPoints ?? null,
        weightPercent: weightPercent ?? null,
      })),
    };
    setForm(restoredForm);
    setSavedFormSnapshot(assessmentFormSnapshot(restoredForm));
    setCreatedAssessment(draft);
    const hasBankQuestions = contentTypes.some(isQuestionBasedType);
    setQuestionPhaseComplete(!hasBankQuestions);
    setQuestionStage(hasBankQuestions ? "selection" : "configuration");
    setInformationReady(true);
    setTab(hasBankQuestions ? "questions" : "policy");
  }, [createdAssessment, resumeQuery.data]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedCategorySearch(categorySearch.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [categorySearch]);
  const categoriesQuery = useQuery({
    queryKey: ["assessment-categories", "options", debouncedCategorySearch],
    queryFn: () => assessmentCategoryApi.getPage(
      { page: 0, size: 100 },
      debouncedCategorySearch || undefined,
    ),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const categoryOptions = useMemo(() => (categoriesQuery.data?.content ?? [])
    .filter((category) => category.id != null)
    .map((category) => ({
      value: String(category.id),
      label: category.name || category.code || String(category.id),
    })), [categoriesQuery.data?.content]);
  const bankOptionsQuery = useQuery({
    queryKey: bankOptionsQueryKey,
    queryFn: () => assessmentApi.getBankOptions(questionBankTypes),
    enabled: questionBased,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const bankStatsQuery = useQuery({
    queryKey: bankStatsQueryKey,
    queryFn: () => {
      const loadedBanks = queryClient.getQueryData<QuestionBankOption[]>(bankOptionsQueryKey) ?? [];
      const bankIds = loadedBanks.filter((bank) => bank.status === "PUBLISHED").map((bank) => bank.id);
      return bankIds.length ? assessmentApi.getBankQuestionStats(bankIds) : Promise.resolve([]);
    },
    enabled: questionBased && bankOptionsQuery.data !== undefined,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const bankStatsById = useMemo(() => new Map((bankStatsQuery.data ?? []).map((item) => [item.bankId, item])), [bankStatsQuery.data]);
  const availableBanks = useMemo(
    () => (bankOptionsQuery.data ?? []).filter((bank) => bank.status === "PUBLISHED" && questionTypes.includes(bank.questionType)),
    [bankOptionsQuery.data, questionTypes],
  );

  const reloadBankData = async () => {
    setIsReloadingBanks(true);
    try {
      const bankResult = await bankOptionsQuery.refetch();
      if (bankResult.isSuccess) await bankStatsQuery.refetch();
    } finally {
      setIsReloadingBanks(false);
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: AssessmentCreateRequest) => assessmentApi.create(payload),
    onSuccess: async (created, payload) => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment draft created.");
      setCreatedAssessment(created);
      setSavedFormSnapshot(assessmentFormSnapshot(payload));
      setInfoDirty(false);
      setInformationReady(true);
      setSearchParams({ draftId: created.id }, { replace: true });
      setQuestionPhaseComplete(!questionBased);
      setQuestionStage("selection");
      setTab(questionBased ? "questions" : "policy");
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to create the assessment.")),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: AssessmentCreateRequest) => assessmentApi.update(createdAssessment!.id, payload),
    onSuccess: async (updated, payload) => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.removeQueries({ queryKey: ["assessment", updated.id, "selected-questions"] });
      setCreatedAssessment(updated);
      setSavedFormSnapshot(assessmentFormSnapshot(payload));
      setInfoDirty(false);
      setEditingInfo(false);
      setInformationReady(true);
      setQuestionPhaseComplete(!questionBased);
      setQuestionStage("selection");
      setTab(questionBased ? "questions" : "policy");
      toast.success("Draft information saved.");
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to update the draft.")),
  });

  const saveDraft = (payload: AssessmentCreateRequest) => {
    if (createdAssessment) updateMutation.mutate(payload);
    else createMutation.mutate(payload);
  };

  const updateForm = <K extends keyof NewAssessmentForm>(key: K, value: NewAssessmentForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setInformationReady(false);
    if (createdAssessment) {
      setInfoDirty(true);
      setQuestionPhaseComplete(false);
    }
  };

  const updateQuestionForm = <K extends keyof NewAssessmentForm>(key: K, value: NewAssessmentForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (createdAssessment) {
      setInfoDirty(true);
      setQuestionPhaseComplete(false);
    }
  };

  const updateContentTypes = (type: AssessmentContentType) => {
    setForm((current) => {
      const contentTypes = current.contentTypes.includes(type)
        ? current.contentTypes.filter((selected) => selected !== type)
        : [...current.contentTypes, type];
      if (contentTypes.length === 0) return current;
      return { ...current, contentTypes, banks: [] };
    });
    setInformationReady(false);
    setQuestionStage("configuration");
    if (createdAssessment) {
      setInfoDirty(true);
      setQuestionPhaseComplete(false);
    }
  };

  const updateBank = (index: number, changes: Partial<SelectedBank>) => {
    setForm((current) => ({
      ...current,
      banks: current.banks.map((bank, bankIndex) => {
        if (bankIndex !== index) return bank;
        const updated = { ...bank, ...changes };
        return { ...updated, questionCount: updated.easyCount + updated.mediumCount + updated.hardCount };
      }),
    }));
    if (createdAssessment) {
      setInfoDirty(true);
      setQuestionPhaseComplete(false);
    }
  };

  const addBank = () => {
    const next = availableBanks.find((bank) => !form.banks.some((selected) => selected.bankId === bank.id));
    if (!next || !bankStatsById.has(next.id)) return;
    const defaults = defaultBankDifficultyCounts(bankStatsById.get(next.id));
    updateQuestionForm("banks", [...form.banks, {
      bankId: next.id,
      bankName: next.name,
      ...defaults,
      weightPercent: form.banks.length === 0 ? 100 : 0,
      questionCount: defaults.easyCount + defaults.mediumCount + defaults.hardCount,
    }]);
  };

  const openBankCreator = (type: QuestionType) => {
    const path = type === "CODING"
      ? "/coding-problems/banks/create"
      : `/question-banks?create=1&questionType=${type}`;
    window.open(path, "_blank", "noopener,noreferrer");
  };

  const validateInformation = (): boolean => {
    if (form.courseLink && (!form.courseLink.topicId || !form.courseLink.courseAssessmentTypeId)) {
      toast.error("Choose a Course topic and its assessment type, or turn off the Course link.");
      return false;
    }
    if (!isAccessLoading && !isAccessError && !canSaveInformation) {
      toast.error(`Missing permission: ${departmentPermission}`);
      return false;
    }
    const departmentId = form.departmentId.trim();
    if (isAccessLoading || departmentsQuery.isLoading) {
      toast.error("Wait for the available departments to load.");
      return false;
    }
    if (departmentsQuery.isError || isAccessError) {
      toast.error("Unable to load departments. Retry before saving.");
      return false;
    }
    if (!/^-?\d+$/.test(departmentId) || !Number.isSafeInteger(Number(departmentId))
      || !tenantOptions.some((department) => department.id === Number(departmentId))) {
      toast.error("Select a department permitted for this operation.");
      return false;
    }
    if (!form.title.trim() || !form.categoryId) {
      toast.error("Enter a title and category.");
      return false;
    }
    if (!isValidDuration(form.durationMinutes)) {
      toast.error(DURATION_RANGE_MESSAGE);
      return false;
    }
    if (form.contentTypes.length === 0) {
      toast.error("Select at least one assessment content type.");
      return false;
    }
    return true;
  };

  const buildPayload = (): AssessmentCreateRequest => ({
    topicId: form.courseLink?.topicId ?? null,
    courseAssessmentTypeId: form.courseLink?.courseAssessmentTypeId ?? null,
    departmentId: Number(form.departmentId),
    title: form.title.trim(),
    description: form.description.trim(),
    categoryId: form.categoryId,
    type: form.contentTypes.length === 1 ? form.contentTypes[0] : "MIXED",
    contentTypes: form.contentTypes,
    durationMinutes: form.durationMinutes,
    questionCount: questionBased ? questionTotal : null,
    easyCount: questionBased ? easyCount : null,
    mediumCount: questionBased ? mediumCount : null,
    hardCount: questionBased ? hardCount : null,
    isActive: form.isActive,
    banks: questionBased ? form.banks.map(({ bankId, questionCount, easyCount, mediumCount, hardCount, easyPoints, mediumPoints, hardPoints, weightPercent }) => ({
      bankId, questionCount, easyCount, mediumCount, hardCount,
      easyPoints: easyPoints ?? null, mediumPoints: mediumPoints ?? null,
      hardPoints: hardPoints ?? null, weightPercent: weightPercent ?? null,
    })) : [],
  });

  const handleInformationSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateInformation()) return;
    setInformationReady(true);
    if (questionBased) {
      setQuestionStage("configuration");
      setTab("questions");
      return;
    }
    saveDraft(buildPayload());
  };

  const handleConfigurationSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateInformation()) {
      setInformationReady(false);
      setTab("information");
      return;
    }
    if (bankOptionsQuery.isLoading || bankOptionsQuery.isError || bankStatsQuery.isLoading || bankStatsQuery.isError) {
      toast.error("Unable to load question bank availability. Retry before saving.");
      return;
    }
    const scoringError = validateBankScoring(form.banks);
    if (scoringError) {
      toast.error(scoringError);
      return;
    }
    if (questionTotal < 1 || questionTotal > 100) {
      toast.error("Choose between 1 and 100 questions across the selected banks.");
      return;
    }
    const uniqueBankIds = new Set(form.banks.map((bank) => bank.bankId));
    if (!form.banks.length || form.banks.some((bank) => !bank.bankId || bank.questionCount < 1
      || bank.questionCount !== bank.easyCount + bank.mediumCount + bank.hardCount)
      || uniqueBankIds.size !== form.banks.length || allocatedTotal !== questionTotal) {
      toast.error("Set at least one question in each selected bank and make its total match the difficulty counts.");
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

    if (createdAssessment && !infoDirty) {
      setQuestionStage("selection");
      return;
    }

    setInformationReady(true);
    const payload = buildPayload();

    setIsCheckingAvailability(true);
    try {
      const availability = await assessmentApi.checkAvailability({
        contentTypes: form.contentTypes,
        questionCount: questionTotal,
        easyCount,
        mediumCount,
        hardCount,
        banks: form.banks.map(({ bankId, questionCount, easyCount, mediumCount, hardCount }) => ({
          bankId, questionCount, easyCount, mediumCount, hardCount,
        })),
      });
      if (!availability.available) {
        setAvailabilityWarning({
          payload,
          checked: true,
          warnings: availability.warnings,
        });
        return;
      }
    } catch {
      setAvailabilityWarning({
        payload,
        checked: false,
        warnings: ["Unable to check the question count now. The draft can be saved and will be checked again on publication."],
      });
      return;
    } finally {
      setIsCheckingAvailability(false);
    }

    saveDraft(payload);
  };

  if (draftId && !createdAssessment) {
    const loadingDraft = resumeQuery.isLoading || resumeQuery.data?.status === "DRAFT";
    return (
      <MainLayout pathName={{ assessments: "Assessments", create: "Continue draft" }}>
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>{loadingDraft ? "Loading draft..." : "Unable to continue this draft"}</CardTitle>
            <CardDescription>
              {loadingDraft ? "Reading the saved assessment and question configuration."
                : resumeQuery.isError ? getAssessmentErrorMessage(resumeQuery.error, "The assessment could not be loaded.")
                  : "Only draft assessments can continue through these steps."}
            </CardDescription>
          </CardHeader>
          {!loadingDraft && <CardContent className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/assessments")}>Back</Button>
            <Button onClick={() => resumeQuery.refetch()}>Retry</Button>
          </CardContent>}
        </Card>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ assessments: "Assessments", create: "Create" }}>
      <div className="flex min-h-full w-full flex-col">
        <Tabs value={tab} onValueChange={(nextTab) => {
          if (nextTab === "questions" && infoDirty) setQuestionStage("configuration");
          setTab(nextTab);
        }} className="flex-1">
          <TabsList aria-label="Create assessment">
            <TabsTrigger value="information">1. Assessment information</TabsTrigger>
            {questionBased && <TabsTrigger value="questions" disabled={!informationReady}>2. Questions</TabsTrigger>}
            <TabsTrigger value="policy" disabled={!createdAssessment || infoDirty || !questionPhaseComplete}>{questionBased ? "3" : "2"}. Policy</TabsTrigger>
          </TabsList>
          <TabsContent value="information" className="flex flex-col gap-5 pt-3">
          {createdAssessment && !editingInfo ? <Card><CardHeader><CardTitle>Created {createdAssessment.title}</CardTitle><CardDescription>The draft has been saved. Continue selecting questions or edit its details.</CardDescription></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-3"><Button variant="outline" onClick={() => navigate("/assessments")}><ArrowLeft className="h-4 w-4" /> Back</Button><div className="flex gap-3"><Button onClick={() => setTab(questionBased ? "questions" : "policy")}>Continue to {questionBased ? "questions" : "policy"}</Button><Button variant="outline" onClick={() => setEditingInfo(true)}>Edit information</Button></div></CardContent></Card> : <form onSubmit={handleInformationSubmit} className="flex flex-1 flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Create assessment</CardTitle>
              <CardDescription>{questionBased ? "Continue to configure questions, then save the assessment as a draft." : "New assessments are saved as drafts. Review the details page before publishing."}</CardDescription>
            </CardHeader>
            <CardContent className="grid items-start gap-5 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="new-assessment-tenant">Department</Label>
                <select id="new-assessment-tenant" value={form.departmentId} onChange={(event) => updateForm("departmentId", event.target.value)} className={selectClassName} disabled={isAccessLoading || isAccessError || !canSaveInformation || departmentsQuery.isLoading || departmentsQuery.isError} required>
                  <option value="">Select a department</option>
                  {tenantOptions.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                </select>
                {(isAccessLoading || (canSaveInformation && departmentsQuery.isLoading)) && <p className="text-xs text-muted-foreground">Loading departments...</p>}
                {(departmentsQuery.isError || isAccessError) && <div className="flex items-center gap-2 text-xs text-destructive">Unable to load departments.<Button type="button" variant="outline" size="sm" onClick={() => { if (isAccessError) void refetchAccess(); else void departmentsQuery.refetch(); }}>Retry</Button></div>}
                {canSaveInformation && !isAccessLoading && !isAccessError && departmentsQuery.isSuccess && tenantOptions.length === 0 && <p className="text-xs text-destructive">No active department is available for {departmentPermission}.</p>}
                {!isAccessLoading && !isAccessError && !canSaveInformation && <p className="text-xs text-destructive">Missing permission: {departmentPermission}</p>}
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="new-assessment-title">Title</Label>
                <Input id="new-assessment-title" value={form.title} onChange={(event) => updateForm("title", event.target.value)} maxLength={100} required />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="new-assessment-description">Description</Label>
                <Textarea id="new-assessment-description" value={form.description} onChange={(event) => updateForm("description", event.target.value)} maxLength={1000} rows={3} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-assessment-category">Category</Label>
                <div className="flex gap-2">
                  <SearchableSingleSelect
                    id="new-assessment-category"
                    value={form.categoryId}
                    options={categoryOptions}
                    onValueChange={(value) => {
                      setCategorySelectedLabel(categoryOptions.find((option) => option.value === value)?.label ?? "");
                      updateForm("categoryId", value);
                    }}
                    placeholder="Select a category"
                    searchPlaceholder="Search categories..."
                    emptyMessage="No categories found."
                    loading={categoriesQuery.isFetching}
                    selectedLabelFallback={categorySelectedLabel || createdAssessment?.categoryName || undefined}
                    searchValue={categorySearch}
                    onSearchValueChange={setCategorySearch}
                    className="h-9 min-w-0 flex-1 justify-between font-normal"
                  />
                  <Button type="button" size="icon" variant="outline" title="Create category" aria-label="Create category" onClick={() => window.open("/assessment-categories/create", "_blank", "noopener,noreferrer")}>
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="icon" variant="outline" title="Reload categories" aria-label="Reload categories" disabled={categoriesQuery.isFetching} onClick={() => { void categoriesQuery.refetch(); }}>
                    <RefreshCw className={`h-4 w-4 ${categoriesQuery.isFetching ? "animate-spin" : ""}`} />
                  </Button>
                </div>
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
              <AssessmentCourseTopicFields idPrefix="new-assessment-course" value={form.courseLink}
                onChange={value => updateForm("courseLink", value)} />
              <NumberField id="new-assessment-duration" label="Duration (minutes)" value={form.durationMinutes} min={MIN_ASSESSMENT_DURATION_MINUTES} max={MAX_ASSESSMENT_DURATION_MINUTES} onChange={(value) => updateForm("durationMinutes", value)} />
              <div className="flex items-center gap-3 sm:col-span-2">
                <Switch id="new-assessment-active" checked={form.isActive} onCheckedChange={(value) => updateForm("isActive", value)} />
                <Label htmlFor="new-assessment-active">Active</Label>
              </div>
            </CardContent>
          </Card>

          <div className="sticky bottom-0 z-20 mt-auto flex flex-wrap items-center justify-between gap-3 py-3">
            <Button type="button" variant="outline" onClick={() => navigate("/assessments")}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <div className="flex gap-3">
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending || isCheckingAvailability}>
                {questionBased ? "Next: Questions" : createMutation.isPending || updateMutation.isPending ? "Saving..." : "Next: Policy"}
              </Button>
            </div>
          </div>
        </form>}
          </TabsContent>
          {questionBased && (
            <TabsContent value="questions" className="flex flex-col gap-5 pt-3">
              {questionStage === "configuration" ? (
                <form onSubmit={handleConfigurationSubmit} className="flex flex-1 flex-col gap-5">
                  <Card className="w-full gap-3 py-4">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 px-4">
                      <CardTitle>Select question banks</CardTitle>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="ghost" size="sm"
                          disabled={isReloadingBanks || bankOptionsQuery.isFetching || bankStatsQuery.isFetching}
                          onClick={() => {
                            if (hasUnsavedChanges) setReloadWarningOpen(true);
                            else void reloadBankData();
                          }}>
                          <RefreshCw className={`h-4 w-4 ${isReloadingBanks || bankOptionsQuery.isFetching || bankStatsQuery.isFetching ? "animate-spin" : ""}`} />
                          Reload banks
                        </Button>
                        {questionTypes.map((type) => (
                          <Button key={type} type="button" variant="outline" size="sm" onClick={() => openBankCreator(type)}>
                            <Plus className="h-4 w-4" /> Create {getAssessmentTypeLabel(type)} bank
                          </Button>
                        ))}
                        <Button type="button" variant="outline" size="sm" onClick={addBank}
                          className="border-blue-800 bg-blue-800 font-semibold text-white hover:bg-blue-900 hover:text-white dark:border-blue-800 dark:bg-blue-800 dark:text-white dark:hover:bg-blue-900"
                          disabled={bankStatsQuery.isLoading || bankStatsQuery.isError
                            || !availableBanks.some((option) => bankStatsById.has(option.id) && !form.banks.some((bank) => bank.bankId === option.id))}>
                          <Plus className="h-4 w-4" /> Add bank
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="px-4">
                      <div className="space-y-3">
                        <AssessmentScoringNotice banks={form.banks} />
                        {form.banks.map((bank, index) => (
                          <div key={index} className="w-full min-w-0 space-y-3 rounded-xl border border-foreground/20 bg-card p-4 shadow-md">
                            {(() => {
                              const stats = bankStatsById.get(bank.bankId);
                              return <>
                                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                                  <div className="grid min-w-0 flex-1 gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Label htmlFor={"new-assessment-bank-" + index}>Question bank</Label>
                                      <AssessmentBankAvailability bank={bank} stats={stats} />
                                    </div>
                                    <SearchableSingleSelect
                                      id={"new-assessment-bank-" + index}
                                      className="h-11 w-full justify-between bg-background font-semibold text-blue-800 hover:bg-blue-100/50 dark:text-blue-200"
                                      value={bank.bankId}
                                      options={availableBanks.map((option) => ({
                                        value: option.id,
                                        label: `${option.name} · ${getAssessmentTypeLabel(option.questionType)}`,
                                      }))}
                                      onValueChange={(value) => {
                                        const selected = availableBanks.find((item) => item.id === value);
                                        if (!selected) return;
                                        const nextStats = bankStatsById.get(selected.id);
                                        const defaults = defaultBankDifficultyCounts(nextStats);
                                        updateBank(index, {
                                          bankId: selected.id,
                                          bankName: selected.name,
                                          ...defaults,
                                          easyPoints: null, mediumPoints: null, hardPoints: null,
                                        });
                                      }}
                                      placeholder="Select a question bank"
                                      searchPlaceholder="Search question banks..."
                                      emptyMessage="No matching question banks."
                                      selectedLabelFallback={bank.bankName}
                                    />
                                  </div>
                                  <div className="col-start-1 row-start-2 w-40 sm:col-start-auto sm:row-start-auto sm:w-auto">
                                    <AssessmentBankWeightField id={`new-assessment-bank-${index}`} bank={bank} onChange={(changes) => updateBank(index, changes)} />
                                  </div>
                                  <div className="col-start-2 row-start-1 flex gap-2 sm:col-start-auto sm:row-start-auto">
                                    <AssessmentBankScoringDetails bank={bank} stats={stats} />
                                    <Button type="button" variant="outline" size="icon" className="h-11 w-11 text-destructive hover:bg-destructive/10 hover:text-destructive" title="Remove bank" aria-label="Remove bank" onClick={() => updateQuestionForm("banks", form.banks.filter((_, bankIndex) => bankIndex !== index))}>
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </div>
                                </div>
                                <AssessmentBankScoringFields id={`new-assessment-bank-${index}`} bank={bank} stats={stats} onChange={(changes) => updateBank(index, changes)} />
                              </>;
                            })()}
                          </div>
                        ))}
                        {bankOptionsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading question banks...</p>}
                        {bankOptionsQuery.isError && (
                          <div className="flex items-center gap-2 text-sm text-destructive">
                            Unable to load question banks.
                            <Button type="button" variant="outline" size="sm" onClick={() => bankOptionsQuery.refetch()}>Retry</Button>
                          </div>
                        )}
                        {bankStatsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading question availability...</p>}
                        {bankStatsQuery.isError && <div className="flex items-center gap-2 text-sm text-destructive">Unable to load question availability.<Button type="button" variant="outline" size="sm" onClick={() => bankStatsQuery.refetch()}>Retry</Button></div>}
                      </div>
                    </CardContent>
                  </Card>
                  {createdAssessment && <p className="text-sm text-muted-foreground">Changing this configuration may require you to adjust questions already selected in the draft.</p>}
                  <div className="sticky bottom-0 z-20 mt-auto flex flex-wrap items-center justify-between gap-3 py-3">
                    <Button type="button" variant="outline" onClick={() => setTab("information")}>Back</Button>
                    <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending || isCheckingAvailability}>
                      <Save className="h-4 w-4" />
                      {isCheckingAvailability ? "Checking question availability..." : createMutation.isPending || updateMutation.isPending
                        ? "Saving..." : createdAssessment && !infoDirty ? "Continue to question selection" : "Save draft and choose questions"}
                    </Button>
                  </div>
                </form>
              ) : createdAssessment ? (
                <AssessmentQuestionPicker
                  key={createdAssessment.id}
                  assessment={createdAssessment}
                  onBack={() => {
                    queryClient.removeQueries({ queryKey: ["assessment", createdAssessment.id, "selected-questions"] });
                    setQuestionStage("configuration");
                  }}
                  onNext={() => { setQuestionPhaseComplete(true); setTab("policy"); }}
                  onSelectionChanged={() => setQuestionPhaseComplete(false)}
                />
              ) : <p className="text-sm text-muted-foreground">Configure question counts and banks before choosing questions.</p>}
            </TabsContent>
          )}
          <TabsContent value="policy" className="space-y-5 pt-3">
            {createdAssessment ? <><AssessmentPolicyPanel key={createdAssessment.id} assessment={createdAssessment} /><div className="flex justify-end"><Button onClick={() => navigate(`/assessments/${createdAssessment.id}?tab=policy`)}>Finish and view assessment</Button></div></>
              : <Card><CardHeader><CardTitle>Assessment policy</CardTitle><CardDescription>Save the draft in the information tab before selecting a policy. A policy is optional.</CardDescription></CardHeader><CardContent><Button variant="outline" onClick={() => setTab("information")}>Enter assessment information</Button></CardContent></Card>}
          </TabsContent>
        </Tabs>
      </div>
      <Dialog open={reloadWarningOpen} onOpenChange={setReloadWarningOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reload banks?</DialogTitle>
            <DialogDescription>You have unsaved changes. Updated bank data may affect available questions and default points.</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Your entered counts, custom points and weights will be kept.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReloadWarningOpen(false)}>Cancel</Button>
            <Button type="button" onClick={() => {
              setReloadWarningOpen(false);
              void reloadBankData();
            }}>Reload banks</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={availabilityWarning !== null}
        onOpenChange={(open) => { if (!open && !createMutation.isPending && !updateMutation.isPending) setAvailabilityWarning(null); }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {availabilityWarning?.checked ? "Question configuration warning" : "Question availability could not be checked"}
            </DialogTitle>
            <DialogDescription>
              {availabilityWarning?.checked
                ? "The selected banks cannot satisfy the requested difficulty distribution."
                : "The availability check failed. You may still save this as a draft; publishing will validate it again."}
            </DialogDescription>
          </DialogHeader>
          {availabilityWarning?.warnings.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900 dark:text-amber-100">
              {availabilityWarning.warnings.map((warning, index) => (
                <li key={warning + index}>{warning}</li>
              ))}
            </ul>
          ) : null}
          <p className="text-xs text-muted-foreground">
            You can return to edit the question counts or continue saving the draft.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAvailabilityWarning(null)} disabled={createMutation.isPending || updateMutation.isPending}>
              Back
            </Button>
            <Button
              type="button"
              disabled={createMutation.isPending || updateMutation.isPending || availabilityWarning === null}
              onClick={() => {
                if (!availabilityWarning) return;
                const { payload } = availabilityWarning;
                setAvailabilityWarning(null);
                saveDraft(payload);
              }}
            >
              {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save draft anyway"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
