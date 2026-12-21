import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { InterviewOperations } from "./InterviewOperations";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/shared/api/axios", () => ({ default: { get } }));

it("requests an admin snapshot on demand and removes stale metrics on failure", async () => {
    get.mockResolvedValueOnce({ data: {
        sampledAt: "2026-12-10T01:02:03Z",
        metrics: { live: 13, waiting: 2, delayed: 1, report_p95: 12.5 },
        affectedModels: { GEMINI: [{ model: "flash", configured: 5, available: 0, waiting: 2 }] },
    } }).mockRejectedValueOnce(new Error());
    render(<InterviewOperations />);
    expect(get).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Load snapshot"));
    expect(await screen.findByText("12.5s")).toBeInTheDocument();
    expect(screen.getByText(/0\/5 available/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/v1/interviewer-settings/ai/operations", { timeout: 12000 });
    fireEvent.click(screen.getByText("Refresh"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Snapshot unavailable");
    expect(screen.queryByText("12.5s")).toBeNull();
});
