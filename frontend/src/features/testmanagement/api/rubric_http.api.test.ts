import { beforeEach, describe, expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/shared/api/axios", () => ({ default: http }));

import { createRubricHttpGateway, mapRubricFromApi } from "./rubric_http.api";
import { extractQuestionRubricError, mapCriteriaToApi as mapQuestionCriteriaToApi, mapCriteriaToUi as mapQuestionCriteriaToUi } from "./question_rubric_http.api";

const levels = [
  { levelId: "l-2", displayOrder: 2, label: "Strong", minScore: 2, maxScore: 5, description: null },
  { levelId: "l-1", displayOrder: 1, label: "Weak", minScore: 0, maxScore: 1.99, description: "Missing ideas" },
];
const versionDto = { id: "v-1", rubricId: "r-1", versionNumber: 1, title: "Essay", description: "", createdAt: "2026-12-01T00:00:00Z", createdBy: 7,
  criteria: [{ criterionId: "c-1", displayOrder: 1, name: "Content", description: "", maxScore: 5, levels }, { criterionId: "c-2", displayOrder: 2, name: "Style", description: "", maxScore: 5 }] };

beforeEach(() => { http.get.mockReset(); http.post.mockReset(); http.put.mockReset(); });

describe("rubric http gateway", () => {
  it("maps levels and archived status from the API", () => {
    const rubric = mapRubricFromApi({ id: "r-1", title: "Essay", status: "ARCHIVED" }, [versionDto]);
    expect(rubric.archived).toBe(true);
    expect(rubric.versions[0].criteria[0].levels?.map(item => item.label)).toEqual(["Weak", "Strong"]);
    expect(rubric.versions[0].criteria[1].levels).toEqual([]);
  });

  it("sends levels with numeric scores when saving", async () => {
    http.post.mockResolvedValue({ data: { id: "r-1" } });
    http.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith("/versions") ? { content: [versionDto] } : { id: "r-1", title: "Essay" } }));
    await createRubricHttpGateway().save(undefined, { title: "Essay", description: "", criteria: [
      { id: "a", name: "Content", description: "", points: "5", levels: [{ label: "Weak", minScore: 0, maxScore: 1.99, description: "" }, { label: "Strong", minScore: 2, maxScore: 5, description: "Clear" }] },
      { id: "b", name: "Style", description: "", points: "5" }] });
    const body = http.post.mock.calls[0][1];
    expect(body.criteria[0].levels).toEqual([{ label: "Weak", minScore: 0, maxScore: 1.99, description: "" }, { label: "Strong", minScore: 2, maxScore: 5, description: "Clear" }]);
    expect(body.criteria[1].levels).toEqual([]);
  });

  it("archives, restores and loads usage through the API", async () => {
    http.post.mockResolvedValue({ data: { id: "r-1" } });
    http.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith("/usage")
      ? { content: [{ questionId: "q-12345678-x", bankId: "b-1", bankName: "Java", type: "ESSAY", status: "ACTIVE", revisionNumber: 3 }] }
      : url.endsWith("/versions") ? { content: [versionDto] } : { id: "r-1", title: "Essay", status: "ARCHIVED" } }));
    const gateway = createRubricHttpGateway();
    expect(gateway.supportsArchive).toBe(true);
    const archived = await gateway.archive(mapRubricFromApi({ id: "r-1", title: "Essay" }, [versionDto]));
    expect(http.post).toHaveBeenCalledWith("/v1/rubric/r-1/archive", undefined, expect.anything());
    expect(archived.archived).toBe(true);
    await gateway.restore(archived);
    expect(http.post).toHaveBeenCalledWith("/v1/rubric/r-1/restore", undefined, expect.anything());
    expect(await gateway.usage("r-1")).toEqual([{ question: "Essay question q-123456", assessment: "Java", version: 3, questionId: "q-12345678-x" }]);
  });

  it("loads usage counts for the whole list in one request", async () => {
    http.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith("/usage-counts") ? { "r-1": 3 }
      : url.endsWith("/versions") ? { content: [versionDto] } : { content: [{ id: "r-1", title: "Essay" }, { id: "r-2", title: "Other" }] } }));
    const rubrics = await createRubricHttpGateway().list();
    expect(rubrics.map(item => item.usageCount)).toEqual([3, 0]);
    const calls = http.get.mock.calls.filter(([url]) => String(url).endsWith("/usage-counts"));
    expect(calls).toHaveLength(1);
    expect(calls[0][1].params.ids).toBe("r-1,r-2");
  });

  it("names a usage row by the question's own title when it has one", async () => {
    http.get.mockResolvedValue({ data: { content: [{ questionId: "q-1", bankName: "Java", type: "ESSAY", revisionNumber: 2, title: "Inheritance" }] } });
    expect(await createRubricHttpGateway().usage!("r-1")).toEqual([{ question: "Inheritance", assessment: "Java", version: 2, questionId: "q-1" }]);
  });
});

describe("question rubric mapping", () => {
  it("keeps levels unchanged through the essay question form", () => {
    const ui = mapQuestionCriteriaToUi(versionDto.criteria);
    const api = mapQuestionCriteriaToApi(ui);
    expect(api[0].levels).toEqual([{ label: "Weak", minScore: 0, maxScore: 1.99, description: "Missing ideas" }, { label: "Strong", minScore: 2, maxScore: 5, description: "" }]);
    expect(api[1].levels).toEqual([]);
  });
});

describe("question rubric errors", () => {
  it("names the criterion whose levels the server rejected", () => {
    const error = { response: { data: { errors: { "rubricCriteria[1].levels": ["Level ranges must not overlap"] } } } };
    expect(extractQuestionRubricError(error)).toBe("Criterion 2 performance levels: Level ranges must not overlap. Update the levels in Rubric management.");
  });
});


it("round-trips criterion targets without changing numeric bands or inventing legacy levels", async () => {
  const targeted = { ...versionDto, criteria: versionDto.criteria.map(item => ({ ...item, targetLevel: "TEAM_LEAD" as const })) };
  const rubric = mapRubricFromApi({ id: "r-1", title: "Interview", kind: "INTERVIEW" }, [targeted]);
  expect(rubric.versions[0].criteria[0].targetLevel).toBe("TEAM_LEAD");
  expect(mapRubricFromApi({ id: "legacy", title: "Old" }, [versionDto]).versions[0].criteria[0].targetLevel).toBeUndefined();
  http.put.mockResolvedValue({ data: { id: "r-1" } });
  http.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith("/versions") ? { content: [targeted] } : { id: "r-1", title: "Interview", kind: "INTERVIEW" } }));
  await createRubricHttpGateway().save(rubric, rubric.versions[0]);
  expect(http.put.mock.calls[0][1].criteria[0].targetLevel).toBe("TEAM_LEAD");
  expect(http.put.mock.calls[0][1].criteria[0].levels[0].label).toBe("Weak");
});


it("loads a focused rubric and its history without requesting the entire catalog", async () => {
  http.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith("/versions") ? { content: [versionDto] } : { id: "r-1", title: "Interview", kind: "INTERVIEW" } }));
  const result = await createRubricHttpGateway().get!("r-1");
  expect(result.id).toBe("r-1");
  expect(http.get.mock.calls.map(([url]) => url)).toEqual(["/v1/rubric/r-1", "/v1/rubric/r-1/versions"]);
});
