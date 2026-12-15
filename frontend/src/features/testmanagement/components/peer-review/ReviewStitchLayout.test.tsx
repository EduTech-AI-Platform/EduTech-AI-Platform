import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import { ReviewStitchLayout } from "./ReviewStitchLayout";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <div data-testid="application-layout">{children}</div> }));

function show(path: string, role = "STUDENT") {
  const store = configureStore({ reducer: { auth: () => ({ firstName: "Lan", lastName: "Nguyễn", role, isAuthenticated: true, roles: [role] }) } });
  render(<Provider store={store}><RoleSwitchProvider><MemoryRouter initialEntries={[path]}><ReviewStitchLayout><p>Nội dung đánh giá</p></ReviewStitchLayout></MemoryRouter></RoleSwitchProvider></Provider>);
}
describe("Stitch learner shell", () => {
  it("supports the TRAINEE role and keeps question rubric management out of learner navigation", () => {
    show("/peer-reviews/my-assignments", "TRAINEE");
    expect(screen.getByTestId("application-layout")).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Review navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Question rubrics" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Review management" })).not.toBeInTheDocument();
  });
  it("keeps preview navigation local and shows the authenticated profile", () => {
    show("/preview/assigned-reviews");
    expect(screen.queryByRole("link", { name: "Review management" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review results" })).toHaveAttribute("href", "/preview/assigned-reviews?status=SUBMITTED");
    expect(screen.getByText("Lan Nguyễn")).toBeInTheDocument();
    expect(screen.queryByText("TS. Hoàng Minh")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Rubric standards" }));
    expect(screen.getByRole("dialog", { name: "Scoring guide" })).toBeInTheDocument();
  });
  it("links live navigation to guarded application routes", () => {
    show("/peer-reviews/my-assignments/assignment-1");
    expect(screen.queryByRole("link", { name: "Review management" })).not.toBeInTheDocument();
    expect(screen.getByTestId("application-layout")).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Review navigation" })).not.toBeInTheDocument();
  });
  it("shows management only for the teacher", () => {
    show("/preview/assigned-reviews", "TEACHER");
    expect(screen.getByRole("link", { name: "Review management" })).toHaveAttribute("href", "/preview/peer-review-assignments");
    expect(screen.getByRole("link", { name: "Question rubrics" })).toHaveAttribute("href", "/preview/question-rubrics");
    expect(screen.queryByRole("link", { name: "Assigned reviews" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Student" })).not.toBeInTheDocument();
  });
  it("links teacher preview navigation to preview question rubrics", () => {
    show("/preview/assigned-reviews", "TEACHER");
    expect(screen.getByRole("link", { name: "Question rubrics" })).toHaveAttribute("href", "/preview/question-rubrics");
  });
  it("hides both review destinations from admin navigation", () => {
    show("/preview/assigned-reviews", "ADMIN");
    expect(screen.queryByRole("link", { name: "Review management" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Assigned reviews" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Teacher" })).not.toBeInTheDocument();
  });
});
