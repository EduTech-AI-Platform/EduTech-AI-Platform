import { appendDraftPageKeys } from "./ai-question-pagination";
import { AiQuestionDialog } from "@/features/testmanagement/components/AiQuestionDialog";
import { hasPendingQuestionMediaUploads } from "@/features/testmanagement/api/questionMedia.api";
import { questionBankApi, questionTagApi, questionTagGroupApi, questionApi } from "@/features/testmanagement/api";
import type { CodingTestCaseDTO, QuestionBankDTO, QuestionBankStatus, QuestionDTO, QuestionOptionDTO, QuestionTagDTO, QuestionTagGroupDTO } from "@/features/testmanagement/types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, ChevronLeft, Download, Eye, FileQuestion, FolderTree, Import, Plus, Pencil, Trash2, Search, X, Code2, LoaderCircle, Check, ArrowDown, ArrowUp, Clock3, Cpu, Layers3, ChevronDown, ChevronUp, LayoutList, List, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/shared/components/ui/card";
import { ListCardHeader } from "@/shared/components/datatable/table/ListCardHeader";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Switch } from "@/shared/components/ui/switch";
import { QuestionContentEditor } from "@/features/testmanagement/components/QuestionContentEditor";
import { QuestionExplanationField } from "@/features/testmanagement/components/QuestionExplanationField";
import { SearchableQuestionBankSelect } from "@/features/testmanagement/components/SearchableQuestionBankSelect";
import { usePermissions } from "@/shared/hooks/usePermissions";

type EditableQuestion = QuestionDTO & { localKey: string };

function questionDraftSignature(question: EditableQuestion): string {
  const ignoredFields = new Set(["localKey", "updatedAt", "expectedUpdatedAt", "revisionNumber", "createdAt", "updatedAt", "createdBy", "updatedBy"]);
  return JSON.stringify(Object.fromEntries(Object.entries(question).filter(([key]) => !ignoredFields.has(key))));
}

function indexQuestionPages(questions: EditableQuestion[], pageSize = 10): Record<number, string[]> {
  const pages: Record<number, string[]> = {};
  questions.forEach((question, index) => {
    const page = Math.floor(index / pageSize);
    pages[page] ??= [];
    pages[page].push(question.localKey);
  });
  return pages;
}

function inferQuizType(question: Pick<QuestionDTO, "quizType" | "options">): QuestionDTO["quizType"] {
  if (question.quizType === "SHORT_ANSWER") return "SHORT_ANSWER";
  const options = (question.options ?? []).filter((option) => option.content?.trim());
  const isTrueFalse = options.length === 2
    && options.some((option) => option.content?.trim().toLowerCase() === "true")
    && options.some((option) => option.content?.trim().toLowerCase() === "false");
  if (isTrueFalse) return "TRUE_FALSE";
  return options.filter((option) => option.isCorrect).length > 1 ? "MULTIPLE_CHOICE" : "SINGLE_CHOICE";
}

function getDifficultyBadgeClass(difficulty?: QuestionDTO["difficulty"]): string {
  if (difficulty === "EASY") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (difficulty === "MEDIUM") return "border-amber-200 bg-amber-50 text-amber-700";
  if (difficulty === "HARD") return "border-rose-200 bg-rose-50 text-rose-700";
  return "";
}

const demoBanks: any[] = [
  { id: "demo-bank-1", name: "FTF_JPE_Quiz_04", description: "Japanese quiz set", questionType: "QUIZ", status: "PUBLISHED", shared: true, tagIds: ["demo-tag-java"], updatedAt: "2026-01-01T00:00:00" },
  { id: "demo-bank-2", name: "FTF_JPE_Theory_01", description: "Japanese theory questions", questionType: "ESSAY", status: "DRAFT", shared: true, tagIds: ["demo-tag-java"], updatedAt: "2026-01-01T00:00:00" },
  { id: "demo-bank-3", name: "FTF_JPE_Quiz_Array_01", description: "Array practice", questionType: "CODING", status: "DRAFT", shared: false, tagIds: ["demo-tag-java", "demo-tag-data"], updatedAt: "2026-01-01T00:00:00" },
  { id: "demo-bank-4", name: "FTF_JPE_Basics_01", description: "Programming basics", questionType: "QUIZ", status: "PUBLISHED", shared: true, tagIds: ["demo-tag-java"], updatedAt: "2026-01-01T00:00:00" },
  { id: "demo-bank-5", name: "FTF_JPE_AdvancedOOP_01", description: "Advanced object oriented programming", questionType: "QUIZ", status: "PUBLISHED", shared: true, tagIds: ["demo-tag-java"], updatedAt: "2026-01-01T00:00:00" },
  { id: "demo-bank-6", name: "SQL.E1.Opt2", description: "SQL fundamentals", questionType: "QUIZ", status: "DRAFT", shared: false, tagIds: ["demo-tag-data", "demo-tag-science", "demo-tag-java"], updatedAt: "2026-01-01T00:00:00" },
];
const demoTags: any[] = [
  { id: "demo-tag-java", name: "Java", groupId: "demo-group-programming", groupName: "Programming", status: "ACTIVE" },
  { id: "demo-tag-data", name: "Data engineer", groupId: "demo-group-data", groupName: "Data", status: "ACTIVE" },
  { id: "demo-tag-science", name: "Data science", groupId: "demo-group-data", groupName: "Data", status: "ACTIVE" },
];
const demoTagGroups: any[] = [
  { id: "demo-group-programming", name: "Programming", status: "ACTIVE" },
  { id: "demo-group-data", name: "Data", status: "ACTIVE" },
];
const demoQuestions: any[] = demoBanks.map((bank, index) => ({ id: `demo-question-${index + 1}`, bankId: bank.id, type: "QUIZ", quizType: "SINGLE_CHOICE", difficulty: "EASY", content: `Sample question ${index + 1}`, points: 1, options: [{ content: "Option A", isCorrect: true }, { content: "Option B", isCorrect: false }], status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" }));

function createPreviewApi(records: any[], entityName: string) {
  return {
    getPage: async ({ page = 0, size = 10 }: { page?: number; size?: number }, search = "", filter?: Record<string, any>) => {
      const matching = records.filter((record) => {
        const isVisibleStatus = entityName !== "Question Bank" || record.status !== "DELETED";
        const matchesSearch = JSON.stringify(record).toLowerCase().includes(search.toLowerCase());
        const matchesQuestionType = (!filter?.questionType || record.questionType === filter.questionType)
          && (!filter?.questionTypes?.length || filter.questionTypes.includes(record.questionType))
          && (!filter?.excludeCoding || record.questionType !== "CODING");
        const matchesTag = !filter?.tagId || record.tagIds?.includes(filter.tagId);
        const matchesBank = !filter?.bankId || record.bankId === filter.bankId;
        return isVisibleStatus && matchesSearch && matchesQuestionType && matchesTag && matchesBank;
      });
      const content = matching.slice(page * size, (page + 1) * size);
      return { content, items: content, page, size, totalElements: matching.length, totalPages: Math.max(1, Math.ceil(matching.length / size)) };
    },
    create: async (data: any) => { const record = { ...data, id: crypto.randomUUID(), status: "ACTIVE", updatedAt: new Date().toISOString().slice(0, -1) }; records.unshift(record); return record; },
    update: async (id: string, data: any) => { const index = records.findIndex((record) => String(record.id) === id); if (index < 0) throw new Error(`${entityName} not found.`); records[index] = { ...records[index], ...data, updatedAt: new Date().toISOString().slice(0, -1) }; return records[index]; },
    delete: async (id: string) => { const index = records.findIndex((record) => String(record.id) === id); if (index >= 0) records.splice(index, 1); },
    createBatch: async (batch: any[]) => { const created = batch.map((data) => ({ ...data, id: crypto.randomUUID(), status: "ACTIVE", updatedAt: new Date().toISOString().slice(0, -1) })); records.push(...created); return created; },
    updateBatch: async (batch: any[]) => batch.map((data) => {
      const index = records.findIndex((record) => String(record.id) === String(data.id));
      if (index < 0) throw new Error(`${entityName} not found.`);
      records[index] = { ...records[index], ...data, updatedAt: new Date().toISOString().slice(0, -1) };
      return records[index];
    }),
  };
}
const previewBankApi = Object.assign(createPreviewApi(demoBanks, "Question Bank"), {
  create: async (data: any) => {
    const record = { ...data, id: crypto.randomUUID(), status: "DRAFT", shared: false, updatedAt: new Date().toISOString().slice(0, -1) };
    demoBanks.unshift(record);
    return record;
  },
  archive: async (id: string, _command: { expectedUpdatedAt?: string }) => {
    const record = demoBanks.find((bank) => String(bank.id) === id);
    if (!record) throw new Error("Question Bank not found.");
    record.status = "ARCHIVED";
    record.updatedAt = new Date().toISOString().slice(0, -1);
    return record;
  },
  restore: async (id: string) => updatePreviewBankStatus(id, "PUBLISHED"),
  delete: async (id: string) => {
    const record = demoBanks.find((bank) => String(bank.id) === id);
    if (!record || record.status !== "ARCHIVED") throw new Error("Only Archived Question Banks can be deleted.");
    record.status = "DELETED";
    record.updatedAt = new Date().toISOString().slice(0, -1);
  },
  publish: async (id: string) => updatePreviewBankStatus(id, "PUBLISHED"),
  moveToDraft: async (id: string) => updatePreviewBankStatus(id, "DRAFT"),
});
function updatePreviewBankStatus(id: string, status: QuestionBankStatus) {
  const record = demoBanks.find((bank) => String(bank.id) === id);
  if (!record) throw new Error("Question Bank not found.");
  record.status = status;
  record.updatedAt = new Date().toISOString().slice(0, -1);
  return Promise.resolve(record);
}
const previewTagApi = createPreviewApi(demoTags, "Tag");
const previewTagGroupApi = createPreviewApi(demoTagGroups, "Tag group");
const previewQuestionApi = Object.assign(createPreviewApi(demoQuestions, "Question"), {
  countByBankIds: async (bankIds: string[]) => Object.fromEntries(
    bankIds.map((bankId) => [bankId, demoQuestions.filter((question) => String(question.bankId) === bankId).length]),
  ),
  archive: async (id: string) => updatePreviewQuestionStatus(id, "ARCHIVED"),
  restore: async (id: string) => updatePreviewQuestionStatus(id, "ACTIVE"),
});

function updatePreviewQuestionStatus(id: string, status: "ACTIVE" | "ARCHIVED") {
  const question = demoQuestions.find((record) => String(record.id) === id);
  if (!question) throw new Error("Question not found.");
  question.status = status;
  question.updatedAt = new Date().toISOString().slice(0, -1);
  return Promise.resolve(question);
}

const blankQuestion = (): EditableQuestion => ({
  localKey: crypto.randomUUID(),
  type: "QUIZ",
  contentFormat: "TEXT",
  quizType: "MULTIPLE_CHOICE",
  difficulty: "EASY",
  content: "",
  points: 1,
  estimatedDurationSeconds: 60,
  options: [
    { content: "", isCorrect: true },
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
  ],
});

function errorMessage(error: any, fallback: string) {
  const responseData = error?.response?.data;
  const fieldErrors = responseData?.errors;
  if (fieldErrors && typeof fieldErrors === "object") {
    const details = Object.entries(fieldErrors)
      .flatMap(([field, messages]) => {
        const values = Array.isArray(messages) ? messages : [messages];
        return values.map((message) => `${field}: ${String(message)}`);
      })
      .join(" ");
    if (details) return details;
  }
  if (responseData?.message && responseData.message !== "Validation failed") return responseData.message;
  if (error instanceof Error && error.message && !error.message.includes("status code")) return error.message;
  return fallback;
}

function validateQuestionDraft(question: EditableQuestion, index: number) {
  const label = `Question ${index + 1}`;
  if (!question.content?.trim()) return `${label}: enter the question statement.`;
  if (question.content.length > 10000) return `${label}: question statement must be at most 10000 characters.`;
  if (question.explanation && question.explanation.length > 10000) return `${label}: explanation must be at most 10000 characters.`;
  if (question.answer && question.answer.length > 2000) return `${label}: answer must be at most 2000 characters.`;
  if (question.points == null || question.points < 0.25 || question.points > 100 || !/^\d+(\.\d{1,2})?$/.test(String(question.points))) return `${label}: points must be between 0.25 and 100 with at most two decimal places.`;
  if (question.estimatedDurationSeconds != null && (question.estimatedDurationSeconds < 10 || question.estimatedDurationSeconds > 7200)) return `${label}: estimated time must be between 10 and 7200 seconds.`;

  if (question.type === "QUIZ") {
    if (!question.quizType) return `${label}: choose a quiz format.`;
    const options = (question.options ?? []).filter((option) => option.content?.trim());
    if (question.quizType === "SHORT_ANSWER") {
      if ((question.options ?? []).some((option) => option.content?.trim())) return `${label}: short-answer questions cannot have options.`;
      if (question.answer && question.answer.length > 2000) return `${label}: answer must be at most 2000 characters.`;
    } else {
      if (options.length < 2 || options.length > 10) return `${label}: add 2 to 10 answer options.`;
      const seenOptions = new Map<string, number>();
      for (const [optionIndex, option] of options.entries()) {
        const normalized = option.content!.trim().replace(/\s+/g, " ").toLowerCase();
        const previousIndex = seenOptions.get(normalized);
        if (previousIndex !== undefined) return `${label}: answer options ${previousIndex + 1} and ${optionIndex + 1} contain the same text.`;
        seenOptions.set(normalized, optionIndex);
      }
      if (options.some((option) => option.content!.length > 2000)) return `${label}: each answer option must be at most 2000 characters.`;
      if ((question.quizType === "SINGLE_CHOICE" || question.quizType === "TRUE_FALSE") && options.filter((option) => option.isCorrect).length > 1) return `${label}: choose at most one correct answer.`;
      if (question.quizType === "TRUE_FALSE" && (options.length !== 2 || seenOptions.size !== 2 || !["true", "false"].every((value) => seenOptions.has(value)))) return `${label}: True/False requires exactly True and False options.`;
      if (question.answer != null) return `${label}: answer is only allowed for short-answer questions.`;
    }
  }

  if (question.type === "ESSAY") {
    const modes = question.essayConfig?.allowedSubmissionModes ?? ["TEXT"];
    if (modes.length === 0) return `${label}: select at least one submission mode.`;
    if (question.minWords != null && question.maxWords != null && question.minWords > question.maxWords) {
      return `${label}: minimum words cannot exceed maximum words.`;
    }
    if (modes.includes("FILE") && !(question.essayConfig?.allowedFileExtensions?.length)) {
      return `${label}: add at least one allowed file extension.`;
    }
  }

  if (question.type === "CODING") {
    const config = question.codingConfig;
    if (!config?.languages.length) return `${label}: select at least one programming language.`;
    if (config.testCases.length > 100) return `${label}: a question can have at most 100 test cases.`;
    if ([config.inputDescription, config.outputDescription, config.constraints].some((value) => value.length > 10000)) return `${label}: coding descriptions and constraints must be at most 10000 characters.`;
    if (config.languages.some((language) => language.starterCode.length > 30000)) return `${label}: starter code must be at most 30000 characters.`;
    if (config.testCases.some((testCase) => testCase.input.length > 50000 || testCase.expectedOutput.length > 50000)) return `${label}: test case input and output must be at most 50000 characters.`;
  }

  return null;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function QuestionBanksPage({ previewMode = false, bankType }: { previewMode?: boolean; bankType?: "ESSAY" }) {
  const { activeRole, hasPermission } = usePermissions();
  const location = useLocation();
  const navigate = useNavigate();
  const { bankId: routeBankId } = useParams();
  const listPath = previewMode ? "/preview/question-banks" : "/question-banks";
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const bankApi = previewMode ? previewBankApi : questionBankApi;
  const tagApi = previewMode ? previewTagApi : questionTagApi;
  const tagGroupApi = previewMode ? previewTagGroupApi : questionTagGroupApi;
  const questionsApi = previewMode ? previewQuestionApi : questionApi;
  const restoredList = (location.state as { restoreQuestionBankList?: { page?: number; search?: string; library?: "MY" | "FA" } } | null)?.restoreQuestionBankList;
  const [search, setSearch] = useState(restoredList?.search ?? "");
  const [page, setPage] = useState(restoredList?.page ?? 0);
  const isTeacher = !previewMode && ["TEACHER", "INSTRUCTOR"].includes(activeRole?.toUpperCase() ?? "");
  const isAdmin = !previewMode && activeRole?.toUpperCase() === "ADMIN";
  const [teacherLibrary, setTeacherLibrary] = useState<"MY" | "FA">(restoredList?.library ?? "MY");
  const libraryScope = isTeacher ? teacherLibrary : isAdmin ? "FA" : undefined;
  const initialQuestionType = bankType ?? (previewMode ? searchParams.get("questionType") : "QUIZ");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<NonNullable<QuestionBankDTO["questionType"]>[]>(
    initialQuestionType && ["QUIZ", "ESSAY", "CODING"].includes(initialQuestionType) ? [initialQuestionType as NonNullable<QuestionBankDTO["questionType"]>] : [],
  );
  const [tagFilter, setTagFilter] = useState("ALL");
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewOnly, setViewOnly] = useState(false);
  const [editingBank, setEditingBank] = useState<QuestionBankDTO | null>(null);
  const [pendingBankEdit, setPendingBankEdit] = useState<QuestionBankDTO | null>(null);
  const [bankForm, setBankForm] = useState<QuestionBankDTO>({ name: "", description: "", questionType: "QUIZ", tagIds: [] });
  const [debouncedBankTitle, setDebouncedBankTitle] = useState("");
  const [questions, setQuestions] = useState<EditableQuestion[]>([blankQuestion()]);
  const [questionPage, setQuestionPage] = useState(0);
  const [questionTotalPages, setQuestionTotalPages] = useState(1);
  const [questionTotalElements, setQuestionTotalElements] = useState(0);
  const [questionPageKeys, setQuestionPageKeys] = useState<Record<number, string[]>>({});
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const questionNumberOffset = editingBank ? questionPage * 10 : 0;
  const [questionViewMode, setQuestionViewMode] = useState<"DETAIL" | "COMPACT">("DETAIL");
  const [expandedQuestionKeys, setExpandedQuestionKeys] = useState<Set<string>>(() => new Set());
  const [originalQuestionSignatures, setOriginalQuestionSignatures] = useState<Record<string, string>>({});
  const [importOpen, setImportOpen] = useState(false);
  const [importBankId, setImportBankId] = useState("");
  const [importBankLocked, setImportBankLocked] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const bankTitle = bankForm.name?.trim() ?? "";
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedBankTitle(bankTitle), 350);
    return () => window.clearTimeout(timeout);
  }, [bankTitle]);
  const bankTitleChanged = !editingBank || bankTitle !== (editingBank.name ?? "").trim();
  const shouldCheckBankTitle = !previewMode && editorOpen && !viewOnly && bankTitleChanged && bankTitle.length > 0 && bankTitle.length <= 200;
  const titleCheckQuery = useQuery({
    queryKey: ["questionBankTitleAvailable", debouncedBankTitle, editingBank?.id],
    queryFn: () => questionBankApi.checkTitleAvailable(debouncedBankTitle, editingBank ? String(editingBank.id) : undefined),
    enabled: shouldCheckBankTitle && bankTitle === debouncedBankTitle,
    retry: false,
  });
  const isCheckingBankTitle = shouldCheckBankTitle && (bankTitle !== debouncedBankTitle || titleCheckQuery.isFetching);
  const isDuplicateBankTitle = shouldCheckBankTitle && bankTitle === debouncedBankTitle && titleCheckQuery.data === false;

  const banksQuery = useQuery({
    queryKey: ["questionBanks", page, search, questionTypeFilter, tagFilter, libraryScope],
    queryFn: () => previewMode ? bankApi.getPage({ page, size: 10 }, search, {
      ids: [],
      questionTypes: questionTypeFilter.length ? questionTypeFilter : undefined,
      tagId: tagFilter === "ALL" ? undefined : tagFilter,
      libraryScope,
      status: isTeacher && teacherLibrary === "FA" ? "PUBLISHED" : undefined,
    }) : questionBankApi.getVisiblePage({ page, size: 10 }, search, {
      ids: [],
      questionTypes: questionTypeFilter.length ? questionTypeFilter : undefined,
      tagId: tagFilter === "ALL" ? undefined : tagFilter,
      libraryScope,
      status: isTeacher && teacherLibrary === "FA" ? "PUBLISHED" : undefined,
    }),
  });
  const detailQuery = useQuery({
    queryKey: ["questionBankDetail", routeBankId, previewMode],
    queryFn: async () => {
      if (previewMode) {
        const bank = demoBanks.find((item) => String(item.id) === routeBankId);
        if (!bank) throw new Error("Question Bank not found");
        return bank as QuestionBankDTO;
      }
      return questionBankApi.getById(routeBankId!);
    },
    enabled: Boolean(routeBankId),
    retry: false,
  });
  const importQuestionType = bankType ?? "QUIZ";
  const importBanksQuery = useQuery({
    queryKey: ["questionBanks", "question-import", importQuestionType, libraryScope],
    queryFn: () => questionBankApi.getVisiblePage({ page: 0, size: 100 }, undefined, {
      ids: [],
      questionTypes: [importQuestionType],
      status: "DRAFT",
      libraryScope,
    }),
    enabled: !previewMode,
  });
  const tagsQuery = useQuery({ queryKey: ["questionTags", "questionSetEditor", previewMode], queryFn: () => tagApi.getPage({ page: 0, size: 100 }, undefined, { ids: [] }) });
  const tagGroupsQuery = useQuery({ queryKey: ["questionTagGroups", "questionSetEditor", previewMode], queryFn: () => tagGroupApi.getPage({ page: 0, size: 100 }) });
  const tags = (tagsQuery.data?.content ?? tagsQuery.data?.items ?? []) as QuestionTagDTO[];
  const tagGroups = (tagGroupsQuery.data?.content ?? tagGroupsQuery.data?.items ?? []) as QuestionTagGroupDTO[];
  const banks = banksQuery.data?.content ?? banksQuery.data?.items ?? [];
  const importBanks = previewMode
    ? banks.filter((bank) => bank.status === "DRAFT" && bank.questionType === importQuestionType)
    : importBanksQuery.data?.content ?? importBanksQuery.data?.items ?? [];
  const totalPages = Math.max(1, banksQuery.data?.totalPages ?? 1);
  const totalBanks = banksQuery.data?.totalElements ?? banks.length;
  const listSnapshot = { page, search, library: teacherLibrary };
  const listNavigationState = { questionBankList: listSnapshot, codingBankList: listSnapshot, listPath: location.pathname };
  const activeTags = useMemo(() => tags.filter((tag) => tag.status !== "ARCHIVED"), [tags]);
  const activeTagGroups = useMemo(() => tagGroups.filter((group) => group.status !== "ARCHIVED"), [tagGroups]);
  const visibleQuestions = editingBank
    ? questions.filter((question) => (questionPageKeys[questionPage] ?? []).includes(question.localKey))
    : questions;

  const openCreate = useCallback(() => {
    if (isTeacher) setTeacherLibrary("MY");
    if (!previewMode && questionTypeFilter.length === 1 && questionTypeFilter[0] === "ESSAY") {
      navigate("/essay-question-banks/create");
      return;
    }
    if (!previewMode && questionTypeFilter.length === 1 && questionTypeFilter[0] === "CODING") {
      navigate("/coding-problems/banks/create");
      return;
    }
    setEditingBank(null);
    setViewOnly(false);
    setBankForm({ name: "", description: "", questionType: questionTypeFilter.length === 1 ? questionTypeFilter[0] : "QUIZ", tagIds: [] });
    setQuestions([blankQuestion()]);
    setQuestionPage(0);
    setQuestionTotalPages(1);
    setQuestionTotalElements(0);
    setQuestionPageKeys({});
    setQuestionViewMode("DETAIL");
    setExpandedQuestionKeys(new Set());
    setOriginalQuestionSignatures({});
    setEditorOpen(true);
  }, [isTeacher, navigate, previewMode, questionTypeFilter]);

  const autoCreateRequested = searchParams.get("create") === "1";
  const autoCreateHandled = useRef(false);
  useEffect(() => {
    if (previewMode || !autoCreateRequested || autoCreateHandled.current) return;
    autoCreateHandled.current = true;
    openCreate();
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete("create");
    setSearchParams(nextSearchParams, { replace: true });
  }, [autoCreateRequested, openCreate, previewMode, searchParams, setSearchParams]);

  const loadBankQuestionPage = async (bank: QuestionBankDTO, targetPage: number, readOnly: boolean) => {
    setQuestionsLoading(true);
    try {
      const response = await questionsApi.getPage({ page: targetPage, size: 10, sort: ["createdAt,asc", "id,asc"] }, undefined, { ids: [], bankId: String(bank.id) });
      const loadedQuestions = (response.content ?? response.items ?? []).map((question) => ({
        ...question,
        localKey: String(question.id),
        essayConfig: question.type === "ESSAY" ? question.essayConfig ?? { allowedSubmissionModes: ["TEXT"] } : question.essayConfig,
      }));
      setQuestions((current) => {
        if (readOnly) return loadedQuestions;
        const knownKeys = new Set(current.map((question) => question.localKey));
        return [...current, ...loadedQuestions.filter((question) => !knownKeys.has(question.localKey))];
      });
      setQuestionPage(targetPage);
      const inferredPages = Math.ceil((response.totalElements ?? loadedQuestions.length) / 10);
      setQuestionTotalPages(Math.max(1, response.totalPages ?? 1, inferredPages));
      setQuestionTotalElements(response.totalElements ?? loadedQuestions.length);
      const pageKeys = loadedQuestions.length > 10
        ? indexQuestionPages(loadedQuestions)
        : { [targetPage]: loadedQuestions.map((question) => question.localKey) };
      setQuestionPageKeys((current) => readOnly ? pageKeys : { ...current, ...pageKeys });
      setOriginalQuestionSignatures((current) => ({
        ...current,
        ...Object.fromEntries(loadedQuestions.filter((question) => current[String(question.id)] === undefined).map((question) => [String(question.id), questionDraftSignature(question)])),
      }));
      return true;
    } catch (error) {
      toast.error(errorMessage(error, "Unable to load questions in this set."));
      setQuestions((current) => current.length ? current : readOnly ? [] : [blankQuestion()]);
      return false;
    } finally {
      setQuestionsLoading(false);
    }
  };

  const openBank = async (bank: QuestionBankDTO, readOnly = false) => {
    if (String(bank.id) !== routeBankId) {
      navigate(`${listPath}/${bank.id}${readOnly ? "" : "/edit"}`, { state: { restoreQuestionBankList: listSnapshot } });
      return;
    }
    setViewOnly(readOnly);
    setEditingBank(bank);
    setBankForm({ ...bank, questionType: bank.questionType ?? "QUIZ" });
    setQuestions([]);
    setQuestionPage(0);
    setQuestionTotalPages(1);
    setQuestionTotalElements(0);
    setQuestionPageKeys({});
    setQuestionViewMode("DETAIL");
    setExpandedQuestionKeys(new Set());
    setOriginalQuestionSignatures({});
    setEditorOpen(true);
    if (bank.questionType === "CODING") return;
    await loadBankQuestionPage(bank, 0, readOnly);
  };

  const openEdit = (bank: QuestionBankDTO) => {
    if (!previewMode && bank.questionType === "ESSAY") {
      navigate(`/essay-question-banks/${bank.id}/edit`);
      return;
    }
    return openBank(bank, false);
  };
  const changeQuestionPage = (bank: QuestionBankDTO, targetPage: number) => {
    if (questionsLoading || targetPage < 0 || targetPage >= questionTotalPages) return;
    if (questionPageKeys[targetPage]) {
      setQuestionPage(targetPage);
      return;
    }
    void loadBankQuestionPage(bank, targetPage, viewOnly);
  };
  const autoOpenBankId = searchParams.get("openBank");
  const handledAutoOpenBankId = useRef("");
  useEffect(() => {
    if (previewMode || !autoOpenBankId || banksQuery.isLoading || handledAutoOpenBankId.current === autoOpenBankId) return;
    const bank = banks.find((item) => String(item.id) === autoOpenBankId);
    if (!bank) return;
    handledAutoOpenBankId.current = autoOpenBankId;
    openEdit(bank);

  }, [autoOpenBankId, banks, banksQuery.isLoading, openEdit, previewMode, searchParams, setSearchParams]);
  const canManageBank = (bank: QuestionBankDTO) => previewMode || (hasPermission("QUESTION_BANK_UPDATE") && (isAdmin
    ? bank.shared === true || bank.createdBy == null
    : isTeacher ? bank.shared !== true : false));

  const loadedDetailKey = useRef("");
  const openBankRef = useRef(openBank);
  useEffect(() => { openBankRef.current = openBank; });
  const canEditDetail = Boolean(detailQuery.data && canManageBank(detailQuery.data) && detailQuery.data.status === "DRAFT");
  useEffect(() => {
    if (!routeBankId) { loadedDetailKey.current = ""; return; }
    if (!detailQuery.data || detailQuery.isFetching || detailQuery.isError) return;
    const wantsEdit = location.pathname.endsWith("/edit");
    const readOnly = !wantsEdit || !canEditDetail;
    const key = `${routeBankId}:${location.pathname}:${readOnly}`;
    if (loadedDetailKey.current === key) return;
    loadedDetailKey.current = key;
    void openBankRef.current(detailQuery.data, readOnly);
  }, [routeBankId, detailQuery.data, detailQuery.isFetching, detailQuery.isError, location.pathname, canEditDetail]);

  const closeEditor = () => {
    setEditorOpen(false);
    if (routeBankId) navigate(listPath, { state: { restoreQuestionBankList: restoredList } });
  };

  const saveMutation = useMutation({
    mutationFn: async (publishAfterSave: boolean) => {
      const name = bankForm.name?.trim();
      if (!name) throw new Error("Question Bank name is required.");
      if (name.length > 200) throw new Error("Question Bank name must be at most 200 characters.");
      const draftedQuestions = questions.filter((question) => question.status !== "ARCHIVED" && question.content?.trim());
      for (const [index, question] of draftedQuestions.entries()) {
        const validationMessage = validateQuestionDraft(question, index);
        if (validationMessage) throw new Error(validationMessage);
      }
      const bankType = bankForm.questionType ?? "QUIZ";
      if (draftedQuestions.some((question) => question.type !== bankType)) {
        throw new Error("Every question in this set must match the Question Bank type.");
      }
      const payload: QuestionBankDTO = { ...bankForm, name, questionType: bankType, expectedUpdatedAt: editingBank?.updatedAt };
      const bankNameChanged = !editingBank || name !== (editingBank.name ?? "").trim();
      if (!previewMode && bankNameChanged && !await questionBankApi.checkTitleAvailable(name, editingBank ? String(editingBank.id) : undefined)) {
        throw new Error("This Question Bank title is already in use. Choose a different title.");
      }
      const bank = editingBank
        ? await bankApi.update(String(editingBank.id), payload)
        : await bankApi.create(payload);
      const publishIfRequested = async (savedBank: QuestionBankDTO) => {
        if (!publishAfterSave) return { bank: savedBank, published: false };
        try {
          const publishedBank = previewMode
            ? await previewBankApi.publish(String(savedBank.id))
            : await questionBankApi.publish(String(savedBank.id), { expectedUpdatedAt: savedBank.updatedAt });
          return { bank: publishedBank, published: true };
        } catch (publishError) {
          return { bank: savedBank, published: false, publishError };
        }
      };
      if (bankType === "CODING") return publishIfRequested(bank);
      const validQuestions = questions.filter((question) => question.status !== "ARCHIVED" && question.content?.trim()).map(({ localKey: _localKey, ...question }) => ({
        ...question,
        quizType: question.type === "QUIZ" ? inferQuizType(question) : question.quizType,
        bankId: String(bank.id),
        options: question.type === "QUIZ" ? question.options?.filter((option) => option.content?.trim()) : [],
        expectedUpdatedAt: question.updatedAt,
      }));
      const changedQuestionIds = new Set(questions
        .filter((question) => question.id && question.content?.trim()
          && question.status !== "ARCHIVED"
          && questionDraftSignature(question) !== originalQuestionSignatures[String(question.id)])
        .map((question) => String(question.id)));
      const existingQuestions = validQuestions.filter((question) => question.id && changedQuestionIds.has(String(question.id)));
      const newQuestions = validQuestions.filter((question) => !question.id);
      if (existingQuestions.length) await questionsApi.updateBatch(existingQuestions);
      if (newQuestions.length) await questionsApi.createBatch(newQuestions);
      return publishIfRequested(bank);
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        queryClient.invalidateQueries({ queryKey: ["questionBankDetail"] }),
        queryClient.invalidateQueries({ queryKey: ["questionSetCounts"] }),
        queryClient.invalidateQueries({ queryKey: ["questions"] }),
      ]);
      closeEditor();
      if (result.publishError) {
        toast.error(`Question Bank saved as Draft, but could not be published: ${errorMessage(result.publishError, "Check that it contains an active question.")}`);
      } else {
        toast.success(result.published ? "Question Bank saved and published." : editingBank ? "Question Bank updated." : "Question Bank created.");
      }
    },
    onError: (error: any) => toast.error(errorMessage(error, "Unable to save the Question Bank.")),
  });

  const deleteMutation = useMutation({
    mutationFn: (bank: QuestionBankDTO) => bank.status === "ARCHIVED"
      ? previewMode ? previewBankApi.delete(String(bank.id)) : questionBankApi.delete(String(bank.id))
      : previewMode ? previewBankApi.archive(String(bank.id), { expectedUpdatedAt: bank.updatedAt }) : questionBankApi.archive(String(bank.id), { expectedUpdatedAt: bank.updatedAt }),
    onSuccess: async (_result, bank) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        queryClient.invalidateQueries({ queryKey: ["questionSetCounts"] }),
      ]);
      toast.success(bank.status === "ARCHIVED" ? "Question Bank deleted." : "Question Bank archived.");
    },
    onError: (error: any) => toast.error(errorMessage(error, "Unable to deactivate this Question Bank.")),
  });

  const publicationMutation = useMutation({
    mutationFn: ({ bank, action }: { bank: QuestionBankDTO; action: "PUBLISH" | "DRAFT" | "RESTORE"; openEditorAfterMove?: boolean }) => {
      const command = { expectedUpdatedAt: bank.updatedAt };
      if (previewMode) return action === "PUBLISH"
        ? previewBankApi.publish(String(bank.id))
        : action === "RESTORE" ? previewBankApi.restore(String(bank.id)) : previewBankApi.moveToDraft(String(bank.id));
      return action === "PUBLISH"
        ? questionBankApi.publish(String(bank.id), command)
        : action === "RESTORE" ? questionBankApi.restore(String(bank.id), command) : questionBankApi.moveToDraft(String(bank.id), command);
    },
    onSuccess: async (updated, { action, openEditorAfterMove }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        queryClient.invalidateQueries({ queryKey: ["assessment-banks"] }),
      ]);
      if (action === "DRAFT" && openEditorAfterMove) {
        setPendingBankEdit(null);
        void openBank(updated, false);
      } else if ((action === "DRAFT" || action === "RESTORE") && editorOpen) {
        setEditingBank(updated);
        setBankForm((current) => ({ ...current, status: updated.status, updatedAt: updated.updatedAt }));
        if (action === "DRAFT") setViewOnly(false);
      }
      toast.success(action === "PUBLISH" || action === "RESTORE" ? "Question Bank published." : "Question Bank moved to Draft. You can edit it now.");
    },
    onError: (error: any) => toast.error(errorMessage(error, "Unable to change Question Bank publication status.")),
  });

  const questionStatusMutation = useMutation({
    mutationFn: async ({ question, active }: { question: EditableQuestion; active: boolean }) => {
      if (previewMode) return active
        ? previewQuestionApi.restore(String(question.id))
        : previewQuestionApi.archive(String(question.id));
      const command = { expectedUpdatedAt: question.updatedAt };
      return active
        ? questionApi.restore(String(question.id), command)
        : questionApi.archive(String(question.id), command);
    },
    onSuccess: async (updated, variables) => {
      setQuestions((current) => current.map((item) => String(item.id) === String(updated.id)
        ? { ...item, status: updated.status, updatedAt: updated.updatedAt }
        : item));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questions"] }),
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        queryClient.invalidateQueries({ queryKey: ["questionSetCounts"] }),
      ]);
      toast.success(variables.active ? "Question activated." : "Question archived.");
    },
    onError: (error: any) => toast.error(errorMessage(error, "Unable to update question status.")),
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: async (question: EditableQuestion) => {
      if (previewMode) return previewQuestionApi.delete(String(question.id));
      return questionApi.deleteVersioned(String(question.id), question.updatedAt);
    },
    onSuccess: async (_, question) => {
      setQuestions((current) => current.filter((item) => item.localKey !== question.localKey));
      setQuestionPageKeys((current) => Object.fromEntries(Object.entries(current).map(([page, keys]) => [page, keys.filter((key) => key !== question.localKey)])));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questions"] }),
        queryClient.invalidateQueries({ queryKey: ["questionSetCounts"] }),
      ]);
      toast.success("Archived question deleted.");
    },
    onError: (error: any) => toast.error(errorMessage(error, "Unable to delete this question.")),
  });

  const importMutation = useMutation({
    mutationFn: () => previewMode ? Promise.resolve({ importedCount: 0, questionIds: [] }) : questionApi.importQuestions(importBankId, importFile as File),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        queryClient.invalidateQueries({ queryKey: ["questions"] }),
        queryClient.invalidateQueries({ queryKey: ["questionSetCounts"] }),
      ]);
      if (editingBank && String(editingBank.id) === importBankId && editingBank.questionType !== "CODING") {
        setQuestions([]);
        setQuestionPage(0);
        setQuestionTotalPages(1);
        setQuestionTotalElements(0);
        setQuestionPageKeys({});
        setOriginalQuestionSignatures({});
        await loadBankQuestionPage(editingBank, 0, viewOnly);
      }
      setImportOpen(false);
      setImportBankLocked(false);
      setImportFile(null);
      toast.success(`Imported ${result.importedCount} questions.`);
    },
    onError: (error: any) => toast.error(errorMessage(error, "Unable to import questions.")),
  });

  const importTemplate = async () => {
    try { downloadBlob(previewMode ? new Blob(["Question,Answer A,Answer B,Correct answers"], { type: "text/csv" }) : await questionApi.getImportTemplate(bankType ?? "QUIZ"), `${(bankType ?? "QUIZ").toLowerCase()}-question-template.xlsx`); }
    catch (error) { toast.error(errorMessage(error, "Unable to download the import template.")); }
  };

  const updateQuestion = (localKey: string, update: Partial<EditableQuestion>) => {
    setQuestions((current) => current.map((question) => question.localKey === localKey ? { ...question, ...update } : question));
  };

  const updateOption = (localKey: string, index: number, update: Partial<QuestionOptionDTO>) => {
    setQuestions((current) => current.map((question) => {
      if (question.localKey !== localKey) return question;
      const isSingleAnswer = question.quizType !== "MULTIPLE_CHOICE";
      return {
        ...question,
        options: (question.options ?? []).map((option, optionIndex) => ({
          ...option,
          ...(optionIndex === index ? update : {}),
          ...(update.isCorrect && isSingleAnswer ? { isCorrect: optionIndex === index } : {}),
        })),
      };
    }));
  };

  const appendQuestionAndReveal = async (question: EditableQuestion) => {
    let targetPage = questionPage;
    if (editingBank) {
      targetPage = Math.floor(questionTotalElements / 10);
      if (targetPage < questionTotalPages && !questionPageKeys[targetPage]) {
        await loadBankQuestionPage(editingBank, targetPage, false);
      }
      if (targetPage >= questionTotalPages) setQuestionTotalPages(targetPage + 1);
      setQuestionPage(targetPage);
      setQuestionTotalElements((current) => current + 1);
      setQuestionPageKeys((current) => ({
        ...current,
        [targetPage]: [...(current[targetPage] ?? []), question.localKey],
      }));
    }
    setQuestions((current) => [...current, question]);
    window.setTimeout(() => {
      document.getElementById(`question-item-${question.localKey}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  const addQuizQuestion = (kind: "MULTIPLE" | "SHORT_ANSWER") => {
    const question = withQuestionKind(blankQuestion(), bankForm.questionType ?? "QUIZ");
    if (kind === "SHORT_ANSWER") { question.quizType = "SHORT_ANSWER"; question.options = []; question.answer = ""; }
    else question.quizType = "MULTIPLE_CHOICE";
    appendQuestionAndReveal(question);
  };

  const addQuestion = () => {
    if (bankForm.questionType === "ESSAY" && editingBank?.id) {
      setEditorOpen(false);
      navigate(`/question-banks/${editingBank.id}/questions/create`);
      return;
    }
    const question = withQuestionKind(blankQuestion(), bankForm.questionType ?? "QUIZ");
    appendQuestionAndReveal(question);
  };

  const withQuestionKind = (question: EditableQuestion, value: NonNullable<QuestionDTO["type"]>): EditableQuestion => ({
        ...question,
        type: value,
        quizType: value === "QUIZ" ? "MULTIPLE_CHOICE" : undefined,
        contentFormat: value === "QUIZ" ? "TEXT" : "MARKDOWN",
        answer: undefined,
        options: value === "QUIZ" ? blankQuestion().options : [],
        minWords: value === "ESSAY" ? 0 : undefined,
        maxWords: value === "ESSAY" ? 1000 : undefined,
        essayConfig: value === "ESSAY" ? { allowedSubmissionModes: ["TEXT"] } : undefined,
        codingConfig: value === "CODING" ? {
          inputDescription: "", outputDescription: "", constraints: "", timeLimitMs: 2000, memoryLimitMb: 256,
          languages: [{ language: "JAVA", starterCode: "" }],
          testCases: [{ visibility: "SAMPLE", input: "", expectedOutput: "", points: 1, orderIndex: 0 }],
        } : undefined,
      });

  const removeOption = (localKey: string, index: number) => {
    setQuestions((current) => current.map((question) => question.localKey !== localKey ? question : {
      ...question,
      options: (question.options ?? []).filter((_, optionIndex) => optionIndex !== index),
    }));
  };

  const toggleTag = (tagId: string) => {
    const selected = new Set(bankForm.tagIds ?? []);
    if (selected.has(tagId)) selected.delete(tagId); else selected.add(tagId);
    setBankForm((current) => ({ ...current, tagIds: [...selected] }));
  };

  const submitQuestionBank = (publishAfterSave: boolean) => { if (hasPendingQuestionMediaUploads()) { toast.error("Finish or dismiss media uploads before saving."); return; } const name = bankForm.name?.trim() ?? ""; if (!name || name.length > 200) { toast.error("Question Bank name is required and must be at most 200 characters."); return; } if ((bankForm.description?.length ?? 0) > 2000) { toast.error("Question Bank description must be at most 2000 characters."); return; } saveMutation.mutate(publishAfterSave); };

  const exportBankQuestions = async (bank: QuestionBankDTO) => {
    try {
      const blob = await questionApi.exportQuestions({ ids: [], bankId: String(bank.id), type: bank.questionType ?? "QUIZ" });
      const safeName = (bank.name || "question-bank").replace(/[<>:"/\\|?*]/g, "_");
      downloadBlob(blob, `${safeName}-questions.xlsx`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Unable to export this Question Bank.");
    }
  };
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); submitQuestionBank(false); };

  const renderQuestionEditor = (question: EditableQuestion, questionIndex: number, showActiveControl = true, readOnly = false) => <div id={`question-item-${question.localKey}`} key={question.localKey}>
    <QuestionEditorCard
      question={question}
      index={questionIndex}
      showDifficulty={viewOnly}
      readOnly={readOnly}
      onChange={(update) => updateQuestion(question.localKey, update)}
      onOptionChange={(optionIndex, update) => updateOption(question.localKey, optionIndex, update)}
      onAddOption={() => updateQuestion(question.localKey, { options: [...(question.options ?? []), { content: "", isCorrect: false }] })}
      onRemoveOption={(optionIndex) => removeOption(question.localKey, optionIndex)}
      onAddTestCase={(visibility) => updateQuestion(question.localKey, { codingConfig: { ...question.codingConfig!, testCases: [...(question.codingConfig?.testCases ?? []), { visibility, input: "", expectedOutput: "", points: 1, orderIndex: question.codingConfig?.testCases.length ?? 0 }] } })}
      onRemoveTestCase={(caseIndex) => updateQuestion(question.localKey, { codingConfig: { ...question.codingConfig!, testCases: question.codingConfig!.testCases.filter((_, index) => index !== caseIndex).map((testCase, index) => ({ ...testCase, orderIndex: index })) } })}
      onMoveTestCase={(caseIndex, direction) => {
        const testCases = [...(question.codingConfig?.testCases ?? [])];
        const targetIndex = caseIndex + direction;
        if (targetIndex < 0 || targetIndex >= testCases.length) return;
        [testCases[caseIndex], testCases[targetIndex]] = [testCases[targetIndex], testCases[caseIndex]];
        updateQuestion(question.localKey, { codingConfig: { ...question.codingConfig!, testCases: testCases.map((testCase, index) => ({ ...testCase, orderIndex: index })) } });
      }}
      onRemove={() => question.id
        ? questionStatusMutation.mutate({ question, active: false })
        : setQuestions((current) => current.filter((item) => item.localKey !== question.localKey))}
      onToggleActive={(active) => questionStatusMutation.mutate({ question, active })}
      statusPending={questionStatusMutation.isPending}
      showActiveControl={showActiveControl}
      onEditEssay={() => {
        if (!editingBank?.id || !question.id) return;
        setEditorOpen(false);
        navigate(`/question-banks/${editingBank.id}/questions/${question.id}/edit`);
      }}
    />
  </div>;

  return <MainLayout pathName={{ "question-banks": bankType === "ESSAY" ? "Essay Question Banks" : "Quiz Question Banks" }}>
    {!editorOpen && !routeBankId && <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><BookOpen className="h-4 w-4 text-primary" /> Question workspace</div><h1 className="text-3xl font-semibold tracking-tight">{bankType === "ESSAY" ? "Essay Question Banks" : "Quiz Question Banks"}</h1><p className="mt-1 text-muted-foreground">{bankType === "ESSAY" ? "Organize essay questions with their grading rubrics." : "Organize quiz question banks by topic and tags."}</p></div>
        <div className="flex flex-wrap gap-2">{!previewMode && hasPermission("QUESTION_READ") && <Button variant="outline" onClick={() => navigate("/interview-questions")}>AI interview questions</Button>}{(previewMode || hasPermission("QUESTION_BANK_IMPORT")) && (!isTeacher || teacherLibrary === "MY" || isAdmin) && <Button variant="outline" onClick={() => bankType === "ESSAY" ? navigate("/essay-question-banks/import", { state: listNavigationState }) : setImportOpen(true)}><Import className="mr-2 h-4 w-4" /> Import</Button>}{(previewMode || hasPermission("QUESTION_BANK_CREATE")) && <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Add new</Button>}</div>
      </div>
      {previewMode && <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"><p><strong>Local preview</strong> Ã¢â‚¬â€ changes are kept in memory and reset when this page reloads.</p><nav className="flex flex-wrap gap-2">{[{ path: "/preview/question-tag-groups", label: "Groups" }, { path: "/preview/question-tags", label: "Tags" }, { path: "/preview/question-banks", label: "Question Banks" }].map((item) => <Button key={item.path} asChild size="sm" variant="outline"><Link to={item.path}>{item.label}</Link></Button>)}</nav></div>}

      {(isTeacher || isAdmin) && <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-white p-1.5 shadow-sm">{isTeacher && <Button type="button" variant={teacherLibrary === "MY" ? "default" : "ghost"} onClick={() => { setPage(0); setTeacherLibrary("MY"); }}>My library</Button>}<Button type="button" variant={!isTeacher || teacherLibrary === "FA" ? "default" : "ghost"} onClick={() => { setPage(0); if (isTeacher) setTeacherLibrary("FA"); }}>FA library</Button></div>}

      <Card className="overflow-hidden py-0"><ListCardHeader summary={totalBanks > 0 ? `Showing ${banks.length} of ${totalBanks} question banks` : undefined}><div className="grid w-full grid-cols-1 items-stretch gap-2 sm:max-w-[620px] sm:grid-cols-[minmax(0,1.25fr)_minmax(200px,1.25fr)]"><div className="relative min-w-0"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} placeholder="Search..." className="!h-10 pl-9" /></div>{previewMode && <Popover><PopoverTrigger asChild><Button type="button" variant="outline" className="!h-10 w-full justify-between bg-white font-normal"><span className="truncate">{questionTypeFilter.length ? questionTypeFilter.map((type) => ({ QUIZ: "Quiz", CODING: "Coding", ESSAY: "Essay" })[type]).join(", ") : "All types"}</span><ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></PopoverTrigger><PopoverContent align="start" className="w-52 p-1">{([ ["QUIZ", "Quiz"], ["CODING", "Coding"], ["ESSAY", "Essay"] ] as const).map(([type, label]) => { const selected = questionTypeFilter.includes(type); return <button key={type} type="button" className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted" onClick={() => { setPage(0); setQuestionTypeFilter((current) => selected ? current.filter((item) => item !== type) : [...current, type]); }}><span className={`flex h-4 w-4 items-center justify-center rounded-sm border ${selected ? "border-primary bg-primary text-primary-foreground" : "border-input"}`}>{selected && <Check className="h-3 w-3" />}</span>{label}</button>; })}<button type="button" className="mt-1 w-full rounded-sm border-t px-2 py-2 text-left text-xs text-muted-foreground hover:bg-muted" onClick={() => { setPage(0); setQuestionTypeFilter([]); }}>Clear filters</button></PopoverContent></Popover>}<GroupedTagPicker groups={activeTagGroups} tags={activeTags} selectedIds={tagFilter === "ALL" ? [] : [tagFilter]} multiple={false} triggerClassName="!h-10 w-full" placeholder={tagFilter === "ALL" ? "All tags" : activeTags.find((tag) => String(tag.id) === tagFilter)?.name ?? "Filter by tag"} onChange={(ids) => { setPage(0); setTagFilter(ids[0] ?? "ALL"); }} /></div></ListCardHeader>
        <CardContent className="p-0">
        {banksQuery.isLoading ? <div className="flex h-48 items-center justify-center text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" /></div> : banksQuery.isError ? <div className="p-10 text-center text-sm text-destructive">Unable to load Question Banks.</div> : banks.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><div className="mb-4 rounded-2xl bg-muted p-4 text-muted-foreground"><FileQuestion className="h-7 w-7" /></div><p className="font-medium">No Question Banks found</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">Create a Question Bank to start organizing your questions.</p><Button variant="outline" className="mt-5" onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Create the first set</Button></div> : <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-sm"><thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-3 py-3 font-medium">#</th><th className="px-5 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Question count</th><th className="px-4 py-3 font-medium">Tags</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y">{banks.map((bank) => {
          const bankTags = tags.filter((tag) => bank.tagIds?.includes(String(tag.id)));
          const count = bank.questionCount;
          
          const rowBankType = bank.questionType ?? "QUIZ";
          const bankTypeLabel = ({ QUIZ: "Quiz", ESSAY: "Essay", CODING: "Coding" } as const)[(bank.questionType ?? "QUIZ") as NonNullable<QuestionBankDTO["questionType"]>];
          return <tr key={String(bank.id)} className="hover:bg-slate-50"><td className="px-3 py-4 text-muted-foreground">{page * 10 + banks.indexOf(bank) + 1}</td><td className="max-w-[360px] cursor-pointer px-5 py-4 font-medium text-slate-700 hover:underline" onClick={() => bank.questionType === "ESSAY" && !previewMode ? navigate(`/essay-question-banks/${bank.id}`, { state: listNavigationState }) : bank.questionType === "CODING" && !previewMode ? navigate(`/coding-problems/banks/${bank.id}`, { state: listNavigationState }) : openBank(bank, true)}>{bank.name}</td><td className="px-4 py-4"><Badge variant="outline" className="font-medium">{bankTypeLabel}</Badge></td><td className="px-4 py-4"><Badge variant={bank.status === "PUBLISHED" ? "default" : "secondary"}>{bank.status ?? "DRAFT"}</Badge></td><td className="px-4 py-4 text-slate-500">{count === undefined ? "â€”" : `${count} questions`}</td><td className="px-4 py-4"><div className="flex max-w-64 flex-wrap gap-1.5">{bankTags.slice(0, 2).map((tag) => <Badge key={String(tag.id)} variant="secondary" className="rounded-sm bg-slate-100 font-normal text-slate-500">{tag.name}</Badge>)}{bankTags.length > 2 && <Badge variant="secondary" className="rounded-sm bg-slate-100 font-normal text-slate-500">+{bankTags.length - 2}</Badge>}</div></td><td className="px-5 py-4"><div className="flex justify-end gap-1">{!previewMode && hasPermission("QUESTION_BANK_EXPORT") && <Button variant="ghost" size="icon" title="Export Question Bank" aria-label="Export Question Bank" onClick={() => void exportBankQuestions(bank)}><Download className="h-4 w-4" /></Button>}{rowBankType === "ESSAY" && bank.status === "PUBLISHED" && !previewMode && hasPermission("QUESTION_BANK_READ") && <Button variant="ghost" size="icon" title="View Essay Question Bank" aria-label="View Essay Question Bank" onClick={() => navigate(`/essay-question-banks/${bank.id}`, { state: listNavigationState })}><Eye className="h-4 w-4" /></Button>}{rowBankType === "CODING" && bank.status === "PUBLISHED" && !previewMode && hasPermission("QUESTION_BANK_READ") && <Button variant="ghost" size="icon" title="View Coding Question Bank" aria-label="View Coding Question Bank" onClick={() => navigate(`/coding-problems/banks/${bank.id}`, { state: listNavigationState })}><Eye className="h-4 w-4" /></Button>}{rowBankType === "QUIZ" && bank.status === "PUBLISHED" && hasPermission("QUESTION_BANK_READ") && <Button variant="ghost" size="icon" title="View Question Bank" aria-label="View Question Bank" onClick={() => openBank(bank, true)}><Eye className="h-4 w-4" /></Button>}{canManageBank(bank) && <>
            {bank.status === "ARCHIVED" ? <Button variant="ghost" size="icon" title="Restore and Publish Question Bank" aria-label="Restore and Publish Question Bank" disabled={publicationMutation.isPending} onClick={() => publicationMutation.mutate({ bank, action: "RESTORE" })}><RotateCcw className="h-4 w-4 text-emerald-600" /></Button> : null}
            {bank.status === "DRAFT" && rowBankType === "ESSAY" && <Button variant="ghost" size="icon" title="Edit Essay Question Bank" aria-label="Edit Essay Question Bank" onClick={() => navigate(`/essay-question-banks/${bank.id}`, { state: listNavigationState })}><Pencil className="h-4 w-4 text-slate-800" /></Button>}{bank.status === "DRAFT" && rowBankType === "CODING" && <Button variant="ghost" size="icon" title="Edit Coding Question Bank" aria-label="Edit Coding Question Bank" onClick={() => navigate(`/coding-problems/banks/${bank.id}/edit`, { state: listNavigationState })}><Pencil className="h-4 w-4 text-slate-800" /></Button>}{bank.status === "DRAFT" && rowBankType !== "ESSAY" && rowBankType !== "CODING" && <Button variant="ghost" size="icon" title="Edit Question Bank" aria-label="Edit Question Bank" onClick={() => openEdit(bank)}><Pencil className="h-4 w-4 text-slate-800" /></Button>}
            {bank.status === "ARCHIVED" ? <Button variant="ghost" size="icon" title="Delete Question Bank" aria-label="Delete Question Bank" className="text-rose-600 hover:text-rose-700" disabled={deleteMutation.isPending} onClick={() => { if (window.confirm("Move this archived Question Bank to Deleted? It will no longer appear in the list.")) deleteMutation.mutate(bank); }}><Trash2 className="h-4 w-4" /></Button> : <Button variant="ghost" size="icon" title="Archive Question Bank" aria-label="Archive Question Bank" className="text-amber-700 hover:text-amber-800" disabled={deleteMutation.isPending} onClick={() => { if (window.confirm("Archive this Question Bank? It will remain visible but cannot be used.")) deleteMutation.mutate(bank); }}><Archive className="h-4 w-4" /></Button>}
          </>}</div></td></tr>;
        })}</tbody></table></div>}
        <PaginationFooter page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>}
    {routeBankId && !editorOpen && <div className="mx-auto max-w-5xl p-6">{detailQuery.isError ? <div role="alert">Unable to load this Question Bank. <Button variant="link" onClick={closeEditor}>Back to Question Banks</Button></div> : <p>Loading Question Bank...</p>}</div>}
    {editorOpen && <section className="mx-auto flex w-full max-w-5xl shrink-0 flex-col rounded-lg border bg-white shadow-sm">
      <header className="flex items-center justify-between rounded-t-lg bg-blue-800 px-6 py-4 text-white"><h1 className="text-lg font-semibold">{viewOnly ? "View Question Bank" : editingBank ? "Edit Question Bank" : "New Question Bank"}</h1><Button type="button" variant="ghost" className="text-white hover:bg-blue-900 hover:text-white" onClick={closeEditor}><ChevronLeft className="mr-1 h-4 w-4" /> Back</Button></header>
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-6 bg-slate-50 p-6 sm:p-8">
          <fieldset disabled={viewOnly} className="m-0 block min-w-0 space-y-6 border-0 p-0">
          {editingBank?.updatedAt && <p className="text-xs italic text-slate-400">Last modified {new Date(editingBank.updatedAt).toLocaleString()}</p>}
          <div className="space-y-2">
            <Label htmlFor="set-name">Question Bank name <span className="text-destructive">*</span></Label>
            <Input id="set-name" autoFocus maxLength={200} value={bankForm.name ?? ""} onChange={(event) => setBankForm((current) => ({ ...current, name: event.target.value }))} placeholder="For example, DSA Array Basics" required className="h-11 bg-white" />
            {isCheckingBankTitle && <p className="text-xs text-muted-foreground">Checking title availability...</p>}
            {!isCheckingBankTitle && isDuplicateBankTitle && <p className="text-xs text-destructive">This Question Bank title is already in use.</p>}
            {!isCheckingBankTitle && shouldCheckBankTitle && titleCheckQuery.isError && <p className="text-xs text-amber-700">Unable to check title right now. The server will validate it when saving.</p>}
          </div>
          <section className="rounded-xl border bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-5"><h3 className="text-sm font-semibold text-slate-900">Question Bank details</h3><p className="mt-1 text-sm text-slate-500">Organize this bank and add tags.</p></div>
            <div className="min-w-0 space-y-1.5"><Label className="text-sm font-medium text-slate-700">Tags</Label><div className="flex min-w-0 flex-wrap items-center gap-2"><GroupedTagPicker groups={activeTagGroups} tags={activeTags} selectedIds={bankForm.tagIds ?? []} multiple placeholder="Choose a tag group" triggerClassName="w-full sm:max-w-md" onChange={(ids) => setBankForm((current) => ({ ...current, tagIds: ids }))} />{(bankForm.tagIds ?? []).map((tagId) => { const tag = activeTags.find((item) => String(item.id) === tagId); return <Badge key={tagId} variant="secondary" className="flex items-center gap-1 rounded-sm bg-sky-50 font-normal text-sky-700">{tag?.name ?? tagId}<button type="button" aria-label={`Remove ${tag?.name ?? "tag"}`} onClick={() => toggleTag(tagId)}><X className="h-3 w-3" /></button></Badge>; })}{activeTags.length === 0 && <span className="text-sm text-slate-400">No tags available</span>}</div></div>
          </section>
          </fieldset>

          {bankForm.questionType === "CODING" ? <section className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-5"><div><h3 className="text-base font-semibold text-slate-900">Coding problems are managed separately</h3><p className="mt-1 text-sm text-slate-600">Save this Question Bank, then use the Coding Problems page to create, edit, and review its problems and test cases.</p></div>{editingBank?.id && <Button asChild variant="outline"><Link to={`/coding-problems?bankId=${editingBank.id}`}>Open coding problems</Link></Button>}</section> : <>
          <section className="mt-4 space-y-3 border-b pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-slate-900">Questions</h3><p className="text-sm text-slate-500">Choose a detailed editor or a compact question list with expandable details.</p></div><div className="flex items-center gap-2">{editingBank?.status === "DRAFT" && hasPermission("QUESTION_BANK_IMPORT") && <Button type="button" variant="outline" onClick={() => { setImportBankId(String(editingBank.id)); setImportBankLocked(true); setImportFile(null); setImportOpen(true); }}><Import className="mr-2 h-4 w-4" />Import questions</Button>}<div className="flex shrink-0 gap-1 rounded-lg border bg-white p-1"><Button type="button" size="icon" className={`h-8 w-8 ${questionViewMode === "DETAIL" ? "bg-blue-800 text-white hover:bg-blue-900" : ""}`} variant={questionViewMode === "DETAIL" ? "default" : "ghost"} title="Detail view" aria-label="Detail view" onClick={() => { setQuestionViewMode("DETAIL"); setExpandedQuestionKeys(new Set()); }}><LayoutList className="h-4 w-4" /></Button><Button type="button" size="icon" className={`h-8 w-8 ${questionViewMode === "COMPACT" ? "bg-blue-800 text-white hover:bg-blue-900" : ""}`} variant={questionViewMode === "COMPACT" ? "default" : "ghost"} title="List view" aria-label="List view" onClick={() => { setQuestionViewMode("COMPACT"); setExpandedQuestionKeys(new Set()); }}><List className="h-4 w-4" /></Button></div></div></div>
            {questionsLoading && <p className="text-sm text-muted-foreground">Loading questions...</p>}
          </section>
          <div className="space-y-6">
          {questionViewMode === "COMPACT" ? <div className="divide-y rounded-lg border bg-white">{visibleQuestions.map((question, questionIndex) => {
            const title = question.content?.split("\n").find((line) => line.trim())?.replace(/^#+\s*/, "") || "Untitled question";
            const saved = Boolean(question.id);
            const active = question.status === "ACTIVE";
            return <div key={question.localKey}>
              <div className="grid items-center gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_96px_36px_36px]">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{question.type ?? "QUIZ"}</Badge>{question.difficulty && <Badge variant="outline" className={getDifficultyBadgeClass(question.difficulty)}>{question.difficulty.charAt(0) + question.difficulty.slice(1).toLowerCase()}</Badge>}<span className="text-xs text-muted-foreground">Question {questionNumberOffset + questionIndex + 1}</span></div><p className="mt-2 line-clamp-2 text-sm font-medium">{title}</p></div>
              {saved ? <div className="flex w-24 items-center justify-end gap-2"><Label htmlFor={`question-active-${question.localKey}`} className="text-sm">Active</Label><Switch id={`question-active-${question.localKey}`} checked={active} disabled={viewOnly || questionStatusMutation.isPending} onCheckedChange={(checked) => questionStatusMutation.mutate({ question, active: checked })} /></div> : <div className="w-24" aria-hidden="true" />}
              <Button type="button" size="icon" variant="ghost" className={question.status === "ARCHIVED" ? "text-destructive" : "invisible pointer-events-none"} title="Delete archived question" aria-label="Delete archived question" disabled={viewOnly || question.status !== "ARCHIVED" || deleteQuestionMutation.isPending} onClick={() => { if (window.confirm("Delete this archived question? Questions used in an assessment cannot be deleted.")) deleteQuestionMutation.mutate(question); }}><Trash2 className="h-4 w-4" /></Button>
              <Button type="button" size="icon" variant="outline" title={expandedQuestionKeys.has(question.localKey) ? "Hide details" : "View details"} aria-label={expandedQuestionKeys.has(question.localKey) ? "Hide details" : "View details"} aria-expanded={expandedQuestionKeys.has(question.localKey)} onClick={() => setExpandedQuestionKeys((current) => { const next = new Set(current); if (next.has(question.localKey)) next.delete(question.localKey); else next.add(question.localKey); return next; })}>{expandedQuestionKeys.has(question.localKey) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button>
              </div>
              {expandedQuestionKeys.has(question.localKey) && <fieldset disabled={viewOnly || question.status === "ARCHIVED"} className="m-0 border-0 border-t bg-slate-50 p-4">{renderQuestionEditor(question, questionNumberOffset + questionIndex, false, viewOnly || question.status === "ARCHIVED")}</fieldset>}
            </div>;
          })}{visibleQuestions.length === 0 && !questionsLoading && <p className="p-6 text-center text-sm text-muted-foreground">No questions in this set.</p>}{bankForm.questionType !== "QUIZ" && <div className="border-t p-4"><Button type="button" variant="outline" className="w-full border-dashed bg-white" onClick={addQuestion}><Plus className="mr-2 h-4 w-4" /> Add question</Button></div>}</div> : <>
          <fieldset disabled={viewOnly} className="m-0 block min-w-0 space-y-6 border-0 p-0">
          <div className="space-y-4">{visibleQuestions.filter((question) => question.status !== "ARCHIVED").map((question, questionIndex) => renderQuestionEditor(question, questionNumberOffset + questionIndex, true, viewOnly))}{visibleQuestions.length === 0 && !questionsLoading && <p className="p-6 text-center text-sm text-muted-foreground">No questions in this set.</p>}</div>
          {visibleQuestions.some((question) => question.status === "ARCHIVED") && <section className="space-y-3 rounded-lg border border-slate-200 bg-slate-100/50 p-4"><div><h4 className="font-medium">Archived questions</h4><p className="text-sm text-muted-foreground">Turn on Active to restore a question, or delete it if no assessment uses it.</p></div>{visibleQuestions.filter((question) => question.status === "ARCHIVED").map((question) => <div key={question.localKey} className="flex flex-wrap items-center gap-3 rounded-md border bg-white p-3"><div className="min-w-0 flex-1"><Badge variant="outline">{question.type ?? "QUIZ"}</Badge><p className="mt-2 line-clamp-2 text-sm">{question.content?.split("\n").find((line) => line.trim())?.replace(/^#+\s*/, "") || "Untitled question"}</p></div><div className="flex items-center gap-2"><Label htmlFor={`question-active-${question.localKey}`} className="text-sm">Active</Label><Switch id={`question-active-${question.localKey}`} checked={false} disabled={questionStatusMutation.isPending} onCheckedChange={(active) => questionStatusMutation.mutate({ question, active })} /></div><Button type="button" size="icon" variant="ghost" title="Delete archived question" aria-label="Delete archived question" disabled={deleteQuestionMutation.isPending} onClick={() => { if (window.confirm("Delete this archived question? Questions used in an assessment cannot be deleted.")) deleteQuestionMutation.mutate(question); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>)}</section>}
          {bankForm.questionType !== "QUIZ" && <Button type="button" variant="outline" className="w-full border-dashed bg-white" onClick={addQuestion}><Plus className="mr-2 h-4 w-4" /> Add question</Button>}
          </fieldset>
          </>}
          </div>
          </>}
        </div>
        <div className="sticky bottom-0 z-10 rounded-b-lg border-t bg-white shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        {editingBank && bankForm.questionType !== "CODING" && <PaginationFooter page={questionPage} totalPages={questionTotalPages} onPageChange={(targetPage) => changeQuestionPage(editingBank, targetPage)} />}
        <div className="flex flex-col gap-3 border-t bg-white px-6 py-3">
          {viewOnly ? <div className="ml-auto flex gap-3"><Button type="button" variant="outline" onClick={closeEditor}>Close</Button>{editingBank && canManageBank(editingBank) && (editingBank.status === "PUBLISHED" ? <Button type="button" className="bg-blue-800 text-white hover:bg-blue-900" disabled={publicationMutation.isPending} onClick={() => publicationMutation.mutate({ bank: editingBank, action: "DRAFT" })}><Pencil className="mr-2 h-4 w-4" /> Move to Draft</Button> : editingBank.status === "ARCHIVED" ? <Button type="button" className="bg-blue-800 text-white hover:bg-blue-900" disabled={publicationMutation.isPending} onClick={() => publicationMutation.mutate({ bank: editingBank, action: "RESTORE" })}><RotateCcw className="mr-2 h-4 w-4" /> Restore and Publish</Button> : editingBank.status === "DRAFT" ? <Button type="button" onClick={() => setViewOnly(false)}><Pencil className="mr-2 h-4 w-4" /> Edit</Button> : null)}</div> : <>
            {bankForm.questionType === "QUIZ" && !previewMode && editingBank?.id && editingBank.status === "DRAFT" && hasPermission("QUESTION_CREATE") && <div className="flex"><AiQuestionDialog disabled={questionsLoading} bankId={String(editingBank.id)} bankName={bankForm.name ?? ""} tags={tags.filter((tag) => (bankForm.tagIds ?? []).includes(String(tag.id))).map((tag) => tag.name ?? "")} onGenerated={async (generated) => {
              const firstPage = Math.floor(questionTotalElements / 10);
              if (firstPage < questionTotalPages && !questionPageKeys[firstPage]) {
                if (!await loadBankQuestionPage(editingBank, firstPage, false)) throw new Error("Unable to load question page");
              }
              const saved = await questionApi.createBatch(generated.map((question) => ({ ...question, bankId: String(editingBank.id) })));
              const drafts = saved.map((question) => ({ ...question, localKey: String(question.id) }));
              setQuestions((current) => [...current, ...drafts]);
              setOriginalQuestionSignatures((current) => ({ ...current, ...Object.fromEntries(drafts.map((question) => [String(question.id), questionDraftSignature(question)])) }));
              setQuestionPageKeys((current) => appendDraftPageKeys(current, questionTotalElements, drafts.map((draft) => draft.localKey)));
              setQuestionTotalElements((current) => current + drafts.length);
              void queryClient.invalidateQueries({ queryKey: ["questionSetCounts"] });
              setQuestionTotalPages((current) => Math.max(current, Math.ceil((questionTotalElements + drafts.length) / 10)));
              setQuestionPage(firstPage);
              setQuestionViewMode("DETAIL");
            }} /></div>}
            <div className="flex flex-wrap items-center justify-between gap-3">
            {bankForm.questionType === "QUIZ" ? <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" disabled={questionsLoading} onClick={() => addQuizQuestion("MULTIPLE")}><Plus className="mr-2 h-4 w-4" /> Add multiple question</Button><Button type="button" variant="outline" disabled={questionsLoading} onClick={() => addQuizQuestion("SHORT_ANSWER")}><Plus className="mr-2 h-4 w-4" /> Add Short Answer</Button></div> : <span />}
            <div className="ml-auto flex flex-wrap justify-end gap-3"><Button type="submit" disabled={saveMutation.isPending || isCheckingBankTitle || isDuplicateBankTitle} className="h-10 min-w-32 rounded-lg border border-slate-300 bg-white px-5 font-semibold text-slate-900 hover:bg-slate-50">{saveMutation.isPending ? "Saving..." : editingBank ? "Save changes" : "Save"}</Button><Button type="button" disabled={saveMutation.isPending || isCheckingBankTitle || isDuplicateBankTitle} onClick={() => submitQuestionBank(true)} className="h-10 min-w-36 rounded-lg bg-blue-800 px-5 font-semibold text-white shadow-sm hover:bg-blue-900">{saveMutation.isPending ? "Saving..." : "Save and Publish"}</Button></div>
            </div>
          </>}
        </div>
        </div>
      </form>
    </section>}

    <Dialog open={Boolean(pendingBankEdit)} onOpenChange={(open) => { if (!open && !publicationMutation.isPending) setPendingBankEdit(null); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Move Question Bank to Draft?</DialogTitle>
          <DialogDescription>To edit “{pendingBankEdit?.name}”, move it from Published to Draft. The edit window will open after the status changes.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={publicationMutation.isPending} onClick={() => setPendingBankEdit(null)}>Cancel</Button>
          <Button type="button" disabled={!pendingBankEdit || publicationMutation.isPending} onClick={() => pendingBankEdit && publicationMutation.mutate({ bank: pendingBankEdit, action: "DRAFT", openEditorAfterMove: true })}>
            {publicationMutation.isPending ? "Moving to Draft..." : "Move to Draft and Edit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={importOpen} onOpenChange={(open) => { setImportOpen(open); if (!open) setImportBankLocked(false); }}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Import questions</DialogTitle><DialogDescription>Choose a Draft Question Bank and file to import.</DialogDescription></DialogHeader><div className="grid gap-4"><div className="flex justify-end"><Button type="button" variant="link" className="h-auto p-0" onClick={importTemplate}><Download className="mr-1 h-4 w-4" /> Download template</Button></div><div className="grid gap-2"><Label htmlFor="import-bank">Question Bank</Label><SearchableQuestionBankSelect value={importBankId} banks={importBanks} onChange={setImportBankId} placeholder={importBanksQuery.isLoading ? "Loading Draft banks..." : "Select a Question Bank"} disabled={importBankLocked || importBanksQuery.isLoading || importBanks.length === 0} /></div><div className="grid gap-2"><Label htmlFor="import-file">Excel or CSV file</Label><Input id="import-file" ref={fileInputRef} type="file" accept=".xlsx,.csv" onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} /></div>{importFile && <p className="text-sm text-slate-500">{importFile.name}</p>}</div><DialogFooter><Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button><Button disabled={!importBankId || !importFile || importMutation.isPending} onClick={() => importMutation.mutate()}>{importMutation.isPending ? "Importing..." : "Import"}</Button></DialogFooter></DialogContent></Dialog>
  </MainLayout>;
}

function QuestionEditorCard({ question, index, showDifficulty, readOnly, onChange, onOptionChange, onAddOption, onRemoveOption, onAddTestCase, onRemoveTestCase, onMoveTestCase, onRemove, onToggleActive, statusPending, showActiveControl, onEditEssay }: {
  question: EditableQuestion;
  index: number;
  showDifficulty: boolean;
  readOnly: boolean;
  onChange: (update: Partial<EditableQuestion>) => void;
  onOptionChange: (index: number, update: Partial<QuestionOptionDTO>) => void;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
  onAddTestCase: (visibility: "SAMPLE" | "HIDDEN") => void;
  onRemoveTestCase: (index: number) => void;
  onMoveTestCase: (index: number, direction: -1 | 1) => void;
  onRemove: () => void;
  onToggleActive: (active: boolean) => void;
  statusPending: boolean;
  showActiveControl: boolean;
  onEditEssay: () => void;
}) {
  const isTrueFalse = question.quizType === "TRUE_FALSE";
  const isShortAnswer = question.quizType === "SHORT_ANSWER";
  const isMultipleChoice = question.quizType === "MULTIPLE_CHOICE";
  const seenOptionIndexes = new Map<string, number>();
  const duplicateOptionIndexes = new Set<number>();
  (question.options ?? []).forEach((option, optionIndex) => {
    const normalized = option.content?.trim().replace(/\s+/g, " ").toLowerCase();
    if (!normalized) return;
    const previousIndex = seenOptionIndexes.get(normalized);
    if (previousIndex !== undefined) {
      duplicateOptionIndexes.add(previousIndex);
      duplicateOptionIndexes.add(optionIndex);
    } else {
      seenOptionIndexes.set(normalized, optionIndex);
    }
  });
  const codingConfig = question.codingConfig ?? { inputDescription: "", outputDescription: "", constraints: "", timeLimitMs: 2000, memoryLimitMb: 256, languages: [], testCases: [] };
  const updateCodingConfig = (update: Partial<NonNullable<QuestionDTO["codingConfig"]>>) => onChange({ codingConfig: { ...codingConfig, ...update } });
  const updateTestCase = (caseIndex: number, update: Partial<CodingTestCaseDTO>) => updateCodingConfig({ testCases: codingConfig.testCases.map((item, index) => index === caseIndex ? { ...item, ...update } : item) });
  const essayConfig = question.essayConfig ?? { allowedSubmissionModes: ["TEXT"] as Array<"TEXT" | "FILE" | "URL"> };
  const toggleEssayMode = (mode: "TEXT" | "FILE" | "URL") => {
    const modes = new Set(essayConfig.allowedSubmissionModes);
    if (modes.has(mode)) modes.delete(mode); else modes.add(mode);
    onChange({ essayConfig: { ...essayConfig, allowedSubmissionModes: [...modes] } });
  };

  const renderTestCaseGroup = (visibility: "SAMPLE" | "HIDDEN", title: string, description: string) => {
    const cases = codingConfig.testCases
      .map((testCase, caseIndex) => ({ testCase, caseIndex }))
      .filter(({ testCase }) => testCase.visibility === visibility);

    return <section className="space-y-3 rounded-lg border bg-white p-4" key={visibility}>
      <div className="flex items-start justify-between gap-3">
        <div><h4 className="text-sm font-semibold text-slate-800">{title} <Badge variant="secondary" className={visibility === "SAMPLE" ? "ml-1 bg-sky-50 text-sky-700" : "ml-1 bg-violet-50 text-violet-700"}>{cases.length}</Badge></h4><p className="mt-1 text-xs text-slate-500">{description}</p></div>
        <Button type="button" size="sm" variant="outline" onClick={() => onAddTestCase(visibility)}><Plus className="mr-1 h-4 w-4" /> Add</Button>
      </div>
      {cases.length === 0 && <div className="rounded-md border border-dashed bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No {visibility.toLowerCase()} test cases yet.</div>}
      {cases.map(({ testCase, caseIndex }, groupIndex) => <article key={`${visibility}-${caseIndex}`} className="space-y-3 rounded-md border p-3">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Badge variant="outline">Case {groupIndex + 1}</Badge><span className="text-xs text-slate-500">Order {caseIndex + 1}</span></div><div className="flex items-center gap-1"><Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={caseIndex === 0} onClick={() => onMoveTestCase(caseIndex, -1)} aria-label="Move test case up"><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={caseIndex === codingConfig.testCases.length - 1} onClick={() => onMoveTestCase(caseIndex, 1)} aria-label="Move test case down"><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-rose-600" onClick={() => onRemoveTestCase(caseIndex)} aria-label="Remove test case"><X className="h-4 w-4" /></Button></div></div>
        <div className="grid gap-3 md:grid-cols-2"><div className="grid gap-1.5"><Label>Input (stdin)</Label><Textarea maxLength={50000} value={testCase.input} onChange={(event) => updateTestCase(caseIndex, { input: event.target.value })} rows={4} className="font-mono text-xs" /></div><div className="grid gap-1.5"><Label>Expected output</Label><Textarea maxLength={50000} value={testCase.expectedOutput} onChange={(event) => updateTestCase(caseIndex, { expectedOutput: event.target.value })} rows={4} className="font-mono text-xs" /></div></div>
        <div className="flex items-center justify-end gap-2"><Label className="text-xs text-slate-500">Points</Label><Input type="number" min="0" step="0.25" value={testCase.points} onChange={(event) => updateTestCase(caseIndex, { points: Number(event.target.value) })} className="h-8 w-24" /></div>
      </article>)}
    </section>;
  };

  return <section className="relative space-y-4 rounded-md border bg-white p-4 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary" className="bg-blue-50 text-blue-700">Question {index + 1}</Badge>
        <Badge variant="outline" className="h-8 whitespace-nowrap px-3">{{ QUIZ: "Quiz", ESSAY: "Essay", CODING: "Coding (DSA)" }[question.type ?? "QUIZ"]}</Badge>
        {showDifficulty ? question.difficulty && <Badge variant="outline" className={`h-8 whitespace-nowrap px-3 ${getDifficultyBadgeClass(question.difficulty)}`}>{question.difficulty.charAt(0) + question.difficulty.slice(1).toLowerCase()}</Badge> : <Select value={question.difficulty ?? "EASY"} onValueChange={(value) => onChange({ difficulty: value as QuestionDTO["difficulty"] })}><SelectTrigger className="h-8 w-28" aria-label="Question difficulty"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EASY">Easy</SelectItem><SelectItem value="MEDIUM">Medium</SelectItem><SelectItem value="HARD">Hard</SelectItem></SelectContent></Select>}
        {question.type === "QUIZ" && <Badge variant="outline" className="h-8 whitespace-nowrap px-3">{question.quizType === "SHORT_ANSWER" ? "Short Answer" : "Multiple"}</Badge>}
        
        {question.type !== "QUIZ" && <div className="flex items-center gap-1"><Clock3 className="h-4 w-4 text-slate-500" /><Label htmlFor={`question-time-${question.localKey}`} className="sr-only">Estimated time in seconds</Label><Input id={`question-time-${question.localKey}`} type="number" min="10" max="7200" value={question.estimatedDurationSeconds ?? 600} onChange={(event) => onChange({ estimatedDurationSeconds: Number(event.target.value) })} className="h-8 w-24" aria-label="Estimated time in seconds" /></div>}
        <div className="flex items-center gap-1"><Label htmlFor={`question-points-${question.localKey}`} className="text-xs text-slate-500">Points</Label><Input id={`question-points-${question.localKey}`} type="number" min="0.25" max="100" step="0.25" value={question.points ?? 1} onChange={(event) => onChange({ points: Number(event.target.value) })} className="h-8 w-20" /></div>
      </div>{question.id ? <div className="flex items-center gap-3">{question.type === "ESSAY" && !readOnly && <Button type="button" size="sm" variant="outline" onClick={onEditEssay}><Pencil className="mr-2 size-4" />Edit question and rubric</Button>}{showActiveControl && <div className="flex items-center gap-2"><Label htmlFor={`question-active-detail-${question.localKey}`} className="text-sm">Active</Label><Switch id={`question-active-detail-${question.localKey}`} checked={question.status === "ACTIVE"} disabled={statusPending} onCheckedChange={onToggleActive} /></div>}</div> : <Button type="button" size="icon" variant="ghost" title="Remove unsaved question" aria-label="Remove unsaved question" className="text-rose-600" onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>}
    </div>
    <div className="space-y-2 rounded-lg border p-4">
      <div><Label htmlFor={`prompt-${question.localKey}`} className="font-semibold">{question.type === "CODING" ? "Problem statement" : "Question content"}</Label><p className="mt-1 text-xs text-slate-500">{question.type === "QUIZ" ? "Write the prompt. Add answer choices below." : "Use Markdown for headings, code blocks, lists, and examples."}</p></div>
      <QuestionContentEditor id={`prompt-${question.localKey}`} questionId={question.id ? String(question.id) : undefined} maxLength={10000} value={question.content ?? ""} onChange={(content) => onChange({ content, contentFormat: "MARKDOWN" })} placeholder={question.type === "CODING" ? "Describe the DSA problem and include examples..." : "Write the question..."} rows={question.type === "CODING" ? 8 : 5} disabled={readOnly} className={question.type === "CODING" ? "font-mono" : ""} />
    </div>
    {question.type === "QUIZ" ? <QuestionExplanationField id={`explanation-${question.localKey}`} questionId={question.id ? String(question.id) : undefined} maxLength={10000} value={question.explanation ?? ""} onChange={(explanation) => onChange({ explanation })} disabled={readOnly} /> : <div className="space-y-2"><Label htmlFor={`explanation-${question.localKey}`}>Explanation</Label><QuestionContentEditor id={`explanation-${question.localKey}`} questionId={question.id ? String(question.id) : undefined} maxLength={10000} value={question.explanation ?? ""} onChange={(explanation) => onChange({ explanation })} placeholder="Explain the answer" rows={3} disabled={readOnly} /></div>}
    {question.type === "QUIZ" && <>
      {isShortAnswer ? <div className="grid gap-2"><Label htmlFor={`answer-${question.localKey}`}>Correct answer</Label><Input id={`answer-${question.localKey}`} maxLength={2000} value={question.answer ?? ""} onChange={(event) => onChange({ answer: event.target.value })} placeholder="Enter expected answer" /></div> : <div className="space-y-2">{(question.options ?? []).map((option, optionIndex) => <div key={option.id ?? optionIndex} className="flex items-center gap-2"><span className="w-4 text-right text-xs text-slate-400">{String.fromCharCode(65 + optionIndex)}</span><button type="button" title="Mark as correct answer" onClick={() => onOptionChange(optionIndex, { isCorrect: isMultipleChoice ? !option.isCorrect : true })} className={`flex h-7 w-7 shrink-0 items-center justify-center border ${isMultipleChoice ? "rounded-sm" : "rounded-full"} ${option.isCorrect ? "border-emerald-400 bg-emerald-50 text-emerald-600" : "border-slate-300 text-transparent"}`}>{option.isCorrect && <Check className="h-4 w-4" />}</button>{isTrueFalse ? <div className="flex h-10 flex-1 items-center rounded-md border bg-slate-50 px-3 text-sm text-slate-700">{option.content}</div> : <QuestionContentEditor id={`option-${question.localKey}-${optionIndex}`} questionId={question.id ? String(question.id) : undefined} maxLength={2000} value={option.content ?? ""} onChange={(content) => onOptionChange(optionIndex, { content })} placeholder={`Answer option ${optionIndex + 1}`} rows={2} disabled={readOnly} toolbarMode="uploadOnly" invalid={duplicateOptionIndexes.has(optionIndex)} />}{!isTrueFalse && <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-slate-400" onClick={() => onRemoveOption(optionIndex)}><X className="h-4 w-4" /></Button>}</div>)}</div>}
      {!isShortAnswer && !isTrueFalse && <Button type="button" size="sm" variant="outline" onClick={onAddOption}><Plus className="mr-1 h-4 w-4" /> Add answer</Button>}
    </>}
    {question.type === "ESSAY" && <div className="grid gap-4 rounded-md border bg-amber-50/40 p-4 md:grid-cols-2">
      <div className="flex items-start gap-3 md:col-span-2"><div className="rounded-lg bg-amber-100 p-2 text-amber-800"><FileQuestion className="h-4 w-4" /></div><div><h3 className="text-sm font-semibold text-slate-900">Essay response settings</h3><p className="mt-1 text-xs text-slate-600">Choose how learners may respond. File settings describe requirements; file upload is not enabled yet.</p></div></div>
      <div className="grid gap-2"><Label>Allowed response methods</Label><div className="flex flex-wrap gap-4">{([["TEXT", "Text"], ["FILE", "File"], ["URL", "URL"]] as const).map(([mode, label]) => <label key={mode} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={essayConfig.allowedSubmissionModes.includes(mode)} onChange={() => toggleEssayMode(mode)} />{label}</label>)}</div></div>
      <div className="grid grid-cols-2 gap-2"><div className="grid gap-1"><Label>Minimum words</Label><Input type="number" min="0" value={question.minWords ?? 0} onChange={(event) => onChange({ minWords: Number(event.target.value) })} /></div><div className="grid gap-1"><Label>Maximum words</Label><Input type="number" min="1" value={question.maxWords ?? 1000} onChange={(event) => onChange({ maxWords: Number(event.target.value) })} /></div></div>
      {essayConfig.allowedSubmissionModes.includes("FILE") && <><div className="grid gap-1"><Label>Allowed extensions</Label><Input value={(essayConfig.allowedFileExtensions ?? []).join(", ")} placeholder="pdf, docx, zip" onChange={(event) => onChange({ essayConfig: { ...essayConfig, allowedFileExtensions: event.target.value.split(",").map((extension) => extension.trim().replace(/^\./, "")).filter(Boolean) } })} /></div><div className="grid gap-1"><Label>Maximum file size (MB)</Label><Input type="number" min="1" max="50" value={Math.round((essayConfig.maxFileSizeBytes ?? 10 * 1024 * 1024) / (1024 * 1024))} onChange={(event) => onChange({ essayConfig: { ...essayConfig, maxFileSizeBytes: Number(event.target.value) * 1024 * 1024 } })} /></div></>}
      <div className="grid gap-1 md:col-span-2"><Label>Rubric ID (optional)</Label><Input value={question.rubricId ?? ""} onChange={(event) => onChange({ rubricId: event.target.value || undefined })} placeholder="Paste an existing rubric ID" /></div>
    </div>}
    {question.type === "CODING" && <div className="space-y-4 rounded-md border bg-indigo-50/30 p-4">
      <div className="flex items-start gap-3"><div className="rounded-lg bg-indigo-100 p-2 text-indigo-700"><Code2 className="h-4 w-4" /></div><div><h3 className="text-sm font-semibold text-slate-900">Coding problem DSA</h3><p className="mt-1 text-xs text-slate-600">Configure standard input/output, supported languages, starter code, and test data. Code execution is not available here.</p></div></div>
      <div className="grid gap-3 md:grid-cols-2"><div className="grid gap-1"><Label>Input description</Label><Textarea maxLength={10000} value={codingConfig.inputDescription} onChange={(event) => updateCodingConfig({ inputDescription: event.target.value })} rows={2} /></div><div className="grid gap-1"><Label>Output description</Label><Textarea maxLength={10000} value={codingConfig.outputDescription} onChange={(event) => updateCodingConfig({ outputDescription: event.target.value })} rows={2} /></div><div className="grid gap-1 md:col-span-2"><Label>Constraints</Label><Textarea maxLength={10000} value={codingConfig.constraints} onChange={(event) => updateCodingConfig({ constraints: event.target.value })} rows={2} placeholder="Example: 1 Ã¢â€°Â¤ n Ã¢â€°Â¤ 100000" /></div></div>
      <div className="grid gap-3 sm:grid-cols-2"><div className="grid gap-1.5"><Label className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-slate-500" />Time limit (ms)</Label><Input type="number" min="100" max="30000" value={codingConfig.timeLimitMs} onChange={(event) => updateCodingConfig({ timeLimitMs: Number(event.target.value) })} /></div><div className="grid gap-1.5"><Label className="flex items-center gap-2"><Cpu className="h-4 w-4 text-slate-500" />Memory limit (MB)</Label><Input type="number" min="16" max="2048" value={codingConfig.memoryLimitMb} onChange={(event) => updateCodingConfig({ memoryLimitMb: Number(event.target.value) })} /></div></div>
      <div className="space-y-3"><Label>Languages and starter code</Label><div className="flex flex-wrap gap-4">{([["JAVA", "Java"], ["CPP", "C++"], ["PYTHON", "Python"]] as const).map(([language, label]) => { const selected = codingConfig.languages.some((entry) => entry.language === language); return <label key={language} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected} onChange={() => updateCodingConfig({ languages: selected ? codingConfig.languages.filter((entry) => entry.language !== language) : [...codingConfig.languages, { language, starterCode: "" }] })} />{label}</label>; })}</div>{codingConfig.languages.map((entry) => <div key={entry.language} className="grid gap-1"><Label>{entry.language === "CPP" ? "C++" : entry.language === "JAVA" ? "Java" : "Python"} starter code</Label><Textarea maxLength={30000} value={entry.starterCode} onChange={(event) => updateCodingConfig({ languages: codingConfig.languages.map((item) => item.language === entry.language ? { ...item, starterCode: event.target.value } : item) })} rows={5} className="font-mono text-xs" /></div>)}</div>
      <div className="space-y-3">
        <div className="flex items-start gap-3"><div className="rounded-lg bg-slate-200 p-2 text-slate-700"><Layers3 className="h-4 w-4" /></div><div><h4 className="text-sm font-semibold">Test cases</h4><p className="mt-1 text-xs text-slate-500">Sample cases can be shown to learners. Hidden cases remain private for assessment checks.</p></div></div>
        {renderTestCaseGroup("SAMPLE", "Sample cases", "Visible examples to explain expected behavior.")}
        {renderTestCaseGroup("HIDDEN", "Hidden cases", "Private cases saved with the question revision.")}
      </div>
    </div>}
  </section>;
}

export function GroupedTagPicker({
  groups,
  tags,
  selectedIds,
  onChange,
  placeholder,
  multiple = true,
  triggerClassName,
}: {
  groups: QuestionTagGroupDTO[];
  tags: QuestionTagDTO[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder: string;
  multiple?: boolean;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [search, setSearch] = useState("");
  const selectedGroup = groups.find((group) => String(group.id) === selectedGroupId);
  const matchingGroups = groups.filter((group) => group.name?.toLowerCase().includes(search.trim().toLowerCase()));
  const groupTags = selectedGroup
    ? tags.filter((tag) => String(tag.groupId) === String(selectedGroup.id) || (!tag.groupId && tag.groupName === selectedGroup.name))
    : [];
  const matchingTags = groupTags.filter((tag) => tag.name?.toLowerCase().includes(search.trim().toLowerCase()));
  const selectedTagNames = selectedIds
    .map((id) => tags.find((tag) => String(tag.id) === id)?.name)
    .filter((name): name is string => !!name);
  const buttonLabel = multiple && selectedIds.length > 0
    ? `${selectedIds.length} tags selected`
    : selectedTagNames[0] ?? placeholder;

  const closePicker = () => {
    setOpen(false);
    setSelectedGroupId("");
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={(nextOpen) => nextOpen ? setOpen(true) : closePicker()}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={`!h-10 justify-between font-normal ${triggerClassName ?? "w-56"}`}>
          <span className="truncate">{buttonLabel}</span>
          <Search className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <div className="border-b p-2">
          {selectedGroup ? (
            <div className="mb-2 flex items-center gap-1 text-sm font-medium">
              <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label="Back to tag groups" onClick={() => { setSelectedGroupId(""); setSearch(""); }}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="truncate">{selectedGroup.name}</span>
            </div>
          ) : <p className="mb-2 px-1 text-sm font-medium">Choose a tag group</p>}
          <Input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder={selectedGroup ? "Search tags..." : "Search groups..."} className="h-9" />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          {!selectedGroup && !multiple && (
            <button type="button" className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm text-muted-foreground hover:bg-muted" onClick={() => { onChange([]); closePicker(); }}>
              All tags
            </button>
          )}
          {!selectedGroup && matchingGroups.map((group) => {
            const count = tags.filter((tag) => String(tag.groupId) === String(group.id) || (!tag.groupId && tag.groupName === group.name)).length;
            return (
              <button key={String(group.id)} type="button" className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted" onClick={() => { setSelectedGroupId(String(group.id)); setSearch(""); }}>
                <span className="flex min-w-0 items-center gap-2"><FolderTree className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{group.name || String(group.id)}</span></span>
                <span className="text-xs text-muted-foreground">{count}</span>
              </button>
            );
          })}
          {selectedGroup && matchingTags.map((tag) => {
            const tagId = String(tag.id);
            const selected = selectedIds.includes(tagId);
            return (
              <button key={tagId} type="button" className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted" onClick={() => {
                const nextIds = selected
                  ? selectedIds.filter((id) => id !== tagId)
                  : multiple ? [...selectedIds, tagId] : [tagId];
                onChange(nextIds);
                if (!multiple) closePicker();
              }}>
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${selected ? "border-primary bg-primary text-primary-foreground" : "border-input"}`}>{selected && <Check className="h-3 w-3" />}</span>
                <span className="truncate">{tag.name || tagId}</span>
              </button>
            );
          })}
          {(!selectedGroup && matchingGroups.length === 0) || (selectedGroup && matchingTags.length === 0) ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">{selectedGroup ? "No tags found in this group." : "No tag groups found."}</p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function EssayQuestionBanksPage() {
  return <QuestionBanksPage bankType="ESSAY" />;
}

export function QuestionBanksPreviewPage() {
  return <QuestionBanksPage previewMode />;
}




