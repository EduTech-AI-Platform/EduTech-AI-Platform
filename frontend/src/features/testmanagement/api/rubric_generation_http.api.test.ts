import { beforeEach, describe, expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { generateRubricCriteria } from "./rubric_generation_http.api";
vi.mock("@/shared/api/axios", () => ({ default: { post: vi.fn() } }));
const input = { questionTitle: "Java", questionContent: "What is Java?", questionType: "ESSAY" as const, criterionCount: 3, additionalInstructions: "Emphasize JVM" };
const valid = [
  { name: "Java fundamentals", description: "Explain core concepts", maxScore: 5 },
  { name: "JVM execution", description: "Explain bytecode", maxScore: 3 },
  { name: "Examples", description: "Use relevant examples", maxScore: 2 },
];
beforeEach(() => vi.clearAllMocks());
describe("Gemini rubric generation gateway", () => {
  it("sends question count and instructions through Grading and maps real proposal criteria", async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { criteria: valid } });
    const criteria = await generateRubricCriteria(input);
    expect(http.post).toHaveBeenCalledWith("/api/v1/rubric-proposals", input, { baseURL: "/grading-api", timeout: 50000 });
    expect(criteria.map(item => item.points)).toEqual(["5", "3", "2"]);
    expect(criteria[0]).toMatchObject({ name: "Java fundamentals", description: "Explain core concepts" });
    expect(criteria[0].id).toBeTruthy();
  });
  it.each([
    valid.slice(1),
    [{ ...valid[0], maxScore: 4 }, ...valid.slice(1)],
    [{ ...valid[0], maxScore: 5.001 }, ...valid.slice(1)],
    [{ ...valid[0], description: "" }, ...valid.slice(1)],
    [{ ...valid[0], name: "Examples" }, ...valid.slice(1)],
  ])("rejects incomplete or invalid AI proposals rather than using sample criteria", async (...items) => {
    vi.mocked(http.post).mockResolvedValue({ data: { criteria: items } });
    await expect(generateRubricCriteria(input)).rejects.toThrow(/rubric/);
  });
  it("returns a clear permission message and never substitutes fake criteria", async () => {
    vi.mocked(http.post).mockRejectedValue({ isAxiosError: true, response: { status: 403, data: {} } });
    await expect(generateRubricCriteria(input)).rejects.toThrow("Instructor permission is required");
  });
});
