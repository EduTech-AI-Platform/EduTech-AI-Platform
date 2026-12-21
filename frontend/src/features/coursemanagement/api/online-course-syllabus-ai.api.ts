import type { StudioCourseSummary } from "@/features/coursemanagement/types/online-course.types";
import type {
  AiSettingsStatus,
  ApplySyllabusExistingCourseRequest,
  ApplySyllabusNewCourseRequest,
  GenerateSyllabusRequest,
  GenerateSyllabusResponse,
  UpdateAiSettingsInput,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import axiosInstance from "@/shared/api/axios";

const STUDIO_BASE = "/v1/studio/online-courses";

export const onlineCourseSyllabusAiApi = {
  async getAiSettings(): Promise<AiSettingsStatus> {
    const { data } = await axiosInstance.get<AiSettingsStatus>(
      `${STUDIO_BASE}/ai/settings`,
    );
    return data;
  },

  async updateAiSettings(input: UpdateAiSettingsInput): Promise<AiSettingsStatus> {
    const payload: UpdateAiSettingsInput = {
      apiKey: input.apiKey.trim(),
      ...(input.model?.trim() ? { model: input.model.trim() } : {}),
      ...(input.label?.trim() ? { label: input.label.trim() } : {}),
    };
    const { data } = await axiosInstance.put<AiSettingsStatus>(
      `${STUDIO_BASE}/ai/settings`,
      payload,
    );
    return data;
  },

  async activateAiKey(keyId: number): Promise<AiSettingsStatus> {
    const { data } = await axiosInstance.post<AiSettingsStatus>(
      `${STUDIO_BASE}/ai/settings/keys/${keyId}/activate`,
    );
    return data;
  },

  async toggleAiKeyActive(
    keyId: number,
    active: boolean,
  ): Promise<AiSettingsStatus> {
    const { data } = await axiosInstance.patch<AiSettingsStatus>(
      `${STUDIO_BASE}/ai/settings/keys/${keyId}/active`,
      { active },
    );
    return data;
  },

  async deleteAiKey(keyId: number): Promise<AiSettingsStatus> {
    const { data } = await axiosInstance.delete<AiSettingsStatus>(
      `${STUDIO_BASE}/ai/settings/keys/${keyId}`,
    );
    return data;
  },

  async clearAiSettings(): Promise<AiSettingsStatus> {
    const { data } = await axiosInstance.delete<AiSettingsStatus>(
      `${STUDIO_BASE}/ai/settings`,
    );
    return data;
  },

  async generateSyllabus(
    request: GenerateSyllabusRequest,
    signal?: AbortSignal,
  ): Promise<GenerateSyllabusResponse> {
    const { data } = await axiosInstance.post<GenerateSyllabusResponse>(
      `${STUDIO_BASE}/ai/syllabus/generate`,
      request,
      {
        signal,
        timeout: 150000,
      },
    );
    return data;
  },

  async applyNewCourse(
    request: ApplySyllabusNewCourseRequest,
  ): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.post<StudioCourseSummary>(
      `${STUDIO_BASE}/ai/syllabus/apply`,
      request,
    );
    return data;
  },

  async applyExistingCourse(
    courseId: string,
    request: ApplySyllabusExistingCourseRequest,
  ): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.post<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/ai/syllabus/apply`,
      request,
    );
    return data;
  },
};
