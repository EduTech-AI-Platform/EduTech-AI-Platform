import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RubricManagementPreviewContent } from "./RubricManagementPreviewPage";
import type { PreviewRubric } from "./rubric-preview.data";
import type { RubricGateway } from "../../api/rubric_http.api";

const rubric = (id: string, title: string, archived = false): PreviewRubric => ({ id, owner: "me", shared: false, archived, usage: [], versions: [{ number: 1, title, description: "", date: "2026-12-01", author: "User #5", criteria: [{ id: `${id}-c`, name: "Correctness", description: "", points: "10" }] }] });
const gateway: RubricGateway = { live: true, supportsArchive: true, list: vi.fn().mockResolvedValue([rubric("a", "Alpha rubric"), rubric("b", "Beta rubric"), rubric("c", "Old rubric", true)]), save: vi.fn(), archive: vi.fn(), restore: vi.fn() };

function showLive(path = "/rubrics") {
  return render(<MemoryRouter initialEntries={[path]}><Routes>{["/rubrics", "/rubrics/create"].map(route =>
    <Route key={route} path={route} element={<RubricManagementPreviewContent gateway={gateway} root="/rubrics" />} />)}</Routes></MemoryRouter>);
}
function narrowScreen(narrow: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: narrow && query.includes("max-width"), media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
}
afterEach(() => { narrowScreen(false); });

describe("Rubric UI phase 3", () => {
  it("shows the rubric counts as one compact line instead of three cards", async () => {
    narrowScreen(false);
    showLive();
    const counts = await screen.findByLabelText("Rubric counts");
    expect(counts).toHaveTextContent("2 available");
    expect(counts).toHaveTextContent("1 archived");
    expect(screen.queryByText("Available rubrics")).not.toBeInTheDocument();
  });

  it("puts the number of rubrics beside each status option", async () => {
    narrowScreen(false);
    showLive();
    const status = await screen.findByLabelText("Status");
    expect(within(status).getByRole("option", { name: "Archived (1)" })).toBeInTheDocument();
    expect(within(status).getByRole("option", { name: "Status: Available (2)" })).toBeInTheDocument();
  });

  it("lists rubrics as cards with every action on a narrow screen", async () => {
    narrowScreen(true);
    showLive();
    const list = await screen.findByRole("list", { name: "Rubrics" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const card = within(list).getAllByRole("listitem")[0];
    for (const action of ["View", "Edit", "Duplicate", "Archive"])
      expect(within(card).getByRole("button", { name: `${action} Alpha rubric` })).toBeInTheDocument();
  });

  it("opens the question of a usage row", async () => {
    narrowScreen(false);
    const usage = vi.fn().mockResolvedValue([{ question: "Inheritance", assessment: "Java", version: 2, questionId: "q-1" }]);
    render(<MemoryRouter initialEntries={["/rubrics/a"]}><Routes><Route path="/rubrics/:rubricId" element={<RubricManagementPreviewContent gateway={{ ...gateway, usage }} root="/rubrics" />} /></Routes></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Usage" }));
    expect(await screen.findByRole("link", { name: "Inheritance" })).toHaveAttribute("href", "/question-rubrics/q-1/edit");
  });

  it("does not repeat the scoring rules under the scoring summary", async () => {
    narrowScreen(false);
    showLive("/rubrics/create");
    await screen.findByLabelText("Scoring summary");
    expect(screen.queryByText(/Each criterion must have positive points/)).not.toBeInTheDocument();
  });
});
