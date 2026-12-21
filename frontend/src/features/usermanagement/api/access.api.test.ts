import { beforeEach, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import { userRoleAssignmentApi } from "./access.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), put: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(axiosInstance.get).mockResolvedValue({ data: { content: [], totalPages: 0, totalElements: 0 } });
});

it("sends the trimmed user search with server-side pagination for role assignment options", async () => {
  await userRoleAssignmentApi.getUsers({ page: 0, size: 25, sort: "email,asc" }, "  alex@example.test  ");
  const [, config] = vi.mocked(axiosInstance.get).mock.calls[0];
  const params = config?.params as URLSearchParams;

  expect(axiosInstance.get).toHaveBeenCalledWith("/users", { params: expect.any(URLSearchParams) });
  expect(params.get("search")).toBe("alex@example.test");
  expect(params.get("page")).toBe("0");
  expect(params.get("size")).toBe("25");
  expect(params.getAll("sort")).toEqual(["email,asc"]);
});
