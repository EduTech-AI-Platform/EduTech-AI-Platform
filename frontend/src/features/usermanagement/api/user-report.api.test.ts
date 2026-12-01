import { expect, it, vi } from "vitest";
import axios from "@/shared/api/axios";
import { userReportApi } from "./user-report.api";
vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));
it("sends report conditions, pagination and idempotency header without losing fields", async () => {
  vi.mocked(axios.post).mockResolvedValue({ data: {} });
  const criteria = { departmentId: 3, includeDescendants: true, setupCompleted: false, search: "khoa" };
  await userReportApi.preview(criteria, 2);
  expect(axios.post).toHaveBeenCalledWith("/users/reports/preview", criteria, { params: { page: 2, size: 20 } });
  await userReportApi.export(criteria, "DEPARTMENT", "same-request-key");
  expect(axios.post).toHaveBeenCalledWith("/users/reports/exports", { criteria, kind: "DEPARTMENT" }, { headers: { "Idempotency-Key": "same-request-key" } });
});
it("downloads through the authenticated API as a blob", async () => {
  vi.mocked(axios.get).mockResolvedValue({ data: new Blob(["file"]) });
  await userReportApi.download(12);
  expect(axios.get).toHaveBeenCalledWith("/users/reports/exports/12/download", { responseType: "blob" });
});
