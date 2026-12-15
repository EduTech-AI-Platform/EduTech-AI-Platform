import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { userReportApi } from "../api/user-report.api";
import { useUserReportExports } from "./useUserReportExports";
vi.mock("../api/user-report.api", () => ({ userReportApi: { history: vi.fn(), export: vi.fn(), download: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
beforeEach(() => { vi.clearAllMocks(); vi.mocked(userReportApi.history).mockResolvedValue([]); });
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return renderHook(() => useUserReportExports(true, "reporter"), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
it("reuses the idempotency key after a failed request", async () => {
  vi.mocked(userReportApi.export).mockRejectedValue(new Error("Disconnected"));
  const { result } = show();
  const request = { criteria: { includeDescendants: true }, kind: "DETAIL" as const, format: "XLSX" as const, excludeFields: [] as string[] };
  await act(async () => { await result.current.create.mutateAsync(request).catch(() => {}); });
  await act(async () => { await result.current.create.mutateAsync(request).catch(() => {}); });
  expect(vi.mocked(userReportApi.export).mock.calls[0][1]).toBe(vi.mocked(userReportApi.export).mock.calls[1][1]);
  await act(async () => { await result.current.create.mutateAsync({ ...request, format: "CSV" }).catch(() => {}); });
  expect(vi.mocked(userReportApi.export).mock.calls[2][1]).not.toBe(vi.mocked(userReportApi.export).mock.calls[1][1]);
  await act(async () => { await result.current.create.mutateAsync({ ...request, excludeFields: ["email"] }).catch(() => {}); });
  expect(vi.mocked(userReportApi.export).mock.calls[3][1]).not.toBe(vi.mocked(userReportApi.export).mock.calls[2][1]);
});
it("notifies when a previously processing job becomes ready", async () => {
  vi.mocked(userReportApi.history).mockResolvedValue([{ id: 9, state: "PROCESSING" }] as never);
  const { result } = show(); await waitFor(() => expect(result.current.history.data?.[0].state).toBe("PROCESSING"));
  vi.mocked(userReportApi.history).mockResolvedValue([{ id: 9, state: "READY" }] as never);
  await act(async () => { await result.current.history.refetch(); });
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Report #9 is ready to download."));
});
it("uses the selected job format in the downloaded filename", async () => {
  vi.mocked(userReportApi.download).mockResolvedValue(new Blob(["report"]));
  const createObjectURL = vi.fn(() => "blob:report");
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL: vi.fn() });
  let filename = "";
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    filename = this.download;
  });
  const { result } = show();
  await act(async () => { await result.current.download.mutateAsync({ id: 17, format: "CSV" }); });
  expect(userReportApi.download).toHaveBeenCalledWith(17, expect.any(AbortSignal));
  expect(filename).toBe("user-report-17.csv");
  expect(createObjectURL).toHaveBeenCalled();
  click.mockRestore();
  vi.unstubAllGlobals();
});
it("does not download an old actor's response after unmount", async () => {
  let finish!: (blob: Blob) => void;
  vi.mocked(userReportApi.download).mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const createObjectURL = vi.fn(() => "blob:old-actor");
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL: vi.fn() });
  const { result, unmount } = show();
  act(() => result.current.download.mutate({ id: 17, format: "CSV" }));
  await waitFor(() => expect(userReportApi.download).toHaveBeenCalled());
  unmount();
  await act(async () => { finish(new Blob(["private report"])); });
  expect(createObjectURL).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
