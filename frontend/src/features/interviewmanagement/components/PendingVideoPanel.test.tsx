import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PendingVideoPanel } from "./PendingVideoPanel";

const api = vi.hoisted(() => ({ pendingVideo: vi.fn(), reconcileVideo: vi.fn() }));
vi.mock("../api/interview.api", () => ({ interviewApi: api }));

describe("pending video reconciliation", () => {
    it("loads on request and requires verified seconds and an audit note", async () => {
        api.pendingVideo.mockResolvedValueOnce([{ lease_id: "lease-1", session_id: "session-1", owner_key: "user-5", issued_at: "2026-12-10T09:00:00Z", ends_at: "2026-12-10T09:30:00Z" }]).mockResolvedValue([]);
        api.reconcileVideo.mockResolvedValue(undefined);
        const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
        render(<QueryClientProvider client={client}><PendingVideoPanel /></QueryClientProvider>);
        expect(api.pendingVideo).not.toHaveBeenCalled();
        expect(screen.getByText(/Enter zero only/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Load pending video" }));
        expect(await screen.findByText(/session-1/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText("Billed seconds"), { target: { value: "0" } });
        expect(screen.getByRole("button", { name: "Reconcile" })).toBeDisabled();
        fireEvent.change(screen.getByLabelText("Audit note"), { target: { value: "Provider confirms no usage" } });
        fireEvent.click(screen.getByRole("button", { name: "Reconcile" }));
        await waitFor(() => expect(api.reconcileVideo).toHaveBeenCalledWith("lease-1", 0, "Provider confirms no usage"));
        expect(await screen.findByText("No pending video reservations.")).toBeInTheDocument();
    });
    it("shows failure and keeps the reservation for retry", async () => {
        api.pendingVideo.mockReset().mockResolvedValue([{ lease_id: "lease-2", session_id: "session-2", owner_key: "user-5", issued_at: "2026-12-10T09:00:00Z", ends_at: "2026-12-10T09:30:00Z" }]);
        api.reconcileVideo.mockReset().mockRejectedValue(new Error("Too early"));
        const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
        render(<QueryClientProvider client={client}><PendingVideoPanel /></QueryClientProvider>);
        fireEvent.click(screen.getByRole("button", { name: "Load pending video" }));
        await screen.findByText(/session-2/);
        fireEvent.change(screen.getByLabelText("Billed seconds"), { target: { value: "120" } });
        fireEvent.change(screen.getByLabelText("Audit note"), { target: { value: "Checked dashboard" } });
        fireEvent.click(screen.getByRole("button", { name: "Reconcile" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Reconciliation failed");
        expect(screen.getByText(/session-2/)).toBeInTheDocument();
    });
});
