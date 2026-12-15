import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { usePeerReviewAssignments } from "./usePeerReviewAssignments";
import type { ReviewAssignmentPreviewGateway } from "../types/peer_review";

function fixture() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const load = vi.fn().mockResolvedValue({ assessments: [], assignments: {}, rubrics: [] });
  const gateway = { load } as unknown as ReviewAssignmentPreviewGateway;
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, gateway, load, wrapper };
}
it("reuses loaded management data across route remounts in the same session", async () => {
  const f = fixture();
  const first = renderHook(() => usePeerReviewAssignments(f.gateway, true), { wrapper: f.wrapper });
  await waitFor(() => expect(first.result.current.options.isSuccess).toBe(true));
  first.unmount();
  const second = renderHook(() => usePeerReviewAssignments(f.gateway, true), { wrapper: f.wrapper });
  expect(second.result.current.options.data).toBeDefined();
  expect(second.result.current.options.isLoading).toBe(false);
  expect(f.load).toHaveBeenCalledTimes(1);
});
it("invalidates cached management data after changes while keeping it visible", async () => {
  const f = fixture();
  const hook = renderHook(() => usePeerReviewAssignments(f.gateway, true), { wrapper: f.wrapper });
  await waitFor(() => expect(hook.result.current.options.isSuccess).toBe(true));
  await f.client.invalidateQueries({ queryKey: ["peer-review-assignment-preview"] });
  await waitFor(() => expect(f.load).toHaveBeenCalledTimes(2));
  expect(hook.result.current.options.data).toBeDefined();
  expect(hook.result.current.options.isLoading).toBe(false);
});
it("does not reuse another login session's management data", async () => {
  const f = fixture();
  localStorage.setItem("token", "first-session");
  const first = renderHook(() => usePeerReviewAssignments(f.gateway, true), { wrapper: f.wrapper });
  await waitFor(() => expect(first.result.current.options.isSuccess).toBe(true));
  first.unmount();
  localStorage.setItem("token", "second-session");
  const second = renderHook(() => usePeerReviewAssignments(f.gateway, true), { wrapper: f.wrapper });
  expect(second.result.current.options.data).toBeUndefined();
  await waitFor(() => expect(second.result.current.options.isSuccess).toBe(true));
  expect(f.load).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(f.client.getQueryCache().getAll().map(query => query.queryKey))).not.toContain("first-session");
});
it("keeps separate preview gateways isolated", async () => {
  const f = fixture();
  const first = renderHook(() => usePeerReviewAssignments(f.gateway), { wrapper: f.wrapper });
  await waitFor(() => expect(first.result.current.options.isSuccess).toBe(true));
  first.unmount();
  const second = renderHook(() => usePeerReviewAssignments(f.gateway), { wrapper: f.wrapper });
  await waitFor(() => expect(second.result.current.options.isSuccess).toBe(true));
  expect(f.load).toHaveBeenCalledTimes(2);
});
