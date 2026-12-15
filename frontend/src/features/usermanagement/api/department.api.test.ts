import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import { departmentApi } from "./department.api";

vi.mock("@/shared/api/axios", () => ({ default: { post: vi.fn() } }));

describe("department location import", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends the selected location independently of the spreadsheet contents", async () => {
    const file = new File(["Location\nOTHER"], "departments.csv");
    const result = { successCount: 0, failureCount: 1, errors: [] };
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: result });

    expect(await departmentApi.importToLocation(file, 42)).toEqual(result);
    const [url, body, config] = vi.mocked(axiosInstance.post).mock.calls[0];
    expect(url).toBe("/departments/import");
    expect((body as FormData).get("file")).toBe(file);
    expect(config?.params).toEqual({ locationId: 42 });
  });
});
