import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttemptSkillInsightsCard } from "./AttemptSkillInsightsCard";
import { getAttemptInsights } from "../api/learningAssistant.api";

vi.mock("../api/learningAssistant.api", () => ({
  getAttemptInsights: vi.fn(),
}));

const renderCard = (attemptId: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AttemptSkillInsightsCard attemptId={attemptId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("AttemptSkillInsightsCard", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders skill gaps, course recommendations, and assistant link", async () => {
    vi.mocked(getAttemptInsights).mockResolvedValue({
      attemptId: "att-1",
      skillGapReport: {
        envelopeId: "env-1",
        schema: "dw.skill-gap.report.v1",
        schemaVersion: 1,
        runId: "run-1",
        correlationId: "corr-1",
        producer: "dw-skill-gap",
        subjectUserId: 42,
        triggerType: "EVENT",
        idempotencyKey: "k-1",
        producedAt: "2026-12-17T08:00:00Z",
        payload: {
          mode: "EXAM_ATTEMPT",
          primaryAttemptId: "att-1",
          sourceAttemptIds: ["att-1"],
          thresholds: { highBelowPercent: 50, mediumBelowPercent: 70 },
          gaps: [
            {
              skillId: 14,
              skillName: "Spring Security",
              scorePercent: 30,
              weightedScorePercent: 30,
              severity: "HIGH",
              recommendedLevel: "BEGINNER",
              trend: "NEW",
              questionCount: 5,
              correctCount: 1,
            },
          ],
          unmappedSignals: [],
        },
      },
      courseRecommendation: {
        envelopeId: "env-2",
        schema: "dw.course.recommendation.v1",
        schemaVersion: 1,
        runId: "run-1",
        correlationId: "corr-1",
        producer: "dw-course-advisor",
        subjectUserId: 42,
        triggerType: "EVENT",
        idempotencyKey: "k-2",
        producedAt: "2026-12-17T08:00:02Z",
        payload: {
          basedOnReportArtifactId: "art-1",
          recommendations: [
            {
              priorityRank: 1,
              courseId: 208,
              title: "Spring Security Foundations",
              level: "BEGINNER",
              category: "Backend",
              price: 0,
              isFree: true,
              enrollmentStatus: "IN_PROGRESS",
              actionLabel: "CONTINUE_LEARNING",
              matchedGaps: [{ skillId: 14, skillName: "Spring Security", severity: "HIGH" }],
              reasonCodes: ["HIGH_SEVERITY_GAP"],
            },
          ],
          uncoveredGaps: [],
          excludedCompletedCourseIds: [],
        },
      },
    });

    renderCard("att-1");

    expect(await screen.findByText("Phân tích kỹ năng & gợi ý khóa học")).toBeInTheDocument();
    expect(screen.getByText("#1 Spring Security Foundations")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thảo luận với trợ lý học tập" })).toHaveAttribute(
      "href",
      "/learning-assistant",
    );
  });

  it("renders nothing when attempt has no insights yet", async () => {
    vi.mocked(getAttemptInsights).mockResolvedValue(null);
    const { container } = renderCard("att-missing");
    await new Promise((r) => setTimeout(r, 20));
    expect(container.firstChild).toBeNull();
  });
});
