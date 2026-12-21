import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { lessonMediaApi } from "../../api/lesson-media.api";
import type { LessonMediaJob } from "../../types/lesson-media.types";
import type { OnlineLesson } from "../../types/online-course.types";
import { VideoWorkspace } from "./VideoWorkspace";

const lesson: OnlineLesson = {
  id: "2", moduleId: "1", order: 1, title: "Recursion", type: "VIDEO", summary: "", durationMinutes: 1,
};
const job: LessonMediaJob = {
  id: "j", courseId: "1", lessonId: lesson.id, topicPrompt: "Explain recursion", objectives: "", step: "PROMPT_VIDEO",
  status: "RUNNING", progressPercent: 45, statusMessage: "PROMPT_VIDEO F10 slides.pptx", voiceId: "internal-id",
  version: 2, slideDeck: [], slideAssets: [], updatedAt: "2026-12-01T09:32:00Z", planId: "p",
};

afterEach(() => vi.restoreAllMocks());

function renderWorkspace(current: LessonMediaJob | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(lessonMediaApi, "getLessonJob").mockResolvedValue(current);
  vi.spyOn(lessonMediaApi, "getSavedSlideDeck").mockResolvedValue(null);
  vi.spyOn(lessonMediaApi, "getPromptPlan").mockResolvedValue({ id: "p", status: "AWAITING_REVIEW",
    outline: { title: lesson.title, hook: "", sections: [], checkQuestion: { question: "", answer: "" } } });
  return render(<MemoryRouter><QueryClientProvider client={client}>
    <VideoWorkspace courseId="1" lesson={lesson} onApplyToLesson={vi.fn()} />
  </QueryClientProvider></MemoryRouter>);
}

it.each([
  [null, "How would you like to create your video?", 1],
  [{ ...job, status: "AWAITING_REVIEW" }, "Video outline", 1],
  [job, "Creating video…", 0],
  [{ ...job, status: "SUCCEEDED" }, "Video ready", 0],
  [{ ...job, status: "FAILED", errorCode: "REJECT" }, "Could not create the video", 1],
] as const)("only shows the active view, with at most one primary action", async (current, heading, actions) => {
  const { container } = renderWorkspace(current);
  const title = await screen.findByRole("heading", { name: heading });
  const workspace = screen.getByRole("region", { name: "Lesson media workspace" });
  if (current?.status === "AWAITING_REVIEW") await within(workspace).findByRole("button", { name: "Create video from this outline" });
  expect(title).toHaveFocus();
  expect(container.querySelectorAll("button.bg-blue-700")).toHaveLength(actions);
  expect(workspace).not.toHaveTextContent(/PROMPT_VIDEO|\.pptx|F10|internal-id/);
  expect(within(workspace).getAllByRole("heading", { name: lesson.title })).toHaveLength(1);
  if (current) expect(within(workspace).queryByLabelText("Describe the video you want")).not.toBeInTheDocument();
});

it("returns to an editable prompt with the AI clarification question", async () => {
  renderWorkspace({ ...job, status: "FAILED", errorCode: "CLARIFY", errorMessage: "Which audience is this for?" });
  expect(await screen.findByText("Which audience is this for?")).toBeInTheDocument();
  expect(screen.getByLabelText("Describe the video you want")).toHaveValue(job.topicPrompt);
  expect(screen.queryByLabelText("Review outline before generating video")).not.toBeInTheDocument();
});

it("keeps the current video available when another render fails", async () => {
  const { container } = renderWorkspace({ ...job, status: "SUCCEEDED", videoUrl: "/current.mp4" });
  vi.spyOn(lessonMediaApi, "generatePromptVideo").mockRejectedValue(new Error("F10 renderer error"));
  fireEvent.click(await screen.findByRole("button", { name: "Create new video" }));
  fireEvent.change(screen.getByLabelText("Describe the video you want"), { target: { value: "Explain recursion with a diagram." } });
  fireEvent.click(screen.getByRole("button", { name: "Create video", exact: true }));
  expect(await screen.findByRole("heading", { name: "Could not create the video" })).toHaveFocus();
  expect(screen.getByText("Technical details").parentElement).not.toHaveAttribute("open");
  fireEvent.click(screen.getByRole("button", { name: "Back to current video" }));
  expect(container.querySelector("video")).toHaveAttribute("src", "/current.mp4");
});

it("passes selected voiceGender in PromptForm to generatePromptVideo", async () => {
  renderWorkspace(null);
  const generateSpy = vi.spyOn(lessonMediaApi, "generatePromptVideo").mockResolvedValue({ ...job, status: "SUCCEEDED" });
  fireEvent.change(await screen.findByLabelText("Describe the video you want"), {
    target: { value: "Explain Dijkstra algorithm clearly." },
  });
  fireEvent.click(screen.getByLabelText("Male"));
  fireEvent.click(screen.getByRole("button", { name: "Create video", exact: true }));
  await waitFor(() => {
    expect(generateSpy).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ voiceGender: "MALE" }),
    }));
  });
});

it("switches slide narration voiceId to matching gender in the same language", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(lessonMediaApi, "getLessonJob").mockResolvedValue({
    ...job,
    step: "IMAGE_EXPORT_CHECK",
    status: "SUCCEEDED",
    deckId: "deck-1",
    voiceId: "vi-VN-Wavenet-A",
    slideDeck: [
      { id: "s1", order: 1, title: "Intro", subtitle: "", bullets: ["Point"], narrationScript: "Xin chào" },
    ],
  });
  vi.spyOn(lessonMediaApi, "getSavedSlideDeck").mockResolvedValue(null);
  const composeSpy = vi.spyOn(lessonMediaApi, "composeLectureVideo").mockResolvedValue({ ...job, status: "SUCCEEDED" });
  render(<MemoryRouter><QueryClientProvider client={client}>
    <VideoWorkspace courseId="1" lesson={lesson} onApplyToLesson={vi.fn()} />
  </QueryClientProvider></MemoryRouter>);

  await screen.findByText("Lesson slides (1)");
  fireEvent.click(screen.getByLabelText("Male"));
  fireEvent.click(screen.getByRole("button", { name: "Create video", exact: true }));
  await waitFor(() => {
    expect(composeSpy).toHaveBeenCalledWith(expect.objectContaining({ voiceId: "vi-VN-Wavenet-B" }));
  });
});
