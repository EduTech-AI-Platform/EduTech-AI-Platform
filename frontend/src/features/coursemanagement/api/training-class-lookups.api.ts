import { departmentApi } from "@/features/usermanagement/api/department.api";
import { userApi } from "@/features/usermanagement/api/user.api";
import type { UserDTO } from "@/features/usermanagement/types";
import type { PageResponse, Pagination } from "@/shared/types/common/pageable";
import type { AcademyBrandDTO } from "../types/academy-brand.types";
import type { DeliveryTypeSummaryDTO } from "../types/delivery-type.types";
import type { StaffRoleSummaryDTO } from "../types/staff-role.types";
import type { TechnicalGroupSummaryDTO } from "../types/technical-group.types";
import type { TraineeTypeSummaryDTO } from "../types/trainee-type.types";
import type { TrainingFormatDTO } from "../types/training-format.types";
import type { TrainingProgramSummaryDTO } from "../types/training-program.types";
import { academyBrandApi } from "./academy-brand.api";
import { deliveryTypeApi } from "./delivery-type.api";
import { staffRoleApi } from "./staff-role.api";
import { technicalGroupApi } from "./technical-group.api";
import { traineeTypeApi } from "./trainee-type.api";
import { trainingFormatApi } from "./training-format.api";
import { trainingProgramApi } from "./training-program.api";
import { trainingClassApi } from "./training-class.api";
import type { TrainingClassSummaryDTO } from "../types/training-class.types";

export const trainingClassLookupQueryKeys = {
  programs: ["training-classes", "lookups", "programs"] as const,
  activePrograms: ["training-classes", "lookups", "programs", "active"] as const,
  academyBrands: (activeOnly = false) =>
    ["training-classes", "lookups", "academy-brands", activeOnly] as const,
  traineeTypes: ["training-classes", "lookups", "trainee-types"] as const,
  trainingFormats: ["training-classes", "lookups", "training-formats"] as const,
  deliveryTypes: ["training-classes", "lookups", "delivery-types"] as const,
  departments: ["training-classes", "lookups", "departments"] as const,
  skills: ["training-classes", "lookups", "technical-groups"] as const,
  users: ["training-classes", "lookups", "users"] as const,
  staffRoles: ["training-classes", "lookups", "staff-roles"] as const,
};

async function getAllPages<T>(
  loadPage: (pagination: Pagination) => Promise<PageResponse<T>>,
): Promise<T[]> {
  const items: T[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const response = await loadPage({ page, size: 100, sort: "id,asc" });
    items.push(...response.content);
    totalPages = response.totalPages;
    page += 1;
  }
  return items;
}

export function getActivityClassOptions(): Promise<TrainingClassSummaryDTO[]> {
  return getAllPages((pagination) => trainingClassApi.getPage(pagination));
}

export function getClassProgramOptions(): Promise<TrainingProgramSummaryDTO[]> {
  // Filters must include programs that became inactive after a class was created.
  return getAllPages<TrainingProgramSummaryDTO>((pagination) =>
    trainingProgramApi.getPage(pagination),
  );
}

export function getClassAcademyBrandOptions(activeOnly = false): Promise<AcademyBrandDTO[]> {
  return getAllPages((pagination) =>
    academyBrandApi.getPage(pagination, undefined, activeOnly ? { isActive: true } : undefined),
  );
}

export function getClassActiveProgramOptions(): Promise<TrainingProgramSummaryDTO[]> {
  return getAllPages<TrainingProgramSummaryDTO>((pagination) =>
    trainingProgramApi.getPage(pagination, undefined, { status: "ACTIVE" }),
  );
}

export function getClassTraineeTypeOptions(): Promise<TraineeTypeSummaryDTO[]> {
  return getAllPages((pagination) =>
    traineeTypeApi.getPage(pagination, undefined, { isActive: true }),
  );
}

export function getClassTrainingFormatOptions(): Promise<TrainingFormatDTO[]> {
  return getAllPages((pagination) =>
    trainingFormatApi.getPage(pagination, undefined, { isActive: true }),
  );
}

export function getClassDeliveryTypeOptions(): Promise<DeliveryTypeSummaryDTO[]> {
  return getAllPages((pagination) =>
    deliveryTypeApi.getPage(pagination, undefined, { isActive: true }),
  );
}

export function getClassSkillOptions(): Promise<TechnicalGroupSummaryDTO[]> {
  return getAllPages((pagination) =>
    technicalGroupApi.getPage(pagination, undefined, { isActive: true }),
  );
}

export async function getClassDepartmentOptions() {
  const items = await getAllPages((pagination) => departmentApi.getPage(pagination, undefined, { isActive: true }));
  return items.filter((item) => item.id != null).map((item) => ({
    id: item.id!, name: item.name || item.code || String(item.id), isActive: item.isActive,
  }));
}

export function getClassUserOptions(): Promise<UserDTO[]> {
  return getAllPages<UserDTO>((pagination) =>
    userApi.getPage(pagination, undefined, { ids: [], status: "ACTIVE" }),
  );
}

export function getClassStaffRoleOptions(): Promise<StaffRoleSummaryDTO[]> {
  return getAllPages<StaffRoleSummaryDTO>((pagination) =>
    staffRoleApi.getPage(pagination, undefined, { isActive: true }),
  );
}
