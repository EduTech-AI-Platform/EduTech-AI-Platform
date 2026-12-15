import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoInterviewApi } from "../api/demo/interview.demo.api";
import { loadSampleData } from "../api/demo/demoSeed";
import InterviewDetailPage from "./InterviewDetailPage";

async function openSampleInterview(status: string) {
    loadSampleData();
    const all = await demoInterviewApi.listInterviews(0);
    const target = all.items.find((item) => item.status === status);
    if (!target) throw new Error(`No sample interview is ${status}`);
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
        localStorage.clear();
        sessionStorage.clear();
        Element.prototype.scrollIntoView = vi.fn();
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
