import http from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { RubricCriterionDTO } from "../types/question_catalog";
import type { Criterion, PreviewRubric, RubricKind, RubricVersion } from "../pages/rubric-management/rubric-preview.data";
import { mapLevelsFromApi, type RubricLevel } from "../utils/rubric_levels";
import type { RubricGenerationInput } from "../pages/question-rubric/question-rubric-preview.data";
import { generateRubricCriteria } from "./rubric_generation_http.api";

/** Dữ liệu rubric cho trang quản lý: bản preview lưu sessionStorage, bản thật gọi assessment-service. */
export interface RubricGateway {
  /** true: dữ liệu thật qua API (department lấy từ tài khoản đăng nhập, quyền do server kiểm tra). */
  live: boolean;
  /** true: lưu trữ/khôi phục qua API; false: nút Archive bị khoá. */
  supportsArchive: boolean;
  list(kind?: RubricKind, includeArchived?: boolean): Promise<PreviewRubric[]>;
  get?(id: string): Promise<PreviewRubric>;
  save(existing: PreviewRubric | undefined, version: Omit<RubricVersion, "number" | "date" | "author">): Promise<PreviewRubric>;
  archive?(rubric: PreviewRubric): Promise<PreviewRubric>;
  restore?(rubric: PreviewRubric): Promise<PreviewRubric>;
  /** Đề xuất tiêu chí bằng AI (grading-service). */
  generate?(input: RubricGenerationInput): Promise<Criterion[]>;
  /** Các câu hỏi đang dùng rubric (bản thật lấy từ assessment-service). */
  usage?(rubricId: string): Promise<PreviewRubric["usage"]>;
}

interface RubricUsageDTO {
  questionId: string;
  bankId?: string | null;
  bankName?: string | null;
  type?: string | null;
  status?: string | null;
  revisionNumber: number;
  title?: string | null;
}

interface RubricDTO {
  id: string;
  departmentId?: number;
  title: string;
  description?: string | null;
  createdAt?: string;
  createdBy?: number | null;
  status?: "ACTIVE" | "ARCHIVED";
  kind?: RubricKind;
  criteria?: RubricCriterionDTO[];
}

interface RubricVersionDTO {
  id: string;
  rubricId: string;
  versionNumber: number;
  title: string;
  description?: string | null;
  createdAt?: string;
  createdBy?: number | null;
  kind?: RubricKind;
  criteria?: RubricCriterionDTO[];
}

const BASE = "/v1/rubric";
const TIMEOUT = 15000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function mapCriteriaFromApi(criteria?: RubricCriterionDTO[]): Criterion[] {
  return [...(criteria ?? [])]
    .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0))
    .map((item, index) => ({
      id: item.criterionId ? String(item.criterionId) : `criterion-${index + 1}`,
      name: item.name ?? "",
      description: item.description ?? "",
      points: item.maxScore !== undefined && item.maxScore !== null ? String(Number(item.maxScore)) : "",
      levels: mapLevelsFromApi(item.levels),
      ...(item.targetLevel ? { targetLevel: item.targetLevel } : {}),
    }));
}

/** Mức đánh giá gửi lên server: điểm dạng số, thứ tự theo vị trí trong danh sách. */
export function mapLevelsToApi(levels?: RubricLevel[]) {
  return (levels ?? []).map(level => ({ label: level.label.trim(), minScore: Number(level.minScore), maxScore: Number(level.maxScore), description: level.description.trim() }));
}

export function mapCriteriaToApi(criteria: Criterion[]): RubricCriterionDTO[] {
  return criteria.map((item, index) => ({
    // Mỗi lần lưu tạo version mới với tiêu chí mới; id cũ chỉ gửi kèm khi là UUID của server.
    criterionId: UUID_PATTERN.test(item.id) ? item.id : undefined,
    displayOrder: index + 1,
    name: item.name.trim(),
    description: item.description.trim(),
    maxScore: Number(item.points),
    levels: mapLevelsToApi(item.levels),
    ...(item.targetLevel ? { targetLevel: item.targetLevel } : {}),
  }));
}

export function mapVersionFromApi(version: RubricVersionDTO): RubricVersion {
  return {
    number: version.versionNumber,
    title: version.title,
    description: version.description ?? "",
    date: (version.createdAt ?? new Date().toISOString()).slice(0, 10),
    author: version.createdBy ? `User #${version.createdBy}` : "—",
    authorId: version.createdBy ?? undefined,
    criteria: mapCriteriaFromApi(version.criteria),
  };
}

export function mapRubricFromApi(rubric: Pick<RubricDTO, "id" | "title"> & Partial<RubricDTO>, versions: RubricVersionDTO[]): PreviewRubric {
  const history = [...versions].sort((left, right) => right.versionNumber - left.versionNumber).map(mapVersionFromApi);
  // Rubric chưa có lịch sử version (dữ liệu cũ): hiển thị nội dung hiện tại như version 1.
  const fallback: RubricVersion = {
    number: 1,
    title: rubric.title,
    description: rubric.description ?? "",
    date: (rubric.createdAt ?? new Date().toISOString()).slice(0, 10),
    author: rubric.createdBy ? `User #${rubric.createdBy}` : "—",
    authorId: rubric.createdBy ?? undefined,
    criteria: mapCriteriaFromApi(rubric.criteria),
  };
  // Quyền sửa do server kiểm tra theo department; giao diện cho phép thao tác và hiển thị lỗi nếu bị từ chối.
  return { id: rubric.id, departmentId: rubric.departmentId, publishedVersion: history[0]?.number, owner: "me", shared: false, archived: rubric.status === "ARCHIVED", kind: rubric.kind ?? "ASSESSMENT", usage: [], versions: history.length ? history : [fallback] };
}

async function loadVersions(rubricId: string, size = 50): Promise<RubricVersionDTO[]> {
  const response = await http.get<PageResponse<RubricVersionDTO>>(`${BASE}/${rubricId}/versions`, {
    params: { page: 0, size, sort: "versionNumber,desc" },
    timeout: TIMEOUT,
  });
  return response.data.content ?? [];
}

async function loadRubric(id: string): Promise<PreviewRubric> {
  const [rubric, versions] = await Promise.all([
    http.get<RubricDTO>(`${BASE}/${id}`, { timeout: TIMEOUT }).then(response => response.data),
    loadVersions(id),
  ]);
  return mapRubricFromApi(rubric, versions);
}

const typeLabel = (type?: string | null) => type ? type.charAt(0) + type.slice(1).toLowerCase() : "Unknown";

/** Số câu hỏi dùng từng rubric, một request cho cả trang; lỗi thì bỏ qua (cột hiện "—"). */
async function loadUsageCounts(ids: string[]): Promise<Record<string, number> | undefined> {
  if (!ids.length) return {};
  try {
    const response = await http.get<Record<string, number>>(`${BASE}/usage-counts`, { params: { ids: ids.join(",") }, timeout: TIMEOUT });
    return response.data;
  } catch {
    return undefined;
  }
}

export function createRubricHttpGateway(): RubricGateway {
  return {
    live: true,
    supportsArchive: true,
    generate: generateRubricCriteria,
    get: loadRubric,
    async list(kind, includeArchived = false) {
      const rubrics: RubricDTO[] = [];
      let page = 0;
      let totalPages = 1;
      do {
        const response = await http.get<PageResponse<RubricDTO>>(BASE, {
          params: { page, size: 100, sort: "updatedAt,desc", ...(kind ? { kind } : {}) },
          timeout: TIMEOUT,
        });
        rubrics.push(...(response.data.content ?? []).filter(item => !kind || (item.kind === kind && (includeArchived || item.status !== "ARCHIVED"))));
        totalPages = response.data.totalPages ?? 1;
        page++;
      } while (kind && page < totalPages);
      const [mapped, counts] = await Promise.all([
        Promise.all(rubrics.map(async rubric => mapRubricFromApi(rubric, await loadVersions(rubric.id, kind ? 1 : 50)))),
        kind ? undefined : loadUsageCounts(rubrics.map(rubric => rubric.id)),
      ]);
      return mapped.map(rubric => counts ? { ...rubric, usageCount: counts[rubric.id] ?? 0 } : rubric);
    },
    async save(existing, version) {
      // Loại rubric chỉ có tác dụng khi tạo; server giữ nguyên loại khi cập nhật.
      const body = { title: version.title.trim(), description: version.description.trim(), criteria: mapCriteriaToApi(version.criteria), kind: existing?.kind ?? version.kind ?? "ASSESSMENT" };
      const saved = existing
        ? await http.put<RubricDTO>(`${BASE}/${existing.id}`, body, { timeout: TIMEOUT })
        : await http.post<RubricDTO>(BASE, body, { timeout: TIMEOUT });
      return loadRubric(saved.data.id);
    },
    async archive(rubric) {
      await http.post(`${BASE}/${rubric.id}/archive`, undefined, { timeout: TIMEOUT });
      return loadRubric(rubric.id);
    },
    async restore(rubric) {
      await http.post(`${BASE}/${rubric.id}/restore`, undefined, { timeout: TIMEOUT });
      return loadRubric(rubric.id);
    },
    async usage(rubricId) {
      const response = await http.get<PageResponse<RubricUsageDTO>>(`${BASE}/${rubricId}/usage`, { params: { page: 0, size: 100 }, timeout: TIMEOUT });
      // Câu hỏi chưa có tiêu đề riêng: hiển thị loại câu hỏi và mã rút gọn.
      return (response.data.content ?? []).map(item => ({
        question: item.title?.trim() || `${typeLabel(item.type)} question ${item.questionId.slice(0, 8)}`,
        assessment: item.bankName ?? "—",
        version: item.revisionNumber,
        questionId: item.questionId,
      }));
    },
  };
}
