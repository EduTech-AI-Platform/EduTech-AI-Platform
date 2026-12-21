import { expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { assessmentApi } from "./assessment.api";
vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn() } }));
it("keeps the submitted-attempt filter on every catalog page", async () => {
  vi.mocked(http.get).mockResolvedValueOnce({ data: { content: [{ id: "a" }], totalPages: 2 } })
    .mockResolvedValueOnce({ data: { content: [{ id: "b" }], totalPages: 2 } });
  const rows = await assessmentApi.getAllForFilters({ hasSubmittedAttempts: true });
  expect(rows.map(item => item.id)).toEqual(["a", "b"]);
  expect(http.get).toHaveBeenNthCalledWith(1, "/v1/assessment", { params: expect.objectContaining({ page: 0, hasSubmittedAttempts: true }) });
  expect(http.get).toHaveBeenNthCalledWith(2, "/v1/assessment", { params: expect.objectContaining({ page: 1, hasSubmittedAttempts: true }) });
});
