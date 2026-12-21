import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RubricManagementPreviewContent } from "./RubricManagementPreviewPage";
import { PREVIEW_STORAGE, type PreviewRubric } from "./rubric-preview.data";
import type { RubricGateway } from "../../api/rubric_http.api";
function show(path = "/preview/rubrics", isAdmin = false) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>{["/preview/rubrics", "/preview/rubrics/create", "/preview/rubrics/:rubricId", "/preview/rubrics/:rubricId/edit"].map(route => <Route key={route} path={route} element={<RubricManagementPreviewContent isAdmin={isAdmin} />} />)}</Routes></MemoryRouter>);
}
beforeEach(() => sessionStorage.clear());
describe("Rubric management UI preview", () => {
  it("filters sample rubrics and keeps shared editing unavailable for teachers", () => {
    show();
    fireEvent.change(screen.getByLabelText("Ownership"), { target: { value: "shared" } });
    expect(screen.getByRole("button", { name: "Edit Algorithm Design Rubric" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Duplicate Algorithm Design Rubric" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Search rubrics"), { target: { value: "not present" } });
    expect(screen.getByRole("heading", { name: "No rubrics found" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("button", { name: "View Java OOP Essay Rubric" })).toBeInTheDocument();
  });
  it("creates a sample rubric from the simulated AI proposal without a network call", () => {
    show("/preview/rubrics/create");
    fireEvent.change(screen.getByLabelText("Rubric name *"), { target: { value: "Preview Java rubric" } });
    fireEvent.click(screen.getByRole("button", { name: "Create rubric" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Maximum points must total exactly 10");
    fireEvent.click(screen.getByRole("button", { name: "Generate criteria with AI" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("No AI service is connected");
    expect(within(dialog).getByRole("button", { name: "Generate sample proposal" })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Question or assessment objective *"), { target: { value: "Assess Java OOP understanding" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Generate sample proposal" }));
    expect(dialog).toHaveTextContent("Sample proposal");
    fireEvent.click(within(dialog).getByRole("button", { name: "Use these criteria" }));
    fireEvent.click(screen.getByRole("button", { name: "Create rubric" }));
    expect(screen.getByRole("heading", { name: "Preview Java rubric" })).toBeInTheDocument();
    const data = JSON.parse(sessionStorage.getItem(PREVIEW_STORAGE)!);
    expect(data[0].versions[0].criteria).toHaveLength(3);
    expect(data[0].versions[0].criteria.map((item: { points: string }) => item.points)).toEqual(["5", "3", "2"]);
  });
  it("saves a new version while historical criteria stay unchanged", () => {
    show("/preview/rubrics/sample-1/edit");
    fireEvent.change(screen.getByLabelText("Rubric name *"), { target: { value: "Updated Java rubric" } });
    const first = screen.getByRole("region", { name: "Criterion 1" });
    const third = screen.getByRole("region", { name: "Criterion 3" });
    fireEvent.change(within(first).getByLabelText("Maximum points *"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Save new version" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Maximum points must total exactly 10");
    fireEvent.click(within(third).getByRole("button", { name: /^Criterion 3:/ }));
    fireEvent.change(within(third).getByLabelText("Maximum points *"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Save new version" }));
    expect(screen.getByRole("heading", { name: "Updated Java rubric" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Version history/ }));
    fireEvent.click(screen.getByRole("button", { name: "View version 3" }));
    expect(screen.getByRole("heading", { name: "Java OOP Essay Rubric" })).toBeInTheDocument();
    expect(screen.getByText(/Historical versions are read-only/)).toBeInTheDocument();
    const data = JSON.parse(sessionStorage.getItem(PREVIEW_STORAGE)!)[0];
    expect(data.versions[0].number).toBe(4);
    expect(data.versions[0].criteria[0].points).toBe("4");
    expect(data.versions[1].criteria[0].points).toBe("5");
  });
  it("requires confirmation to archive and preserves version history", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Archive Java OOP Essay Rubric" }));
    expect(sessionStorage.getItem(PREVIEW_STORAGE)).toBeNull();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive rubric" }));
    expect(screen.queryByRole("button", { name: "View Java OOP Essay Rubric" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "archived" } });
    expect(screen.getByRole("button", { name: "View Java OOP Essay Rubric" })).toBeInTheDocument();
    const data = JSON.parse(sessionStorage.getItem(PREVIEW_STORAGE)!)[0];
    expect(data.archived).toBe(true);
    expect(data.versions).toHaveLength(3);
  });
  it("confirms replacing existing criteria and allows discarding an unsaved draft", () => {
    show("/preview/rubrics/sample-1/edit");
    fireEvent.click(screen.getByRole("button", { name: "Generate criteria with AI" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Question or assessment objective *"), { target: { value: "Review the design" } });
    fireEvent.change(within(dialog).getByLabelText("Number of criteria"), { target: { value: "4" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Generate sample proposal" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Use these criteria" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Your existing criteria will be replaced");
    expect(screen.queryByRole("region", { name: "Criterion 4" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Replace criteria" }));
    expect(screen.getByRole("region", { name: "Criterion 4" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Your unsaved rubric changes will be lost");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard changes" }));
    expect(screen.getByRole("heading", { name: "Java OOP Essay Rubric" })).toBeInTheDocument();
    expect(sessionStorage.getItem(PREVIEW_STORAGE)).toBeNull();
  });
  it("duplicates shared rubric content without editing its original", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Duplicate Algorithm Design Rubric" }));
    expect(screen.getByLabelText("Rubric name *")).toHaveValue("Algorithm Design Rubric (Copy)");
    fireEvent.click(screen.getByRole("button", { name: "Create rubric" }));
    const data = JSON.parse(sessionStorage.getItem(PREVIEW_STORAGE)!);
    expect(data[0].versions[0].title).toBe("Algorithm Design Rubric (Copy)");
    expect(data[0].owner).toBe("me");
    expect(data.find((item: { id: string }) => item.id === "sample-2").versions).toHaveLength(1);
  });
  it("lets the admin preview edit shared rubrics", () => {
    show("/preview/rubrics", true);
    expect(screen.getByRole("button", { name: "Edit Algorithm Design Rubric" })).toBeEnabled();
    expect(screen.getByText("Admin workspace")).toBeInTheDocument();
  });

});

describe("Rubric management with the live API", () => {
  it("loads only interview rubrics and skips catalog requests for a new standard", async () => {
    const list = vi.fn().mockResolvedValue([]);
    showLive({ live: true, supportsArchive: true, list, save: vi.fn() }, "/rubrics?kind=INTERVIEW");
    await waitFor(() => expect(list).toHaveBeenCalledWith("INTERVIEW", true));
    expect(screen.queryByLabelText("Type")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Create rubric" }));
    await screen.findByRole("heading", { name: "Create rubric" });
    expect(list).toHaveBeenCalledTimes(1);
  });

  const rubric: PreviewRubric = { id: "r-1", owner: "me", shared: false, archived: false, usage: [], versions: [{ number: 2, title: "Live Java rubric", description: "", date: "2026-12-01", author: "User #7", criteria: [{ id: "c-1", name: "Correctness", description: "", points: "10" }] }] };
  function showLive(gateway: RubricGateway, path = "/rubrics") {
    return render(<MemoryRouter initialEntries={[path]}><Routes>{["/rubrics", "/rubrics/create", "/rubrics/:rubricId", "/rubrics/:rubricId/edit"].map(route => <Route key={route} path={route} element={<RubricManagementPreviewContent isAdmin gateway={gateway} root="/rubrics" />} />)}</Routes></MemoryRouter>);
  }
  it("lists server rubrics, keeps archive unavailable and never writes the preview storage", async () => {
    const gateway: RubricGateway = { live: true, supportsArchive: false, list: vi.fn().mockResolvedValue([rubric]), save: vi.fn() };
    showLive(gateway);
    expect(await screen.findByRole("button", { name: "View Live Java rubric" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Archive Live Java rubric" })).toBeDisabled();
    expect(screen.queryByText(/UI preview/)).not.toBeInTheDocument();
    expect(sessionStorage.getItem(PREVIEW_STORAGE)).toBeNull();
  });
  it("shows the server error and retries loading", async () => {
    const list = vi.fn().mockRejectedValueOnce(new Error("Department scope denied")).mockResolvedValue([rubric]);
    showLive({ live: true, supportsArchive: false, list, save: vi.fn() });
    expect(await screen.findByText("Department scope denied")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "View Live Java rubric" })).toBeInTheDocument();
  });
  it("saves a new version through the API and keeps the editor when the server refuses", async () => {
    const saved: PreviewRubric = { ...rubric, versions: [{ ...rubric.versions[0], number: 3, title: "Live Java rubric v3" }, ...rubric.versions] };
    const save = vi.fn().mockRejectedValueOnce(new Error("Rubric belongs to another department")).mockResolvedValue(saved);
    showLive({ live: true, supportsArchive: false, list: vi.fn().mockResolvedValue([rubric]), save }, "/rubrics/r-1/edit");
    fireEvent.change(await screen.findByLabelText("Rubric name *"), { target: { value: "Live Java rubric v3" } });
    fireEvent.click(screen.getByRole("button", { name: "Save new version" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Rubric name *")).toHaveValue("Live Java rubric v3");
    fireEvent.click(screen.getByRole("button", { name: "Save new version" }));
    expect(await screen.findByRole("heading", { name: "Live Java rubric v3" })).toBeInTheDocument();
    expect(save).toHaveBeenLastCalledWith(rubric, expect.objectContaining({ title: "Live Java rubric v3" }));
  });
});

describe("Rubric performance levels and archive", () => {
  function createWithSampleCriteria() {
    show("/preview/rubrics/create");
    fireEvent.change(screen.getByLabelText("Rubric name *"), { target: { value: "Levelled rubric" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate criteria with AI" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Question or assessment objective *"), { target: { value: "Assess Java OOP understanding" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Generate sample proposal" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Use these criteria" }));
  }

  it("adds default levels, blocks overlapping ranges and saves valid levels", () => {
    createWithSampleCriteria();
    fireEvent.click(screen.getByRole("button", { name: "Add levels to criterion 1" }));
    expect(screen.getByLabelText("Criterion 1 level 1 label")).toHaveValue("Not yet");
    expect(screen.getByLabelText("Criterion 1 level 3 maximum")).toHaveValue("5");
    fireEvent.change(screen.getByLabelText("Criterion 1 level 2 minimum"), { target: { value: "1.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Create rubric" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Criterion 1: Level ranges must not overlap");
    fireEvent.change(screen.getByLabelText("Criterion 1 level 2 minimum"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Create rubric" }));
    expect(screen.getByRole("heading", { name: "Levelled rubric" })).toBeInTheDocument();
    const data = JSON.parse(sessionStorage.getItem(PREVIEW_STORAGE)!);
    expect(data[0].versions[0].criteria[0].levels.map((item: { label: string }) => item.label)).toEqual(["Not yet", "Meets", "Excellent"]);
  });

  const live: PreviewRubric = { id: "r-9", owner: "me", shared: false, archived: false, usage: [], versions: [{ number: 1, title: "Live levels", description: "", date: "2026-12-01", author: "User #7", criteria: [{ id: "c-1", name: "Content", description: "", points: "10" }] }] };
  function showLive(gateway: RubricGateway, path = "/rubrics") {
    return render(<MemoryRouter initialEntries={[path]}><Routes>{["/rubrics", "/rubrics/:rubricId"].map(route => <Route key={route} path={route} element={<RubricManagementPreviewContent isAdmin gateway={gateway} root="/rubrics" />} />)}</Routes></MemoryRouter>);
  }

  it("archives through the API when archive is supported", async () => {
    const archive = vi.fn().mockResolvedValue({ ...live, archived: true });
    showLive({ live: true, supportsArchive: true, list: vi.fn().mockResolvedValue([live]), save: vi.fn(), archive, restore: vi.fn(), usage: vi.fn() });
    fireEvent.click(await screen.findByRole("button", { name: "Archive Live levels" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive rubric" }));
    await waitFor(() => expect(archive).toHaveBeenCalledWith(live));
    expect(await screen.findByText(/Rubric archived/)).toBeInTheDocument();
  });

  it("reloads rubrics and closes the dialog when the server refuses the archive", async () => {
    const list = vi.fn().mockResolvedValueOnce([live]).mockResolvedValueOnce([{ ...live, archived: true }]);
    const archive = vi.fn().mockRejectedValue({ response: { status: 409, data: { message: "Rubric is already archived" } } });
    showLive({ live: true, supportsArchive: true, list, save: vi.fn(), archive, restore: vi.fn(), usage: vi.fn() });
    fireEvent.click(await screen.findByRole("button", { name: "Archive Live levels" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive rubric" }));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.change(await screen.findByLabelText("Status"), { target: { value: "archived" } });
    expect(screen.getByRole("button", { name: "Restore Live levels" })).toBeInTheDocument();
  });

  it("loads usage rows from the API on the Usage tab", async () => {
    const usage = vi.fn().mockResolvedValue([{ question: "Essay question q-123456", assessment: "Java", version: 3 }]);
    showLive({ live: true, supportsArchive: true, list: vi.fn().mockResolvedValue([live]), save: vi.fn(), archive: vi.fn(), restore: vi.fn(), usage }, "/rubrics/r-9");
    fireEvent.click(await screen.findByRole("button", { name: /Usage/ }));
    expect(await screen.findByText("Essay question q-123456")).toBeInTheDocument();
    expect(usage).toHaveBeenCalledWith("r-9");
  });
});

it("opens the interview editor and populates reusable Senior criteria", () => {
  show("/preview/rubrics/create?kind=INTERVIEW");
  fireEvent.change(screen.getByLabelText("Java Backend starter rubric"), { target: { value: "SENIOR" } });
  expect(screen.getByLabelText("Rubric name *")).toHaveValue("Java Backend · Senior");
  expect(screen.getByLabelText("Set target for all criteria")).toHaveValue("SENIOR");
});
