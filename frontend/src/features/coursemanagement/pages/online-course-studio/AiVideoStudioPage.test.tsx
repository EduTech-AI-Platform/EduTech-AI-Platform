import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import AiVideoStudioPage from "@/features/coursemanagement/pages/online-course-studio/AiVideoStudioPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: {
      email: "admin@example.com",
      firstName: "Admin",
      lastName: "User",
    },
    activeRole: "ADMIN",
    hasPermission: () => true,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="main-layout">{children}</div>
  ),
}));

describe("AiVideoStudioPage", () => {
  beforeEach(() => {
    localStorage.clear();
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  it("generates AI PPTX slides, switches TTS voice, composes video, and syncs voiceId back to the lesson", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/ai-video-studio"]}>
          <Routes>
            <Route path="/ai-video-studio" element={<AiVideoStudioPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "AI Slide, PPTX & Voice Studio" }),
    ).toBeInTheDocument();

    fireEvent.click(
      await screen.findByRole("button", { name: /Generate PPTX Slides/i }),
    );
    expect(
      await screen.findByRole("button", { name: /Slide Deck \(4\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download \.pptx/i }),
    ).toBeEnabled();

    const voiceSelect = screen.getByLabelText(/AI Narration Voice \(TTS\)/i);
    fireEvent.change(voiceSelect, { target: { value: "en-GB-Sonia" } });

    fireEvent.click(screen.getByRole("button", { name: /Test Voice/i }));
    expect(screen.getByRole("button", { name: /^Stop$/i })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Compose & Sync Video/i }),
    );

    expect(await screen.findByText(/Slide 1 \/ 4/i)).toBeInTheDocument();

    await waitFor(async () => {
      const updated = await onlineCourseApi.getStudioCourseDetail(
        "course-spring-microservices",
      );
      const firstLesson = updated.modules[0].lessons[0];
      expect(firstLesson.voiceId).toBe("en-GB-Sonia");
      expect(firstLesson.slides).toHaveLength(4);
    });
  });
});
