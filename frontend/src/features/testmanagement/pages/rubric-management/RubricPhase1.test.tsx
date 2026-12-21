import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RubricManagementPreviewContent } from "./RubricManagementPreviewPage";
import { QuestionRubricPreviewContent } from "../question-rubric/QuestionRubricPreviewPage";
import type { PreviewRubric } from "./rubric-preview.data";
import type { RubricGateway } from "../../api/rubric_http.api";

const one: PreviewRubric = { id: "r-1", owner: "me", shared: false, archived: false, usage: [], versions: [{ number: 1, title: "Single criterion rubric", description: "", date: "2026-12-01", author: "User #5", authorId: 5, criteria: [{ id: "c-1", name: "Correctness", description: "", points: "10" }] }] };
const three: PreviewRubric = { id: "r-3", owner: "me", shared: false, archived: false, usage: [], versions: [{ number: 1, title: "Three criteria rubric", description: "", date: "2026-12-01", author: "User #9", authorId: 9, criteria: [
  { id: "a", name: "First", description: "", points: "5" }, { id: "b", name: "Second", description: "", points: "3" }, { id: "c", name: "Third", description: "", points: "2" },
] }] };

type Extra = Partial<Parameters<typeof RubricManagementPreviewContent>[0]>;
function showLive(gateway: RubricGateway, path = "/rubrics", extra: Extra = {}) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>{["/rubrics", "/rubrics/create", "/rubrics/:rubricId", "/rubrics/:rubricId/edit"].map(route =>
    <Route key={route} path={route} element={<RubricManagementPreviewContent gateway={gateway} root="/rubrics" {...extra} />} />)}</Routes></MemoryRouter>);
}
const gatewayWith = (rubrics: PreviewRubric[], more: Partial<RubricGateway> = {}): RubricGateway =>
  ({ live: true, supportsArchive: true, list: vi.fn().mockResolvedValue(rubrics), save: vi.fn(), archive: vi.fn(), restore: vi.fn(), ...more });

describe("Rubric UI phase 1", () => {
  it("names the signed-in role in the workspace banner", async () => {
    showLive(gatewayWith([one]), "/rubrics", { roleLabel: "Instructor" });
    expect(await screen.findByText("Instructor workspace")).toBeInTheDocument();
    expect(screen.queryByText("Admin workspace")).not.toBeInTheDocument();
  });

  it("generates criteria with the live AI service from the rubric objective", async () => {
    const generate = vi.fn().mockResolvedValue([{ id: "g-1", name: "Generated", description: "From Gemini", points: "10" }]);
    showLive(gatewayWith([], { generate }), "/rubrics/create");
    fireEvent.change(await screen.findByLabelText("Rubric name *"), { target: { value: "OOP rubric" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate criteria with AI" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Question or assessment objective *"), { target: { value: "Explain encapsulation" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Generate criteria" }));
    expect(await within(dialog).findByText(/Gemini proposal/)).toBeInTheDocument();
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({ questionTitle: "OOP rubric", questionContent: "Explain encapsulation", criterionCount: 3 }));
  });

  it("confirms an added criterion in English", async () => {
    showLive(gatewayWith([]), "/rubrics/create");
    fireEvent.click(await screen.findByRole("button", { name: "Add criterion" }));
    expect(screen.getByText("Criterion 2 added.")).toBeInTheDocument();
  });

  it("does not mention the preview when restoring a live rubric", async () => {
    showLive(gatewayWith([{ ...one, archived: true }]), "/rubrics/r-1");
    fireEvent.click(await screen.findByRole("button", { name: "Restore" }));
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/preview/i);
  });

  it("uses the singular for one criterion and shows the signed-in author as You", async () => {
    showLive(gatewayWith([one, three]), "/rubrics", { currentUserId: 5 });
    const row = (await screen.findByRole("button", { name: "View Single criterion rubric" })).closest("tr")!;
    expect(within(row).getByText("1 criterion")).toBeInTheDocument();
    expect(within(row).getByText("You")).toBeInTheDocument();
    const other = screen.getByRole("button", { name: "View Three criteria rubric" }).closest("tr")!;
    expect(within(other).getByText("3 criteria")).toBeInTheDocument();
    expect(within(other).getByText("Another author")).toBeInTheDocument();
  });

  it("gives every criterion its own colour in the point distribution", async () => {
    showLive(gatewayWith([three]), "/rubrics/r-3");
    const bar = await screen.findByRole("img", { name: "Point distribution" });
    const colours = Array.from(bar.children).map(segment => (segment as HTMLElement).dataset.colour);
    expect(new Set(colours).size).toBe(3);
  });

  it("explains why an account without a department cannot create rubrics", async () => {
    showLive(gatewayWith([one]), "/rubrics", { departmentMissing: true });
    expect(await screen.findByRole("alert")).toHaveTextContent("no department");
    expect(screen.getByRole("button", { name: "Create rubric" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Duplicate Single criterion rubric" })).toBeDisabled();
  });
});

describe("Question rubric list empty state", () => {
  it("invites creating the first question when there are none", async () => {
    render(<MemoryRouter initialEntries={["/question-rubrics"]}><Routes><Route path="/question-rubrics" element={<QuestionRubricPreviewContent gateway={{
      listQuestions: vi.fn().mockResolvedValue({ questions: [], bankNames: [] }), getQuestion: vi.fn(), saveQuestion: vi.fn(),
    }} />} /></Routes></MemoryRouter>);
    expect(await screen.findByText("No questions yet. Create the first question and its rubric.")).toBeInTheDocument();
    expect(screen.queryByText(/Try another search/)).not.toBeInTheDocument();
  });
});
