import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RubricManagementPreviewContent } from "./RubricManagementPreviewPage";
import type { PreviewRubric } from "./rubric-preview.data";
import type { RubricGateway } from "../../api/rubric_http.api";

const rubric = (id: string, title: string, usageCount: number, authorId: number, archived = false): PreviewRubric => ({ id, owner: "me", shared: false, archived, usage: [], usageCount,
  versions: [{ number: 1, title, description: "", date: "2026-12-01", author: `User #${authorId}`, authorId, criteria: [{ id: `${id}-c`, name: "Correctness", description: "", points: "10" }] }] });
const gateway = (): RubricGateway => ({ live: true, supportsArchive: true, save: vi.fn(), archive: vi.fn(), restore: vi.fn(), usage: vi.fn().mockResolvedValue([]),
  list: vi.fn().mockResolvedValue([rubric("a", "Alpha rubric", 2, 5), rubric("b", "Beta rubric", 0, 9), rubric("c", "Old rubric", 1, 5, true)]) });

type Extra = Partial<Parameters<typeof RubricManagementPreviewContent>[0]>;
function show(path = "/rubrics", extra: Extra = {}) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>{["/rubrics", "/rubrics/create", "/rubrics/:rubricId", "/rubrics/:rubricId/edit"].map(route =>
    <Route key={route} path={route} element={<RubricManagementPreviewContent gateway={gateway()} root="/rubrics" {...extra} />} />)}</Routes></MemoryRouter>);
}
function wide() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
}
afterEach(wide);
const row = async (title: string) => (await screen.findByRole("button", { name: `View ${title}` })).closest("tr")!;

describe("Rubric UI phase 4", () => {
  it("shows how many questions use each rubric", async () => {
    wide(); show();
    expect(within(await row("Alpha rubric")).getByText("Used by 2 questions")).toBeInTheDocument();
    expect(within(await row("Beta rubric")).getByText("Not used")).toBeInTheDocument();
  });

  it("does not show a total points column", async () => {
    wide(); show();
    await row("Alpha rubric");
    expect(screen.queryByRole("columnheader", { name: /Total points/i })).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Used by/i })).toBeInTheDocument();
  });

  it("filters by clicking a count", async () => {
    wide(); show();
    await row("Alpha rubric");
    fireEvent.click(screen.getByRole("button", { name: "1 archived" }));
    expect(screen.getByRole("button", { name: "View Old rubric" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View Alpha rubric" })).not.toBeInTheDocument();
  });

  it("counts mine by author", async () => {
    wide(); show("/rubrics", { currentUserId: 5 });
    expect(await screen.findByRole("button", { name: "2 mine" })).toBeInTheDocument();
  });

  it("disables Edit for an account without a department", async () => {
    wide(); show("/rubrics", { departmentMissing: true });
    expect(within(await row("Alpha rubric")).getByRole("button", { name: "Edit Alpha rubric" })).toBeDisabled();
  });

  it("shows one compact header instead of stacked banners", async () => {
    wide(); show("/rubrics", { roleLabel: "Instructor" });
    await row("Alpha rubric");
    expect(screen.getByText("Question management / Rubrics")).toBeInTheDocument();
    expect(screen.queryByText("Department rubrics")).not.toBeInTheDocument();
  });

  it("drops the separate scale chip from the editor", async () => {
    wide(); show("/rubrics/create");
    await screen.findByLabelText("Rubric name *");
    expect(screen.queryByText("Standard 10-point scale")).not.toBeInTheDocument();
  });

  it("shows the usage count on the Usage tab and no duplicate distribution card", async () => {
    wide(); show("/rubrics/a");
    expect(await screen.findByRole("button", { name: /Usage \(2\)/ })).toBeInTheDocument();
    expect(screen.queryByText("Criterion point distribution")).not.toBeInTheDocument();
  });

  it("keeps editing closed on the detail page and the edit link for an account without a department", async () => {
    wide(); const { unmount } = show("/rubrics/a", { departmentMissing: true });
    expect(await screen.findByRole("button", { name: "Edit rubric" })).toBeDisabled();
    unmount();
    show("/rubrics/a/edit", { departmentMissing: true });
    expect(await screen.findByRole("heading", { name: "Rubric unavailable for editing" })).toBeInTheDocument();
  });
  it("counts sample usage in preview mode", async () => {
    wide();
    render(<MemoryRouter initialEntries={["/rubrics"]}><Routes><Route path="/rubrics" element={<RubricManagementPreviewContent root="/rubrics" />} /></Routes></MemoryRouter>);
    expect(within(await row("Java OOP Essay Rubric")).getByText("Used by 2 questions")).toBeInTheDocument();
  });
});
