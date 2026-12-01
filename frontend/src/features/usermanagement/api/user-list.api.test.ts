import { beforeEach, expect, it, vi } from "vitest";
import axios from "@/shared/api/axios";
import { userApi, userManagementListApi } from "./user.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn() } }));
beforeEach(() => vi.mocked(axios.get).mockResolvedValue({ data: { content: [], totalElements: 0 } }));

it("filters on the server while preserving paging, search and the selected status", async () => {
  await userManagementListApi.getPage({ page: 2, size: 10 }, "khoa", { status: "ACTIVE" });
  const params = vi.mocked(axios.get).mock.calls[0][1]?.params as URLSearchParams;
  expect(params.get("excludedStatus")).toBe("DEACTIVATED");
  expect(params.get("status")).toBe("ACTIVE");
  expect(params.get("page")).toBe("2");
  expect(params.get("search")).toBe("khoa");
});

it("does not hide deactivated users from the general API used by other screens", async () => {
  await userApi.getPage({ page: 0 });
  const params = vi.mocked(axios.get).mock.calls[0][1]?.params as URLSearchParams;
  expect(params.has("excludedStatus")).toBe(false);
});
