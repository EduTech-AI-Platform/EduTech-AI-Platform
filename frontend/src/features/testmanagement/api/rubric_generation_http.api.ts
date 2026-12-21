import http from "@/shared/api/axios";
import { criterionErrors, type Criterion } from "../pages/rubric-management/rubric-preview.data";
import type { RubricGenerationInput } from "../pages/question-rubric/question-rubric-preview.data";
import axios from "axios";

export async function generateRubricCriteria(input: RubricGenerationInput): Promise<Criterion[]> {
  try {
    const response = await http.post<{ criteria: { name: string; description: string; maxScore: number }[] }>(
      "/api/v1/rubric-proposals", input,
      { baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api", timeout: 50000 },
    );
    const items = response.data?.criteria;
    if (!Array.isArray(items) || items.length !== input.criterionCount || items.some(item =>
      !item || typeof item.name !== "string" || !item.name.trim() || item.name.length > 255 ||
      typeof item.description !== "string" || !item.description.trim() || item.description.length > 2000 ||
      typeof item.maxScore !== "number" || !Number.isFinite(item.maxScore))) {
      throw new Error("AI returned an incomplete rubric. Retry or create the criteria manually.");
    }
    const criteria = items.map(item => ({ id: crypto.randomUUID(), name: item.name, description: item.description, points: String(item.maxScore) }));
    if (criterionErrors(criteria).length || new Set(criteria.map(item => item.name.trim().toLowerCase())).size !== criteria.length)
      throw new Error("AI returned invalid rubric points. Retry or create the criteria manually.");
    return criteria;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 401) throw new Error("Your session expired. Sign in again to generate a rubric.");
      if (error.response?.status === 403) {
        const serverMessage = error.response.data?.message;
        throw new Error(typeof serverMessage === "string" && serverMessage.trim()
          ? serverMessage
          : "Instructor permission is required to generate rubric criteria.");
      }
      if (error.code === "ECONNABORTED") throw new Error("Rubric generation timed out. Retry or create the criteria manually.");
      throw new Error(error.response?.data?.message || "Unable to generate rubric criteria. Check grading-service and retry.");
    }
    throw error instanceof Error ? error : new Error("Unable to generate rubric criteria.");
  }
}
