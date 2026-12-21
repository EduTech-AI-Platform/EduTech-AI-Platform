import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { forumApi } from "../api/forum.api";
import { useForumActor } from "../hooks/useForumActor";
import type { QuestionDetailResponse } from "../types/forum.types";
import ForumDetailPage from "./ForumDetailPage";

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("../api/forum.api", () => ({
  forumApi: { getQuestionDetail: vi.fn(), getAnswersByQuestion: vi.fn(), getTags: vi.fn().mockResolvedValue([]), instructorReviewAnswer: vi.fn() },
}));
vi.mock("../hooks/useForumActor");
vi.mock("../components/ForumWorkspaceShell", () => ({
  formatRelativeTime: () => "Hôm nay",
  HOTSPOT_THRESHOLD: 10,
}));
vi.mock("../components/ForumRichTextEditor", () => ({
  ForumRichTextContent: ({ content }: { content: string }) => content,
  ForumRichTextEditor: () => null,
  hasRichTextContent: (content: string) => Boolean(content.trim()),
}));
vi.mock("../components/QuestionFormModal", () => ({ QuestionFormModal: () => null }));

function show(role: string, isLocked = false, answerAuthorRole = "TRAINEE") {
  vi.mocked(useForumActor).mockReturnValue({
    userId: 7, roles: [role], isAdmin: role === "ADMIN", isInstructorOrAdmin: role !== "TRAINEE",
  });
  const common = {
    authorId: 2, authorName: "An", authorRole: "TRAINEE", createdAt: "2026-12-01T00:00:00Z",
    editedAt: null, codeSnippet: null, voteCount: 0, votedByCurrentUser: false, reportedByCurrentUser: false,
  };
  const question: QuestionDetailResponse = {
    ...common, id: 1, title: "Giao dịch", content: "Khi nào rollback?", status: "OPEN", isLocked,
    lockedReason: null, authorEmail: null, answerCount: 1, stuckCount: 0, stuckByCurrentUser: false,
    viewCount: 1, tags: [], answers: [{
      ...common, id: 42, questionId: 1, authorRole: answerAuthorRole, content: "Khi có lỗi", isAccepted: false, isInstructorVerified: false,
      instructorWarning: "Cần kiểm tra", verifiedById: 9,
    }],
  };
  vi.mocked(forumApi.getQuestionDetail).mockResolvedValue(question);
  vi.mocked(forumApi.getAnswersByQuestion).mockResolvedValue({
    items: question.answers,
    page: 0,
    size: 5,
    totalElements: question.answers.length,
    totalPages: 1,
  });
  vi.mocked(forumApi.instructorReviewAnswer).mockResolvedValue(question.answers[0]);
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={["/forum/1"]}>
      <Routes><Route path="/forum/:id" element={<ForumDetailPage />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>);
}

it.each(["INSTRUCTOR", "ADMIN"])("lets %s update the correct answer and warns about overwriting", async role => {
  show(role);
  fireEvent.click(await screen.findByRole("button", { name: "Cảnh báo rủi ro" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/Tiếp tục sẽ ghi đè/)).toBeInTheDocument();
  const reason = dialog.getByRole("textbox");
  expect(reason).toHaveValue("Cần kiểm tra");
  fireEvent.change(reason, { target: { value: "  Thiếu ví dụ  " } });
  fireEvent.click(dialog.getByRole("button", { name: "Xác nhận gắn cảnh báo" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(forumApi.instructorReviewAnswer).toHaveBeenCalledWith(42, { action: "WARN", instructorWarning: "Thiếu ví dụ" });
});

it.each([
  ["TRAINEE", false, "TRAINEE"],
  ["INSTRUCTOR", true, "TRAINEE"],
  ["INSTRUCTOR", false, "INSTRUCTOR"],
  ["ADMIN", false, "ADMIN"],
] as const)("hides review actions for %s with locked=%s and author=%s", async (role, locked, authorRole) => {
  show(role, locked, authorRole);
  await screen.findByText("Khi có lỗi");
  expect(screen.queryByRole("button", { name: "Cảnh báo rủi ro" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Xác nhận GV" })).not.toBeInTheDocument();
});
