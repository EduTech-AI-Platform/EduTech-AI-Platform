import type { InterviewTargetLevel } from "../../utils/interview_target_levels";
import { levelErrors, type RubricLevel } from "../../utils/rubric_levels";

/** Chấm bài (câu hỏi tự luận/code) hoặc chấm phỏng vấn; chỉ chọn lúc tạo. */
export type RubricKind = "ASSESSMENT" | "INTERVIEW";
export const kindLabel = (kind?: RubricKind) => kind === "INTERVIEW" ? "Interview" : "Grading";
export interface Criterion { targetLevel?: InterviewTargetLevel | null; id: string; name: string; description: string; points: string; levels?: RubricLevel[] }
export interface RubricVersion { number: number; title: string; description: string; date: string; author: string; authorId?: number; criteria: Criterion[]; kind?: RubricKind }
export interface PreviewRubric { departmentId?: number; publishedVersion?: number; id: string; shared: boolean; archived: boolean; owner: string; versions: RubricVersion[]; usage: { question: string; assessment: string; version: number; questionId?: string }[];
  /** Số câu hỏi có revision hiện hành dùng rubric; undefined khi chưa tải được. */
  usageCount?: number;
  /** Mặc định ASSESSMENT (dữ liệu cũ không có loại). */
  kind?: RubricKind }
export const PREVIEW_STORAGE = "fams-rubric-ui-preview-v1";
/** "1 criterion" / "3 criteria". */
export const criteriaLabel = (count: number) => `${count} ${count === 1 ? "criterion" : "criteria"}`;
/** Màu riêng cho từng tiêu chí trong thanh phân bổ điểm (tối đa 5 tiêu chí khi sinh bằng AI; lặp lại sau đó). */
export const CRITERION_COLOURS = ["#1e40af", "#0891b2", "#d97706", "#059669", "#db2777", "#64748b"];
export const criterionColour = (index: number) => CRITERION_COLOURS[index % CRITERION_COLOURS.length];
export const points = (criteria: Criterion[]) => criteria.reduce((total, item) => total + Math.round((Number(item.points) || 0) * 100), 0) / 100;
/** Lỗi của một tiêu chí (không gồm tổng điểm của rubric). */
export function criterionProblems(item: Criterion): string[] {
  const problems: string[] = [];
  if (!item.name.trim()) problems.push("enter a name.");
  if (!/^\d+(?:\.\d{1,2})?$/.test(item.points) || Number(item.points) <= 0 || Number(item.points) > 10)
    problems.push("points must be greater than 0, at most 10, with up to two decimal places.");
  else problems.push(...levelErrors(item.levels ?? [], Number(item.points)));
  return problems;
}
export function criterionErrors(criteria: Criterion[]): string[] {
  const errors: string[] = [];
  if (!criteria.length) errors.push("Add at least one criterion.");
  criteria.forEach((item, index) => criterionProblems(item).forEach(message => errors.push(`Criterion ${index + 1}: ${message}`)));
  if (points(criteria) !== 10) errors.push("Maximum points must total exactly 10.");
  return errors;
}
export const baseCriteria = (): Criterion[] => [
  { id: crypto.randomUUID(), name: "Technical correctness", description: "Uses accurate concepts and proposes a technically sound solution.", points: "5" },
  { id: crypto.randomUUID(), name: "Reasoning and examples", description: "Explains decisions with relevant examples and trade-offs.", points: "3" },
  { id: crypto.randomUUID(), name: "Clarity and organization", description: "Uses clear terminology and a well-structured explanation.", points: "2" },
];
export function sampleRubrics(): PreviewRubric[] {
  const names = ["Java OOP Essay Rubric", "Algorithm Design Rubric", "REST API Implementation Rubric", "Database Design Rubric", "Secure Coding Rubric", "Microservices Architecture Rubric", "System Modeling Rubric", "CI/CD Pipeline Rubric"];
  return names.map((title, index) => {
    const criteria = baseCriteria();
    if (index === 1) { criteria[0].name = "Algorithm correctness"; criteria[1].name = "Complexity analysis"; }
    if (index === 2) { criteria[0].name = "API behavior and correctness"; criteria[1].name = "Error handling and validation"; }
    const latest: RubricVersion = { number: index === 0 ? 3 : 1, title, description: index === 0 ? "Evaluates encapsulation, inheritance, polymorphism and clear technical reasoning in Java essay responses." : "Reusable grading guidance for technical understanding, reasoning and clear communication.", date: "2026-10-30", author: index % 2 ? "Sarah Jenkins" : "Robert Nguyen", criteria };
    return { id: `sample-${index + 1}`, owner: index % 2 ? "colleague" : "me", shared: index % 2 === 1, archived: index === 7, versions: index === 0 ? [latest, { ...latest, number: 2, date: "2026-10-20", criteria: criteria.map((item, i) => ({ ...item, points: ["4", "4", "2"][i] })) }, { ...latest, number: 1, date: "2026-10-10" }] : [latest], usage: index === 0 ? [{ question: "Explain encapsulation in Java", assessment: "Java Fundamentals", version: 2 }, { question: "Compare inheritance and composition", assessment: "OOP Design Assessment", version: 3 }] : [] };
  });
}
export function loadPreviewRubrics(): PreviewRubric[] {
  try { const saved = sessionStorage.getItem(PREVIEW_STORAGE); if (saved) return JSON.parse(saved); } catch { /* Session storage is optional for this UI preview. */ }
  return sampleRubrics();
}
export function sampleCriteria(count: number): Criterion[] {
  const names = ["Technical correctness", "Reasoning and examples", "Clarity and organization", "Edge cases and robustness", "Maintainability"];
  const descriptions = ["Check that the response meets the stated objective and uses accurate concepts.", "Look for relevant evidence, examples and justified decisions.", "Assess terminology, readability and the structure of the response.", "Assess boundary conditions, failure handling and validation.", "Assess separation of concerns and the ease of extending the solution."];
  const allocations = count === 3 ? [5, 3, 2] : count === 4 ? [4, 3, 2, 1] : [3, 2, 2, 2, 1];
  return names.slice(0, count).map((name, index) => ({ id: crypto.randomUUID(), name, description: descriptions[index], points: String(allocations[index]) }));
}
