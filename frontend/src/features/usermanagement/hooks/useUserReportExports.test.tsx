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
  const request = { criteria: { includeDescendants: true }, kind: "DETAIL" as const };
  await act(async () => { await result.current.create.mutateAsync(request).catch(() => {}); });
  await act(async () => { await result.current.create.mutateAsync(request).catch(() => {}); });
  expect(vi.mocked(userReportApi.export).mock.calls[0][2]).toBe(vi.mocked(userReportApi.export).mock.calls[1][2]);
});
it("notifies when a previously processing job becomes ready", async () => {
  vi.mocked(userReportApi.history).mockResolvedValue([{ id: 9, state: "PROCESSING" }] as never);
  const { result } = show(); await waitFor(() => expect(result.current.history.data?.[0].state).toBe("PROCESSING"));
  vi.mocked(userReportApi.history).mockResolvedValue([{ id: 9, state: "READY" }] as never);
  await act(async () => { await result.current.history.refetch(); });
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Report #9 is ready to download."));
});
