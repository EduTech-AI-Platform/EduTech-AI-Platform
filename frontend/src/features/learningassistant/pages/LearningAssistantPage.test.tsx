import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LearningAssistantPage from "./LearningAssistantPage";
import {
  createChatSession,
  getChatSession,
  getLatestInsights,
  listChatSessions,
  sendChatMessage,
} from "../api/learningAssistant.api";

vi.mock("../api/learningAssistant.api", () => ({
  listChatSessions: vi.fn(),
  createChatSession: vi.fn(),
  getChatSession: vi.fn(),
  sendChatMessage: vi.fn(),
  getLatestInsights: vi.fn(),
}));

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LearningAssistantPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("LearningAssistantPage", () => {
  beforeEach(() => {
    vi.mocked(listChatSessions).mockResolvedValue([
      {
        id: "sess-1",
        title: "Spring Help",
        createdAt: "2026-12-17T08:00:00Z",
        updatedAt: "2026-12-17T08:00:00Z",
      },
    ]);
    vi.mocked(createChatSession).mockResolvedValue({
      id: "sess-2",
      title: "Phiên tư vấn mới",
      createdAt: "2026-12-17T08:05:00Z",
      updatedAt: "2026-12-17T08:05:00Z",
    });
    vi.mocked(getChatSession).mockResolvedValue({
      session: {
        id: "sess-1",
        title: "Spring Help",
        createdAt: "2026-12-17T08:00:00Z",
        updatedAt: "2026-12-17T08:00:00Z",
      },
      messages: [],
    });
    vi.mocked(getLatestInsights).mockResolvedValue({
      skillGapReport: {
        envelopeId: "env-1",
        schema: "dw.skill-gap.report.v1",
        schemaVersion: 1,
        runId: "run-1",
        correlationId: "corr-1",
        producer: "dw-skill-gap",
        subjectUserId: 42,
        triggerType: "CHAT",
        idempotencyKey: "k-1",
        producedAt: "2026-12-17T08:00:00Z",
        payload: {
          mode: "OVERALL_PROFILE",
          sourceAttemptIds: ["att-1"],
          thresholds: { highBelowPercent: 50, mediumBelowPercent: 70 },
          gaps: [
            {
              skillId: 14,
              skillName: "Spring Security",
              scorePercent: 40,
              weightedScorePercent: 38.5,
              severity: "HIGH",
              recommendedLevel: "BEGINNER",
              trend: "NEW",
              questionCount: 5,
              correctCount: 2,
            },
          ],
          unmappedSignals: [],
          summary: "Cần củng cố Spring Security.",
        },
      },
      courseRecommendation: null,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("sends self-report, renders confirmation quick actions, and launches diagnostic test", async () => {
    const quickActions = [
      {
        type: "CONFIRM_DIAGNOSTIC_TEST" as const,
        label: "Làm bài test nhanh (~10 câu)",
        skills: [{ rawInput: "Spring Security", canonicalSkillId: 14, canonicalSkillName: "Spring Security" }],
        questionCount: 10,
      },
      {
        type: "DIRECT_COURSE_ADVICE" as const,
        label: "Xem gợi ý khóa học luôn",
        skills: [{ rawInput: "Spring Security", canonicalSkillId: 14, canonicalSkillName: "Spring Security" }],
      },
    ];

    let callCount = 0;
    vi.mocked(sendChatMessage).mockImplementation(async (_sid, content, action) => {
      callCount += 1;
      if (callCount === 1) {
        vi.mocked(getChatSession).mockResolvedValue({
          session: {
            id: "sess-1",
            title: "Spring Help",
            createdAt: "2026-12-17T08:00:00Z",
            updatedAt: "2026-12-17T08:00:00Z",
          },
          messages: [
            {
              id: "m1",
              role: "USER",
              content,
              metadata: null,
              createdAt: "2026-12-17T08:01:00Z",
            },
            {
              id: "m2",
              role: "ASSISTANT",
              content: "Bạn muốn làm bài test nhanh hay xem gợi ý khóa học luôn?",
              metadata: { cardType: "CONFIRM_ACTION", quickActions },
              createdAt: "2026-12-17T08:01:01Z",
            },
          ],
        });
      } else {
        vi.mocked(getChatSession).mockResolvedValue({
          session: {
            id: "sess-1",
            title: "Spring Help",
            createdAt: "2026-12-17T08:00:00Z",
            updatedAt: "2026-12-17T08:00:00Z",
          },
          messages: [
            {
              id: "m3",
              role: "ASSISTANT",
              content: "Đã chuẩn bị bài test chẩn đoán.",
              metadata: {
                cardType: "DIAGNOSTIC_SESSION",
                diagnostic: {
                  assessmentId: "00000000-0000-4000-8000-000000000105",
                  purpose: "DIAGNOSTIC",
                  questionType: "QUIZ",
                  requestedSkills: [{ rawInput: "Spring Security", canonicalSkillId: 14, canonicalSkillName: "Spring Security" }],
                  totalQuestions: 10,
                  bankQuestionCount: 7,
                  aiGeneratedQuestionCount: 3,
                  estimatedMinutes: 10,
                  launchPath: "/my-assessments/00000000-0000-4000-8000-000000000105/take",
                },
              },
              createdAt: "2026-12-17T08:02:00Z",
            },
          ],
        });
      }
      return {
        userMessage: { id: "u", role: "USER", content, metadata: action ? { quickActions: [action] } : null, createdAt: "2026-12-17T08:01:00Z" },
        assistantMessage: { id: "a", role: "ASSISTANT", content: "ok", metadata: null, createdAt: "2026-12-17T08:01:01Z" },
      };
    });

    renderPage();
    const input = await screen.findByLabelText("Nội dung tin nhắn");
    fireEvent.change(input, { target: { value: "Tôi không tự tin Spring Security" } });
    fireEvent.click(screen.getByRole("button", { name: /Gửi/i }));

    const confirmBtn = await screen.findByRole("button", { name: "Làm bài test nhanh (~10 câu)" });
    expect(screen.getByRole("button", { name: "Xem gợi ý khóa học luôn" })).toBeInTheDocument();

    fireEvent.click(confirmBtn);
    const launchLink = await screen.findByRole("link", { name: "Bắt đầu làm bài test" });
    expect(launchLink).toHaveAttribute(
      "href",
      "/my-assessments/00000000-0000-4000-8000-000000000105/take",
    );
  });

  it("switches to latest skill gap report tab using accessible tab roles", async () => {
    renderPage();
    const chatTab = await screen.findByRole("tab", { name: "Trợ lý Chat" });
    const reportTab = screen.getByRole("tab", { name: "Báo cáo kỹ năng gần nhất" });
    expect(chatTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(reportTab);
    await waitFor(() => expect(reportTab).toHaveAttribute("aria-selected", "true"));
    expect(await screen.findByText("Spring Security")).toBeInTheDocument();
    expect(screen.getByText("Gap cao")).toBeInTheDocument();
  });
});
