import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QuestionRubricPreviewContent } from "./QuestionRubricPreviewPage";
import { newQuestionDraft, type PreviewQuestion, type QuestionRubricGateway } from "./question-rubric-preview.data";
import type { PreviewRubric } from "../rubric-management/rubric-preview.data";

const libraryRubric = (id: string, title: string, archived = false): PreviewRubric => ({ id, owner: "me", shared: false, archived, usage: [], versions: [{ number: 2, title, description: "", date: "2026-12-01", author: "User #5",
  criteria: [{ id: `${id}-a`, name: "Accuracy", description: "Correct ideas", points: "6" }, { id: `${id}-b`, name: "Example", description: "Shows code", points: "4" }] }] });
const ownQuestion: PreviewQuestion = { id: "q-1", rubricId: "r-own", updatedAt: "2026-12-09T09:00:00", revisions: [{ ...newQuestionDraft(), title: "Inheritance", content: "Explain inheritance.", savedAt: "2026-12-01",
  criteria: [{ id: "c-1", name: "Own criterion", description: "", points: "10" }] }] };
const attachedQuestion: PreviewQuestion = { ...ownQuestion, rubricId: "r-lib", revisions: [{ ...ownQuestion.revisions[0], libraryRubric: { id: "r-lib", title: "Shared OOP rubric" },
  criteria: libraryRubric("r-lib", "Shared OOP rubric").versions[0].criteria }] };

function show(question: PreviewQuestion, path = "/question-rubrics/q-1/edit") {
  const gateway: QuestionRubricGateway = {
    listQuestions: vi.fn().mockResolvedValue({ questions: [question], bankNames: [] }),
    getQuestion: vi.fn().mockResolvedValue(question),
    saveQuestion: vi.fn().mockResolvedValue(question),
    listLibraryRubrics: vi.fn().mockResolvedValue([libraryRubric("r-lib", "Shared OOP rubric"), libraryRubric("r-old", "Old rubric", true), { ...libraryRubric("r-iv", "Interview rubric"), kind: "INTERVIEW" }]),
  };
  render(<MemoryRouter initialEntries={[path]}><Routes>{["/question-rubrics", "/question-rubrics/:questionId/edit"].map(route =>
    <Route key={route} path={route} element={<QuestionRubricPreviewContent gateway={gateway} />} />)}</Routes></MemoryRouter>);
  return gateway;
}

describe("Attach a library rubric to a question", () => {
  it("picks an active library rubric and saves it by id with read-only criteria", async () => {
    const gateway = show(ownQuestion);
    fireEvent.click(await screen.findByRole("button", { name: "Choose from library" }));
    const dialog = screen.getByRole("dialog");
    const archived = await within(dialog).findByRole("button", { name: /Old rubric/ });
    expect(archived).toBeDisabled();
    expect(archived).toHaveTextContent("Archived · restore it in Rubrics to use it");
    fireEvent.click(within(dialog).getByRole("button", { name: /Shared OOP rubric/ }));
    expect(within(dialog).getByText("Correct ideas")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Use this rubric" }));

    expect(screen.getByText("Library rubric: Shared OOP rubric")).toBeInTheDocument();
    expect(screen.queryByLabelText("Criterion name *")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Question grading rubric" })).getByText("Accuracy")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(gateway.saveQuestion).toHaveBeenCalled());
    expect(vi.mocked(gateway.saveQuestion).mock.calls[0][0].libraryRubric).toEqual({ id: "r-lib", title: "Shared OOP rubric" });
  });

  it("lists only grading rubrics in the library picker", async () => {
    show(ownQuestion);
    fireEvent.click(await screen.findByRole("button", { name: "Choose from library" }));
    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("button", { name: /Shared OOP rubric/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /Interview rubric/ })).not.toBeInTheDocument();
  });

  it("confirms that a saved question uses the library rubric", async () => {
    const gateway = show(attachedQuestion);
    fireEvent.change(await screen.findByLabelText("Question title *"), { target: { value: "Inheritance basics" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(gateway.saveQuestion).toHaveBeenCalled());
    expect(await screen.findByText('Question saved. It uses the library rubric "Shared OOP rubric".')).toBeInTheDocument();
  });

  it("links to the library rubric and can turn it into the question's own copy", async () => {
    const gateway = show(attachedQuestion);
    expect(await screen.findByRole("link", { name: "Open in Rubrics" })).toHaveAttribute("href", "/rubrics/r-lib");
    expect(screen.queryByRole("button", { name: "Generate with AI" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit a copy" }));
    expect(screen.getAllByLabelText("Criterion name *")[0]).toHaveValue("Accuracy");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(gateway.saveQuestion).toHaveBeenCalled());
    expect(vi.mocked(gateway.saveQuestion).mock.calls[0][0].libraryRubric).toBeUndefined();
  });

  it("marks questions that use a library rubric in the question list", async () => {
    show(attachedQuestion, "/question-rubrics");
    const row = (await screen.findByRole("button", { name: "Edit Inheritance" })).closest("tr")!;
    expect(within(row).getByText("Library · Shared OOP rubric")).toBeInTheDocument();
  });
});
