import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InstructorReviewsPage from "./InstructorReviewsPage";
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <div data-testid="shared-layout">{children}</div> }));
vi.mock("../../api/instructor_review_http.api", () => ({ createInstructorReviewGateway: () => ({}), loadInstructorQueue: vi.fn().mockResolvedValue([]) }));
vi.mock("./ReviewDetailPage", () => ({ ReviewDetailContent: ({ onBack, backLabel }: { onBack: () => void; backLabel: string }) => <button onClick={onBack}>{backLabel}</button> }));
function Returned() { const location = useLocation(); return <p role="status">{location.pathname}{location.search}</p>; }
function show(path: string) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/peer-reviews/instructor" element={<InstructorReviewsPage />} />
    <Route path="/peer-reviews/instructor/:assignmentId" element={<InstructorReviewsPage />} />
    <Route path="/peer-reviews/assignments" element={<Returned />} />
  </Routes></MemoryRouter></QueryClientProvider>);
}
it("uses the shared layout and returns to the selected assessment, review type and round", () => {
  const back = "/peer-reviews/assignments?assessmentId=essay&type=SELF&round=2";
  show(`/peer-reviews/instructor/review?${new URLSearchParams({ returnTo: back })}`);
  expect(screen.getByTestId("shared-layout")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back to review management" }));
  expect(screen.getByRole("status")).toHaveTextContent(back);
});
it.each(["", "?returnTo=https%3A%2F%2Fexample.com"])("uses review management as a safe fallback for a direct link %s", search => {
  show(`/peer-reviews/instructor/review${search}`);
  fireEvent.click(screen.getByRole("button", { name: "Back to review management" }));
  expect(screen.getByRole("status")).toHaveTextContent("/peer-reviews/assignments");
});
it("uses the shared layout on the instructor queue as well", async () => {
  show("/peer-reviews/instructor");
  expect(screen.getByTestId("shared-layout")).toBeInTheDocument();
  expect(await screen.findByText("No assignments in your teaching scope.")).toBeInTheDocument();
});
