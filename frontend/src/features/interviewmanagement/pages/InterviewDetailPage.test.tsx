import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoInterviewApi } from "../api/demo/interview.demo.api";
import { loadSampleData } from "../api/demo/demoSeed";
import { mutate } from "../api/demo/demoState";
import InterviewDetailPage from "./InterviewDetailPage";

async function openSampleInterview(status: string, prepare?: (id: string) => void) {
    loadSampleData();
    const all = await demoInterviewApi.listInterviews(0);
    const target = all.items.find((item) => item.status === status);
    if (!target) throw new Error(`No sample interview is ${status}`);
    prepare?.(target.id);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={[`/ai-interviews/${target.id}`]}>
                <Routes><Route path="/ai-interviews/:id" element={<InterviewDetailPage />} /></Routes>
            </MemoryRouter>
        </QueryClientProvider>,
    );
    return target;
}

describe("InterviewDetailPage review screen", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
        sessionStorage.clear();
        Element.prototype.scrollIntoView = vi.fn();
    });

    it("keeps an invited enterprise session on its frozen standard", async () => {
        await openSampleInterview("PENDING_REVIEW", (id) => mutate((state) => {
            const room = state.interviews.find((item) => item.session.id === id)!;
            Object.assign(room.session, { status: "INVITED", enterprise: true, targetLevel: "FRESHER" });
        }));
        expect(await screen.findByText(/Target Fresher/)).toBeInTheDocument();
        expect(await screen.findByText(/saved criteria stay fixed/)).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Save rubric" })).not.toBeInTheDocument();
    });

    it("blocks report retry until a legacy room has a saved rubric, then freezes it", async () => {
        await openSampleInterview("PENDING_REVIEW", (id) => mutate((state) => {
            const room = state.interviews.find((item) => item.session.id === id)!;
            room.session.status = "REPORT_FAILED";
            room.gradingRubric = undefined;
            room.reportError = "No rubric was attached";
        }));
        const retry = await screen.findByRole("button", { name: "Write the report again" }, { timeout: 4000 });
        expect(retry).toBeDisabled();
        expect(await screen.findByText(/No rubric is attached/)).toBeInTheDocument();
        const select = screen.getByLabelText("Choose an active interview rubric");
        await waitFor(() => expect(select.querySelectorAll("option").length).toBeGreaterThan(1));
        const id = select.querySelectorAll("option")[1].value;
        fireEvent.change(select, { target: { value: id } });
        fireEvent.click(screen.getByRole("button", { name: "Save rubric" }));
        await waitFor(() => expect(retry).toBeEnabled());
        expect(screen.queryByRole("button", { name: "Save rubric" })).not.toBeInTheDocument();
        expect(screen.getByText(/saved criteria stay fixed/)).toBeInTheDocument();
        const action = vi.spyOn(demoInterviewApi, "retryReport");
        fireEvent.click(retry);
        await waitFor(() => expect(action).toHaveBeenCalled());
    });

    it("shows the AI draft score, the scorecard and the decision buttons together", async () => {
        await openSampleInterview("PENDING_REVIEW");

        expect(await screen.findByText("Scorecard", undefined, { timeout: 4000 })).toBeInTheDocument();
        expect(screen.getByTestId("criterion-TECHNICAL_ACCURACY")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Approve/ })).toBeInTheDocument();
        expect(screen.getByText(/draft written by the AI/)).toBeInTheDocument();
    });

    it("shows the AI usage of the interview with its calls, tokens and cost", async () => {
        await openSampleInterview("PENDING_REVIEW");

        expect(await screen.findByText("AI usage", undefined, { timeout: 4000 })).toBeInTheDocument();
        expect(await screen.findByText("AI calls")).toBeInTheDocument();
        expect(screen.getAllByText("Report").length).toBeGreaterThan(0);
        expect(screen.getByText("Provider cost")).toBeInTheDocument();
    });

    it("jumps to the answer and highlights the quote when the reviewer clicks it", async () => {
        await openSampleInterview("PENDING_REVIEW");
        const card = await screen.findByTestId("criterion-TECHNICAL_ACCURACY", undefined, { timeout: 4000 });
        const quoteButton = within(card).getAllByRole("button")[0];

        fireEvent.click(quoteButton);

        await waitFor(() => expect(document.querySelectorAll("mark").length).toBe(1));
        expect(quoteButton).toHaveAttribute("aria-pressed", "true");
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });
});
