import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QuestionRubricPreviewContent } from "./QuestionRubricPreviewPage";
import { sampleCriteria } from "../rubric-management/rubric-preview.data";
import { QUESTION_PREVIEW_STORAGE, sampleQuestions, type QuestionRubricGateway } from "./question-rubric-preview.data";
function show(path = "/preview/question-rubrics", gateway?: QuestionRubricGateway) {
  render(<MemoryRouter initialEntries={[path]}><Routes>{["/preview/question-rubrics", "/preview/question-rubrics/create", "/preview/question-rubrics/:questionId/edit", "/question-rubrics", "/question-rubrics/create", "/question-rubrics/:questionId/edit"].map(route => <Route key={route} path={route} element={<QuestionRubricPreviewContent gateway={gateway} />} />)}</Routes></MemoryRouter>);
}
function applySample() {
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByLabelText("Current question · Read-only")).toHaveAttribute("readonly");
  fireEvent.click(within(dialog).getByRole("button", { name: "Generate sample proposal" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Use these criteria" }));
}
beforeEach(() => sessionStorage.clear());
describe("Question-owned rubric UI preview", () => {
  it("saves the new question and its own rubric together, then opens both for editing", () => {
    show("/preview/question-rubrics/create");
    expect(screen.getByRole("button", { name: "Generate with AI" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Question title *"), { target: { value: "Explain polymorphism" } });
    fireEvent.change(screen.getByLabelText("Question content *"), { target: { value: "Explain polymorphism using a Java example." } });
    fireEvent.click(screen.getByRole("button", { name: "Save question" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Add at least one criterion");
    expect(sessionStorage.getItem(QUESTION_PREVIEW_STORAGE)).toBeNull();
    applySample();
    expect(screen.queryByRole("button", { name: "Save rubric" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save question" }));
    const saved = JSON.parse(sessionStorage.getItem(QUESTION_PREVIEW_STORAGE)!)[0];
    expect(saved.revisions[0]).toMatchObject({ title: "Explain polymorphism", content: "Explain polymorphism using a Java example.", version: 1 });
    expect(saved.revisions[0].criteria).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Edit Explain polymorphism" }));
    expect(screen.getByLabelText("Question title *")).toHaveValue("Explain polymorphism");
    expect(screen.getByLabelText("Question content *")).toHaveValue("Explain polymorphism using a Java example.");
    expect(screen.getByRole("region", { name: "Criterion 1" })).toHaveTextContent("50% of question grade");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
  it("edits question and rubric in one revision while preserving previous snapshots and other questions", () => {
    show("/preview/question-rubrics/encapsulation/edit");
    const first = screen.getByRole("region", { name: "Criterion 1" });
    const third = screen.getByRole("region", { name: "Criterion 3" });
    fireEvent.change(screen.getByLabelText("Question content *"), { target: { value: "Updated encapsulation question with validation requirements." } });
    expect(screen.getByText("Question content changed")).toBeInTheDocument();
    expect(within(first).getByLabelText("Maximum points *")).toHaveValue("5");
    fireEvent.change(within(first).getByLabelText("Maximum points *"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Maximum points must total exactly 10");
    expect(sessionStorage.getItem(QUESTION_PREVIEW_STORAGE)).toBeNull();
    fireEvent.click(within(third).getByRole("button", { name: /^Criterion 3:/ }));
    fireEvent.change(within(third).getByLabelText("Maximum points *"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    const saved = JSON.parse(sessionStorage.getItem(QUESTION_PREVIEW_STORAGE)!);
    expect(saved[0].revisions).toHaveLength(2);
    expect(saved[0].revisions[0]).toMatchObject({ version: 2, content: "Updated encapsulation question with validation requirements." });
    expect(saved[0].revisions[0].criteria[0].points).toBe("4");
    expect(saved[0].revisions[1].criteria[0].points).toBe("5");
    expect(saved[1].revisions).toHaveLength(1);
    expect(saved[1].revisions[0].criteria[0].points).toBe("5");
    fireEvent.click(screen.getByRole("button", { name: "Edit Explain encapsulation in Java" }));
    fireEvent.click(screen.getByRole("button", { name: "View version 1" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Version 1 · Read-only");
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Updated encapsulation question with validation requirements");
  });
  it("confirms discarding both question and rubric edits without changing saved data", () => {
    show("/preview/question-rubrics/encapsulation/edit");
    fireEvent.change(screen.getByLabelText("Question title *"), { target: { value: "Unsaved title" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove criterion 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Your unsaved question and rubric changes will be lost");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Keep editing" }));
    expect(screen.getByLabelText("Question title *")).toHaveValue("Unsaved title");
    fireEvent.click(screen.getByRole("button", { name: "Back to questions" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard changes" }));
    expect(screen.getByRole("heading", { name: "Questions & rubrics" })).toBeInTheDocument();
    expect(sessionStorage.getItem(QUESTION_PREVIEW_STORAGE)).toBeNull();
  });
  it("adds criteria manually and previews the question together with rubric", () => {
    show("/preview/question-rubrics/create");
    fireEvent.change(screen.getByLabelText("Question title *"), { target: { value: "Code an LRU cache" } });
    fireEvent.change(screen.getByLabelText("Question content *"), { target: { value: "Implement a bounded LRU cache." } });
    fireEvent.change(screen.getByLabelText("Question type *"), { target: { value: "CODING" } });
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));
    fireEvent.change(screen.getByLabelText("Criterion name *"), { target: { value: "Correctness" } });
    fireEvent.change(screen.getByLabelText("Maximum points *"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview question" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Implement a bounded LRU cache");
    expect(dialog).toHaveTextContent("Grading rubric · 10 / 10 points");
    expect(dialog).toHaveTextContent("Correctness");
    expect(sessionStorage.getItem(QUESTION_PREVIEW_STORAGE)).toBeNull();
  });
  it("connects live routes to the assessment-service gateway for listing, creating, editing and version history", async () => {
    const seeded = sampleQuestions();
    const gateway: QuestionRubricGateway = {
      listQuestions: vi.fn(async () => ({
        questions: seeded,
        bankNames: ["Java Fundamentals", "Programming Challenges"],
      })),
      getQuestion: vi.fn(async (questionId: string) => {
        const found = seeded.find(item => item.id === questionId);
        if (!found) throw new Error("Not found");
        return found;
      }),
      saveQuestion: vi.fn(async (draft, existing) => {
        const nextVersion = existing ? existing.revisions[0].version + 1 : 1;
        const savedRevision = { ...draft, version: nextVersion, savedAt: "2026-10-30" };
        if (existing) {
          const updated = { ...existing, updatedAt: new Date().toISOString().slice(0, -1), revisions: [savedRevision, ...existing.revisions] };
          const idx = seeded.findIndex(item => item.id === existing.id);
          if (idx >= 0) seeded[idx] = updated;
          return updated;
        }
        const created = { id: "live-q-1", bankId: "bank-1", rubricId: "rubric-1", updatedAt: 0, revisions: [savedRevision] };
        seeded.unshift(created);
        return created;
      }),
    };

    show("/question-rubrics", gateway);
    await waitFor(() => expect(screen.getByText("Explain encapsulation in Java")).toBeInTheDocument());
    expect(screen.queryByText(/UI preview/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit Explain encapsulation in Java" }));
    await waitFor(() => expect(screen.getByLabelText("Question title *")).toHaveValue("Explain encapsulation in Java"));
    fireEvent.change(screen.getByLabelText("Question content *"), { target: { value: "Live API updated encapsulation question." } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Question and its rubric updated together."));
    expect(gateway.saveQuestion).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Version 2")).toBeInTheDocument();
  });
  it("generates real rubric proposals in live mode, forwards all inputs and applies only after confirmation", async () => {
    const seeded = sampleQuestions();
    let resolve!: (value: ReturnType<typeof sampleCriteria>) => void;
    const generateRubric = vi.fn(() => new Promise<ReturnType<typeof sampleCriteria>>(done => { resolve = done; }));
    const gateway: QuestionRubricGateway = {
      listQuestions: vi.fn().mockResolvedValue({ questions: seeded, bankNames: ["Java Fundamentals"] }),
      getQuestion: vi.fn().mockResolvedValue(seeded[0]),
      saveQuestion: vi.fn(), generateRubric,
    };
    show("/question-rubrics/encapsulation/edit", gateway);
    await screen.findByLabelText("Question title *");
    fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).not.toHaveTextContent("No AI service is connected");
    expect(within(dialog).queryByRole("button", { name: "Generate sample proposal" })).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Number of criteria"), { target: { value: "4" } });
    fireEvent.change(within(dialog).getByLabelText("Additional instructions (optional)"), { target: { value: "Focus on input validation" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Generate criteria" }));
    expect(within(dialog).getByRole("button", { name: "Generating…" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(generateRubric).toHaveBeenCalledWith({ questionTitle: seeded[0].revisions[0].title, questionContent: seeded[0].revisions[0].content, questionType: "ESSAY", criterionCount: 4, additionalInstructions: "Focus on input validation" });
    resolve(sampleCriteria(4));
    await within(dialog).findByText("Gemini proposal · 4 criteria");
    expect(gateway.saveQuestion).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Use these criteria" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Your existing criteria will be replaced");
    fireEvent.click(within(dialog).getByRole("button", { name: "Replace criteria" }));
    expect(screen.getByRole("region", { name: "Criterion 4" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    expect(gateway.saveQuestion).not.toHaveBeenCalled();
  });
  it("keeps question and existing rubric when live AI generation fails and supports retry", async () => {
    const seeded = sampleQuestions();
    const generateRubric = vi.fn().mockRejectedValueOnce(new Error("Gemini temporarily unavailable"))
      .mockResolvedValueOnce(sampleCriteria(3));
    const gateway: QuestionRubricGateway = {
      listQuestions: vi.fn().mockResolvedValue({ questions: seeded, bankNames: ["Java Fundamentals"] }),
      getQuestion: vi.fn().mockResolvedValue(seeded[0]), saveQuestion: vi.fn(), generateRubric,
    };
    show("/question-rubrics/encapsulation/edit", gateway);
    await screen.findByLabelText("Question title *");
    fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Generate criteria" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Gemini temporarily unavailable");
    expect(dialog).toHaveTextContent("Your question and existing criteria have not changed");
    fireEvent.click(within(dialog).getByRole("button", { name: "Retry generation" }));
    await within(dialog).findByText("Gemini proposal · 3 criteria");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Question content *")).toHaveValue(seeded[0].revisions[0].content);
    expect(within(screen.getByRole("region", { name: "Criterion 1" })).getByLabelText("Maximum points *")).toHaveValue("5");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(gateway.saveQuestion).not.toHaveBeenCalled();
    expect(generateRubric).toHaveBeenCalledTimes(2);
  });

  it("loads only bank choices on create without fetching the question catalogue", async () => {
    const gateway: QuestionRubricGateway = {
      listQuestions: vi.fn(), getQuestion: vi.fn(), saveQuestion: vi.fn(),
      listBankNames: vi.fn().mockResolvedValue(["Java Fundamentals"]),
      getHistory: vi.fn(),
    };
    show("/question-rubrics/create", gateway);
    await screen.findByLabelText("Question title *");
    expect(gateway.listBankNames).toHaveBeenCalledOnce();
    expect(gateway.listQuestions).not.toHaveBeenCalled();
    expect(gateway.getQuestion).not.toHaveBeenCalled();
    expect(gateway.getHistory).not.toHaveBeenCalled();
  });
  it("loads the selected question directly and preserves draft edits when history is requested", async () => {
    const question = { ...sampleQuestions()[0], historyLoaded: false };
    const gateway: QuestionRubricGateway = {
      listQuestions: vi.fn(), saveQuestion: vi.fn(),
      listBankNames: vi.fn().mockResolvedValue(["Java Fundamentals"]),
      getQuestion: vi.fn().mockResolvedValue(question),
      getHistory: vi.fn().mockResolvedValue(question.revisions),
    };
    show(`/question-rubrics/${question.id}/edit`, gateway);
    await screen.findByLabelText("Question title *");
    expect(gateway.getQuestion).toHaveBeenCalledWith(question.id, false);
    expect(gateway.listQuestions).not.toHaveBeenCalled();
    expect(gateway.getHistory).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Question title *"), { target: { value: "Unsaved draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Load version history" }));
    await waitFor(() => expect(gateway.getHistory).toHaveBeenCalledWith(question.id));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Load version history" })).not.toBeInTheDocument());
    expect(screen.getByLabelText("Question title *")).toHaveValue("Unsaved draft");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });

});
