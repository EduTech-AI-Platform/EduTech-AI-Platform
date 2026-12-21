import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QuotaAdminPanel, QuotaSummary } from "./QuotaPanel";

const search = vi.hoisted(() => vi.fn().mockResolvedValue({
    data: { content: [{ id: 17, email: "teacher@example.com", status: "ACTIVE" }] },
}));
vi.mock("@/shared/api/axios", () => ({ default: { get: search } }));
const api = vi.hoisted(() => ({ getUserQuota: vi.fn(), updateUserQuota: vi.fn(), grantQuota: vi.fn() }));
vi.mock("../api/interview.api", () => ({ interviewApi: api }));
const quota = { dailyInterviews: 5, maxMinutes: 30, maxConcurrent: 3, usedToday: 2, additionalInterviews: 4, remainingToday: 7 };

describe("interview allowances", () => {
    it("shows usage, limits and the UTC reset", () => {
        render(<QuotaSummary quota={quota} />);
        expect(screen.getByText(/Remaining today:/)).toHaveTextContent("7");
        expect(screen.getByText(/midnight UTC/)).toBeInTheDocument();
    });
    it("loads a teacher, updates their limits and grants extra interviews", async () => {
        api.getUserQuota.mockResolvedValue(quota);
        api.updateUserQuota.mockResolvedValue(quota);
        api.grantQuota.mockResolvedValue(quota);
        const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
        render(<QueryClientProvider client={client}><QuotaAdminPanel /></QueryClientProvider>);
        const field = screen.getByLabelText("Interviewer email");
        fireEvent.change(field, { target: { value: "tea" } });
        fireEvent.change(field, { target: { value: "teacher@" } });
        expect(search).not.toHaveBeenCalled();
        fireEvent.click(await screen.findByRole("button", { name: "teacher@example.com" }, { timeout: 3000 }));
        expect(search).toHaveBeenCalledTimes(1);
        expect(await screen.findByText("teacher@example.com")).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText("Daily interviews"), { target: { value: "12" } });
        fireEvent.click(screen.getByRole("button", { name: "Save quota" }));
        await waitFor(() => expect(api.updateUserQuota).toHaveBeenCalledWith(17, { dailyInterviews: 12, maxMinutes: 30, maxConcurrent: 3 }));
        fireEvent.change(screen.getByLabelText("Additional interviews"), { target: { value: "10001" } });
        expect(screen.getByRole("button", { name: "Grant interviews" })).toBeDisabled();
        fireEvent.change(screen.getByLabelText("Additional interviews"), { target: { value: "4" } });
        fireEvent.change(screen.getByLabelText("Quota grant note"), { target: { value: "Extra practice" } });
        fireEvent.click(screen.getByRole("button", { name: "Grant interviews" }));
        await waitFor(() => expect(api.grantQuota).toHaveBeenCalledWith(17, 4, "Extra practice"));
        fireEvent.change(field, { target: { value: "new" } });
        expect(screen.queryByRole("button", { name: "Save quota" })).toBeNull();
    });
});
