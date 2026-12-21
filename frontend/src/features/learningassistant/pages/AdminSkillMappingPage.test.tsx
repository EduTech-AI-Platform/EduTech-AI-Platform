import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminSkillMappingPage from "./AdminSkillMappingPage";
import {
  listAdminSkillMappings,
  reviewAdminSkillMapping,
  triggerAdminMappingSuggestions,
} from "../api/learningAssistant.api";

vi.mock("../api/learningAssistant.api", () => ({
  listAdminSkillMappings: vi.fn(),
  reviewAdminSkillMapping: vi.fn(),
  triggerAdminMappingSuggestions: vi.fn(),
}));

const renderAdminPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AdminSkillMappingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("AdminSkillMappingPage", () => {
  beforeEach(() => {
    vi.mocked(listAdminSkillMappings).mockResolvedValue([
      {
        id: "map-1",
        sourceSystem: "ASSESSMENT_TAG",
        rawLabel: "jwt-auth",
        normalizedLabel: "jwt auth",
        canonicalSkillId: null,
        canonicalSkillName: null,
        status: "PENDING",
        matchMethod: null,
        suggestedSkillId: 14,
        confidence: 0.91,
        rationale: "Matches Spring Security",
        occurrenceCount: 5,
        reviewedBy: null,
        reviewedAt: null,
      },
    ]);
    vi.mocked(triggerAdminMappingSuggestions).mockResolvedValue({ updatedCount: 1 });
    vi.mocked(reviewAdminSkillMapping).mockResolvedValue({
      id: "map-1",
      sourceSystem: "ASSESSMENT_TAG",
      rawLabel: "jwt-auth",
      normalizedLabel: "jwt auth",
      canonicalSkillId: 14,
      canonicalSkillName: "Spring Security",
      status: "APPROVED",
      matchMethod: "LLM_SUGGESTED",
      suggestedSkillId: 14,
      confidence: 0.91,
      rationale: "Matches Spring Security",
      occurrenceCount: 5,
      reviewedBy: 1,
      reviewedAt: "2026-12-17T08:10:00Z",
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders accessible responsive table and supports AI suggest + approve", async () => {
    renderAdminPage();

    const region = await screen.findByRole("region", { name: "Danh sách ánh xạ kỹ năng chờ duyệt" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(await screen.findByRole("rowheader", { name: "jwt-auth" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Chạy AI đề xuất mapping/i }));
    await waitFor(() => expect(triggerAdminMappingSuggestions).toHaveBeenCalledWith(20));

    fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));
    await waitFor(() => expect(reviewAdminSkillMapping).toHaveBeenCalledWith("map-1", "APPROVE", undefined));
  });
});
