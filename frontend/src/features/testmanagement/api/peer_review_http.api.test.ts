import { beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import { createReviewAssignmentHttpGateway } from "./peer_review_http.api";
import http from "@/shared/api/axios";
import { assessmentApi } from "./assessment.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock("./assessment.api", () => ({ assessmentApi: { getAllForFilters: vi.fn(), getById: vi.fn() } }));
const row = (id = "assigned-1", overrides = {}) => ({
  assignmentId: id, assessmentId: "assessment-1", assessmentTitle: "Java API", reviewerId: "reviewer-1", ownerId: "owner-1",
  type: "PEER", anonymous: true, rubricId: "rubric-1", versionNumber: 2, dueAt: null,
  managementVersion: 0, configurationVersion: 0,
  progress: { status: "ASSIGNED", totalAnswers: 3, reviewedAnswers: 0 },
  criteria: [{ criterionId: "criterion-1", name: "Logic", description: "Logic đúng", maxScore: 10 }], ...overrides,
});
const managedPage = (rows = [row()]) => ({ data: { content: rows, page: 0, totalPages: 1 } });
function catalog() {
  return [{ id: "assessment-1", title: "Java API", type: "ESSAY", status: "PUBLISHED", durationMinutes: 60, maxAttempts: 1, questionCount: 1, isActive: true,
    banks: [{ bankId: "bank-1", bankName: "Java", questionCount: 1,
      questions: [{ id: "question-1", revisionNumber: 1, type: "ESSAY", difficulty: "EASY", content: "OOP?", points: 10, rubricId: "rubric-1" }] }] }];
}
function rubricVersion(overrides = {}) {
  return { rubricId: "rubric-1", versionNumber: 7, title: "Rubric Java", tenantId: 122,
    criteria: [{ criterionId: "criterion-7", name: "Logic", description: "Logic đúng", maxScore: 10 }], ...overrides };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(catalog());
  vi.mocked(assessmentApi.getById).mockResolvedValue(catalog()[0]);
  vi.mocked(http.get).mockResolvedValue(managedPage());
});
describe("Review manager HTTP adapter", () => {
  it("uses the explicit development demo binding without requiring upstream selected questions", async () => {
    vi.stubEnv("DEV", true);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", tenantId: 122, banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: rubricVersion({ rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe", versionNumber: 1 }) });
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0]).toMatchObject({ rubricBindingDemo: true, rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe", rubricVersionNumber: 1 });
    expect(http.get).toHaveBeenLastCalledWith("/v1/rubric/08136fee-b6c9-4101-bf8f-3d8beae44cbe/versions/1");
    expect(data.rubrics[0].versions[0].criteria[0].id).toBe("criterion-7");
  });
  it("never enables demo binding in production builds", async () => {
    vi.stubEnv("DEV", false);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue(managedPage([]));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricBindingDemo).toBeUndefined();
    expect(data.assessments[0].rubricId).toBeNull();
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("does not override existing snapshot with the demo binding", async () => {
    vi.stubEnv("DEV", true);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue(managedPage([row("old", { assessmentId: detail.id })]));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricId).toBeNull();
    expect(data.assessments[0].rubricBindingMessage).toContain("snapshots are not overwritten");
    expect(data.assignments[detail.id][0].rubricId).toBe("rubric-1");
  });
  it("still rejects demo rubric from a different tenant", async () => {
    vi.stubEnv("DEV", true);
    const detail = { ...catalog()[0], id: "f32237a2-6949-421e-adcb-563f7fe9a6d2", tenantId: 123, banks: [] };
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue([detail]);
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: rubricVersion({ rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe", versionNumber: 1 }) });
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricId).toBeNull();
    expect(data.assessments[0].rubricBindingMessage).toContain("same tenant");
  });
  it("loads all manager pages and maps immutable rubric/progress without pretending to know user names", async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: { content: [row()], page: 0, totalPages: 2 } }).mockResolvedValueOnce(managedPage([row("assigned-2", { progress: { status: "OVERDUE", totalAnswers: 3, reviewedAnswers: 1 } })]));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(http.get).toHaveBeenNthCalledWith(2, "/api/v1/answer-reviews/management/assignments", expect.objectContaining({ params: { page: 1, size: 100 } }));
    expect(data.assignments["assessment-1"]).toHaveLength(2);
    expect(data.assignments["assessment-1"][0].reviewer.name).toBe("reviewer-1");
    expect(data.assignments["assessment-1"][1].status).toBe("OVERDUE");
    expect(data.rubrics[0].versions[0].criteria[0].maxScore).toBe(10);
    expect(data.assessments[0].rubricVersionNumber).toBe(2);
  });
  it("loads selected questions and the single actual rubric version for a first assignment", async () => {
    const list = catalog(); list[0].banks[0].questions = [];
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(list);
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: { totalElements: 1, content: [rubricVersion()] } });
    const data = await createReviewAssignmentHttpGateway().load();
    expect(assessmentApi.getById).toHaveBeenCalledWith("assessment-1");
    expect(http.get).toHaveBeenLastCalledWith("/v1/rubric/rubric-1/versions", { params: { page: 0, size: 2, sort: "versionNumber,desc" } });
    expect(data.assessments[0]).toMatchObject({ rubricId: "rubric-1", rubricVersionNumber: 7 });
    expect(data.rubrics[0]).toMatchObject({ name: "Rubric Java", versions: [{ number: 7, criteria: [{ id: "criterion-7", name: "Logic", maxScore: 10 }] }] });
  });
  it("does not choose latest when multiple rubric versions exist", async () => {
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: { totalElements: 2, content: [rubricVersion(), rubricVersion({ versionNumber: 6 })] } });
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricVersionNumber).toBeNull();
    expect(data.assessments[0].rubricBindingMessage).toContain("latest version is not selected automatically");
  });
  it("reports missing question rubric separately without loading any version", async () => {
    const detail = catalog()[0]; detail.banks[0].questions[0].rubricId = "";
    vi.mocked(assessmentApi.getById).mockResolvedValue(detail);
    vi.mocked(http.get).mockResolvedValue(managedPage([]));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricBindingMessage).toContain("no linked rubric");
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("keeps existing management visible when detail loading is denied", async () => {
    vi.mocked(assessmentApi.getById).mockRejectedValue(new Error("Forbidden"));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricBindingMessage).toContain("Forbidden");
    expect(data.assessments[0].rubricId).toBeNull();
    expect(data.assignments["assessment-1"]).toHaveLength(1);
  });
  it("does not substitute a rubric snapshot after a rubric API failure", async () => {
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockRejectedValueOnce(new Error("Rubric unavailable"));
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricBindingMessage).toContain("Rubric unavailable");
    expect(data.assessments[0].rubricId).toBeNull();
  });
  it("rejects a rubric version from a different assessment tenant", async () => {
    vi.mocked(assessmentApi.getById).mockResolvedValue({ ...catalog()[0], tenantId: 122 });
    vi.mocked(http.get).mockResolvedValueOnce(managedPage([])).mockResolvedValueOnce({ data: { totalElements: 1, content: [rubricVersion({ tenantId: 123 })] } });
    const data = await createReviewAssignmentHttpGateway().load();
    expect(data.assessments[0].rubricBindingMessage).toContain("tenant");
    expect(data.assessments[0].rubricId).toBeNull();
  });
  it("blocks a binding that conflicts with the assessment question rubric", async () => {
    const data = catalog(); data[0].banks[0].questions[0].rubricId = "other-rubric";
    vi.mocked(assessmentApi.getAllForFilters).mockResolvedValue(data);
    vi.mocked(assessmentApi.getById).mockResolvedValue(data[0]);
    expect((await createReviewAssignmentHttpGateway().load()).assessments[0].rubricId).toBeNull();
  });
  it("sends the common deadline with configuration version and reloads both assignments", async () => {
    vi.mocked(http.patch).mockResolvedValue({ data: { managementVersion: 1 } });
    vi.mocked(http.get).mockResolvedValue(managedPage([row("assigned-1", { configurationVersion: 1 }), row("assigned-2", { configurationVersion: 1 })]));
    const updated = await createReviewAssignmentHttpGateway().updateDeadline({ assessmentId: "assessment-1", type: "PEER", expectedVersion: 0, dueAt: null });
    expect(http.patch).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assessments/assessment-1/assignments", { expectedVersion: 0, dueAt: null }, { baseURL: "/grading-api", params: { type: "PEER" } });
    expect(updated).toHaveLength(2);
    expect(updated.every(item => item.configurationVersion === 1)).toBe(true);
  });
  it("cancels the selected type with expectedVersion and reads history after HTTP 204", async () => {
    vi.mocked(http.delete).mockResolvedValue({ status: 204 });
    vi.mocked(http.get).mockResolvedValue(managedPage([row("assigned-1", { progress: { status: "CANCELLED", totalAnswers: 3, reviewedAnswers: 3 }, configurationVersion: 1 })]));
    const updated = await createReviewAssignmentHttpGateway().cancel("assessment-1", "PEER", 0);
    expect(http.delete).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assessments/assessment-1/assignments", { baseURL: "/grading-api", params: { type: "PEER", expectedVersion: 0 } });
    expect(updated[0]).toMatchObject({ status: "CANCELLED", reviewedAnswers: 3 });
  });
  it("creates through POST and reloads manager rows without fabricating excluded learners", async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { createdCount: 2, reusedCount: 0 } });
    const result = await createReviewAssignmentHttpGateway().allocate({ assessmentId: "assessment-1", type: "SELF", rubricId: "rubric-1", versionNumber: 2, dueAt: null, anonymous: true });
    expect(http.post).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assignments", { assessmentId: "assessment-1", rubricId: "rubric-1", versionNumber: 2, dueAt: null, anonymous: false }, { baseURL: "/grading-api", params: { type: "SELF" } });
    expect(result.excludedLearnersKnown).toBe(false);
  });
  it("surfaces server errors and never substitutes demo data or retries writes", async () => {
    const error = new AxiosError("request failed");
    error.response = { status: 409, data: { message: "Configuration changed" } } as typeof error.response;
    vi.mocked(http.patch).mockRejectedValue(error);
    await expect(createReviewAssignmentHttpGateway().updateDeadline({ assessmentId: "assessment-1", type: "PEER", expectedVersion: 0, dueAt: null })).rejects.toThrow("Configuration changed");
    expect(http.patch).toHaveBeenCalledTimes(1);
    expect(http.get).not.toHaveBeenCalled();
    vi.mocked(http.get).mockRejectedValue(new Error("API unavailable"));
    await expect(createReviewAssignmentHttpGateway().load()).rejects.toThrow("API unavailable");
  });
  it("tells the user when a committed write cannot be refreshed", async () => {
    vi.mocked(http.patch).mockResolvedValue({ data: {} });
    vi.mocked(http.get).mockRejectedValue(new Error("offline"));
    await expect(createReviewAssignmentHttpGateway().updateDeadline({ assessmentId: "assessment-1", type: "PEER", expectedVersion: 0, dueAt: null })).rejects.toThrow("The backend accepted the operation");
    expect(http.patch).toHaveBeenCalledTimes(1);
  });
});
