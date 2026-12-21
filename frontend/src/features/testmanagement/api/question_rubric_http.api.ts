import http from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types/common/pageable";
import { generateRubricCriteria } from "./rubric_generation_http.api";
import { questionApi, questionBankApi } from "./question_catalog.api";
import type { QuestionBankDTO, QuestionDifficulty, QuestionDTO, RubricCriterionDTO } from "../types/question_catalog";
import { points, type Criterion } from "../pages/rubric-management/rubric-preview.data";
import { describeLevelFieldError, mapLevelsFromApi } from "../utils/rubric_levels";
import { createRubricHttpGateway, mapLevelsToApi } from "./rubric_http.api";
import type { PreviewQuestion, QuestionRevision, QuestionRubricGateway } from "../pages/question-rubric/question-rubric-preview.data";

const DEFAULT_BANK_NAMES = ["Java Fundamentals", "Programming Challenges", "Software Architecture"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function formatSavedDate(value?: string): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function toUiDifficulty(difficulty?: QuestionDifficulty): QuestionRevision["difficulty"] {
  if (difficulty === "EASY") return "Easy";
  if (difficulty === "HARD") return "Hard";
  return "Medium";
}

function toApiDifficulty(difficulty: QuestionRevision["difficulty"]): QuestionDifficulty {
  if (difficulty === "Easy") return "EASY";
  if (difficulty === "Hard") return "HARD";
  return "MEDIUM";
}

function deriveTitle(dto: QuestionDTO): string {
  if (dto.title && dto.title.trim()) return dto.title.trim();
  // Câu hỏi cũ chưa có tiêu đề riêng: tiêu đề nằm ở rubric (trừ khi rubric lấy từ thư viện).
  if (!dto.rubricFromLibrary && dto.rubricTitle && dto.rubricTitle.trim()) {
    return dto.rubricTitle.trim();
  }
  const content = (dto.content ?? "").trim();
  if (!content) return "Untitled question";
  const firstLine = content.split(/\r?\n/, 1)[0].trim();
  return firstLine.length <= 120 ? firstLine : `${firstLine.slice(0, 117)}...`;
}

export function mapCriteriaToUi(criteria?: RubricCriterionDTO[]): Criterion[] {
  if (!criteria || !criteria.length) return [];
  return [...criteria]
    .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0))
    .map((item, index) => ({
      id: item.criterionId ? String(item.criterionId) : `criterion-${index + 1}`,
      name: item.name ?? "",
      description: item.description ?? "",
      points: item.maxScore !== undefined && item.maxScore !== null ? String(Number(item.maxScore)) : "",
      // Form câu hỏi không sửa mức đánh giá; giữ nguyên để lưu lại không làm mất.
      levels: mapLevelsFromApi(item.levels),
    }));
}

export function mapCriteriaToApi(criteria: Criterion[]): RubricCriterionDTO[] {
  return criteria.map((item, index) => ({
    criterionId: UUID_PATTERN.test(item.id) ? item.id : undefined,
    displayOrder: index + 1,
    name: item.name.trim(),
    description: item.description.trim(),
    maxScore: Number(item.points),
    levels: mapLevelsToApi(item.levels),
  }));
}

export function mapQuestionDtoToRevision(dto: QuestionDTO, bankNameById?: Map<string, string>): QuestionRevision {
  const bankName = dto.bankName?.trim()
    || (dto.bankId ? bankNameById?.get(String(dto.bankId)) : undefined)
    || DEFAULT_BANK_NAMES[0];
  return {
    version: dto.rubricVersionNumber ?? dto.revisionNumber ?? 1,
    title: deriveTitle(dto),
    content: dto.content ?? "",
    bank: bankName,
    type: dto.type === "CODING" ? "CODING" : "ESSAY",
    difficulty: toUiDifficulty(dto.difficulty),
    tags: dto.tags ?? (dto.rubricFromLibrary ? "" : dto.rubricDescription ?? ""),
    criteria: mapCriteriaToUi(dto.rubricCriteria),
    savedAt: formatSavedDate(dto.updatedAt ?? dto.createdAt),
    ...(dto.rubricFromLibrary && dto.rubricId ? { libraryRubric: { id: String(dto.rubricId), title: dto.rubricTitle?.trim() || "Library rubric" } } : {}),
  };
}

export function extractQuestionRubricError(error: unknown): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const responseData = (error as { response?: { data?: { message?: string; errors?: Record<string, string[] | string> } } }).response?.data;
    if (responseData?.errors && typeof responseData.errors === "object") {
      const messages = Object.entries(responseData.errors)
        .flatMap(([field, entry]) => (Array.isArray(entry) ? entry : [String(entry)]).map(message => describeLevelFieldError(field, message) ?? message))
        .filter(Boolean);
      if (messages.length > 0) {
        return messages.join(" · ");
      }
    }
    if (responseData?.message) {
      return responseData.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Unable to complete request. Please try again.";
}

async function resolveWritableBank(draft: QuestionRevision, existingBankId?: string): Promise<QuestionBankDTO> {
  if (existingBankId) {
    const existingBank = await questionBankApi.getById(existingBankId);
    if (existingBank.status === "PUBLISHED" && existingBank.id) {
      return questionBankApi.moveToDraft(String(existingBank.id), {
        expectedUpdatedAt: existingBank.updatedAt,
      });
    }
    return existingBank;
  }

  const visiblePage = await questionBankApi.getVisiblePage({ page: 0, size: 100 });
  const visibleBanks = (visiblePage.content ?? []).filter(
    (bank) => bank.status !== "ARCHIVED" && bank.status !== "DELETED",
  );
  const desiredName = (draft.bank || DEFAULT_BANK_NAMES[0]).trim();
  const normalizedDesired = desiredName.toLowerCase();

  const matchingTypeBank = visibleBanks.find(
    (bank) => bank.questionType === draft.type && (bank.name ?? "").trim().toLowerCase() === normalizedDesired && !bank.shared,
  ) ?? visibleBanks.find(
    (bank) => bank.questionType === draft.type && (bank.name ?? "").trim().toLowerCase() === normalizedDesired,
  );

  if (matchingTypeBank?.id) {
    if (matchingTypeBank.status === "PUBLISHED") {
      try {
        return await questionBankApi.moveToDraft(String(matchingTypeBank.id), {
          expectedUpdatedAt: matchingTypeBank.updatedAt,
        });
      } catch {
        // Shared bank cannot be moved to draft by non-admin; create an owned draft bank below.
      }
    } else {
      return matchingTypeBank;
    }
  }

  const suffix = draft.type === "CODING" ? "Coding" : "Essay";
  const nameConflict = visibleBanks.some((bank) => (bank.name ?? "").trim().toLowerCase() === normalizedDesired);
  const candidateName = nameConflict ? `${desiredName} (${suffix})` : desiredName;
  const existingSuffixed = visibleBanks.find(
    (bank) => bank.questionType === draft.type && (bank.name ?? "").trim().toLowerCase() === candidateName.toLowerCase(),
  );
  if (existingSuffixed?.id) {
    if (existingSuffixed.status === "PUBLISHED") {
      return questionBankApi.moveToDraft(String(existingSuffixed.id), {
        expectedUpdatedAt: existingSuffixed.updatedAt,
      });
    }
    return existingSuffixed;
  }

  return questionBankApi.create({
    name: candidateName,
    questionType: draft.type,
    description: `${suffix} question bank with inline rubrics`,
  });
}

async function read<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await http.get<T>(url, { params, timeout: 15000 });
  return response.data;
}
async function visibleBanks() {
  return read<PageResponse<QuestionBankDTO>>("/v1/question-banks/visible", { page: 0, size: 100, sort: "updatedAt,desc" });
}
function bankNames(banks: QuestionBankDTO[]): string[] {
  return Array.from(new Set([...DEFAULT_BANK_NAMES, ...banks.filter(bank => bank.questionType === "ESSAY" || bank.questionType === "CODING")
    .map(bank => bank.name?.trim()).filter((name): name is string => !!name)]));
}

export function createQuestionRubricHttpGateway(): QuestionRubricGateway {
  return {
    generateRubric: generateRubricCriteria,
    listLibraryRubrics: () => createRubricHttpGateway().list(),
    async listBankNames() { return bankNames((await visibleBanks()).content ?? []); },
    async getHistory(id: string) {
      const versions = await read<QuestionDTO[]>(`/v1/questions/${encodeURIComponent(id)}/versions`);
      return versions.map(dto => mapQuestionDtoToRevision(dto));
    },
    async listQuestions() {
      const [bankPage, questionPage] = await Promise.all([
        visibleBanks(),
        read<PageResponse<QuestionDTO>>("/v1/questions/rubric-list", { page: 0, size: 100, sort: "updatedAt,desc" }),
      ]);
      const bankNameById = new Map<string, string>();
      const discoveredBankNames = new Set<string>(DEFAULT_BANK_NAMES);
      for (const bank of bankPage.content ?? []) {
        if (bank.id && bank.name) {
          bankNameById.set(String(bank.id), bank.name);
        }
        if ((bank.questionType === "ESSAY" || bank.questionType === "CODING") && bank.name?.trim()) {
          discoveredBankNames.add(bank.name.trim());
        }
      }

      const items = (questionPage.content ?? [])
        .filter((dto) => (dto.type === "ESSAY" || dto.type === "CODING") && dto.status !== "ARCHIVED" && dto.id)
        .map((dto): PreviewQuestion => ({
          id: String(dto.id),
          bankId: dto.bankId ? String(dto.bankId) : undefined,
          rubricId: dto.rubricId ? String(dto.rubricId) : undefined,
          updatedAt: dto.updatedAt,
          revisions: [mapQuestionDtoToRevision(dto, bankNameById)],
        }));

      return {
        questions: items,
        bankNames: Array.from(discoveredBankNames),
      };
    },

    async getQuestion(questionId: string, includeHistory = false) {
      const current = await read<QuestionDTO>(`/v1/questions/${encodeURIComponent(questionId)}`);
      const revision = mapQuestionDtoToRevision(current);
      const versions = includeHistory ? await this.getHistory!(questionId) : [];
      return {
        id: String(current.id ?? questionId), bankId: current.bankId ? String(current.bankId) : undefined,
        rubricId: current.rubricId ? String(current.rubricId) : undefined, updatedAt: current.updatedAt,
        historyLoaded: includeHistory,
        revisions: [revision, ...versions.filter(item => item.version !== revision.version)],
      };
    },

    async saveQuestion(draft: QuestionRevision, existing?: PreviewQuestion) {
      const targetBank = await resolveWritableBank(draft, existing?.bankId);
      const bankId = String(targetBank.id);
      const common: QuestionDTO = {
        bankId,
        type: draft.type,
        difficulty: toApiDifficulty(draft.difficulty),
        content: draft.content.trim(),
        title: draft.title.trim(),
        tags: draft.tags.trim() || undefined,
        expectedUpdatedAt: existing?.updatedAt,
      };
      // Rubric thư viện dùng nguyên vẹn: chỉ gửi id, server không tạo phiên bản rubric mới.
      const payload: QuestionDTO = draft.libraryRubric
        ? { ...common, points: points(draft.criteria) || 10, rubricId: draft.libraryRubric.id }
        : {
          ...common,
          points: 10,
          rubricId: existing?.rubricId,
          rubricTitle: draft.title.trim(),
          rubricDescription: draft.tags.trim() || undefined,
          rubricCriteria: mapCriteriaToApi(draft.criteria),
        };

      const saved = existing?.id
        ? await questionApi.update(existing.id, payload)
        : await questionApi.create(payload);
      const savedId = String(saved.id ?? existing?.id);
      return this.getQuestion(savedId);
    },
  };
}

