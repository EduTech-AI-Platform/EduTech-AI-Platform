import { expect, it, vi } from "vitest";
import axios from "@/shared/api/axios";
import { userReportApi } from "./user-report.api";
vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));
it("routes account preview, summary and export by report code without losing conditions", async () => {
  vi.mocked(axios.post).mockResolvedValue({ data: {} });
  const criteria = { departmentId: 3, includeDescendants: true, setupCompleted: false, search: "khoa" };
  await userReportApi.preview("USER_ACCOUNT_OVERVIEW", criteria, 2);
  expect(axios.post).toHaveBeenCalledWith("/users/reports/USER_ACCOUNT_OVERVIEW/preview", criteria, { params: { page: 2, size: 20 } });
  await userReportApi.summary("USER_ONBOARDING_OVERVIEW", criteria);
  expect(axios.post).toHaveBeenCalledWith("/users/reports/USER_ONBOARDING_OVERVIEW/summary", criteria, undefined);
  const request = { criteria, kind: "DEPARTMENT" as const, format: "CSV" as const, excludeFields: ["roles"] };
  await userReportApi.export(request, "same-request-key", "USER_ONBOARDING_OVERVIEW");
  expect(axios.post).toHaveBeenCalledWith("/users/reports/USER_ONBOARDING_OVERVIEW/exports",
    { criteria, kind: "DEPARTMENT", format: "CSV", excludeFields: ["roles"] },
    { headers: { "Idempotency-Key": "same-request-key" } });
});
it("downloads through the authenticated API as a blob", async () => {
  vi.mocked(axios.get).mockResolvedValue({ data: new Blob(["file"]) });
  await userReportApi.download(12);
  expect(axios.get).toHaveBeenCalledWith("/users/reports/exports/12/download", { responseType: "blob" });
});
