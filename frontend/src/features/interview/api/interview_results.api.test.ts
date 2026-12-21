import { beforeEach, expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { createInterviewResultsGateway } from "./interview_results.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));
const gateway = createInterviewResultsGateway();
const request = { criteria: {}, kind: "DETAIL" as const, format: "CSV" as const, fields: [] };
beforeEach(() => { vi.clearAllMocks(); });

it("pages the preview and downloads a file", async () => {
  vi.mocked(http.post).mockResolvedValue({ data: "result" });
  await gateway.preview({ rank: "Proficient" }, 2);
  expect(http.post).toHaveBeenCalledWith("/v1/interviews/reports/results/preview", { rank: "Proficient" }, { params: { page: 2, size: 20 }, signal: undefined });
  expect(await gateway.download(request)).toBe("result");
  expect(http.post).toHaveBeenLastCalledWith("/v1/interviews/reports/results/export", request, { responseType: "blob" });
});

it("reads the server's message out of a failed download", async () => {
  const body = { text: async () => JSON.stringify({ message: "Export is unavailable. Try again later." }) };
  vi.mocked(http.post).mockRejectedValue({ response: { data: Object.assign(new Blob(), body) } });
  await expect(gateway.download(request)).rejects.toThrow("Export is unavailable. Try again later.");
});
