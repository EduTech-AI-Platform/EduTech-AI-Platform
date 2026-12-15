import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RubricManagementPreviewContent } from "./RubricManagementPreviewPage";
import type { PreviewRubric } from "./rubric-preview.data";
import type { RubricGateway } from "../../api/rubric_http.api";
import { mapRubricFromApi } from "../../api/rubric_http.api";

const rubric = (id: string, title: string, kind?: "ASSESSMENT" | "INTERVIEW"): PreviewRubric => ({ id, owner: "me", shared: false, archived: false, usage: [], kind,
  versions: [{ number: 1, title, description: "", date: "2026-12-01", author: "User #5", authorId: 5, criteria: [{ id: `${id}-c`, name: "Communication", description: "", points: "10" }] }] });

function show(gateway: RubricGateway, path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>{["/rubrics", "/rubrics/create", "/rubrics/:rubricId", "/rubrics/:rubricId/edit"].map(route =>
    <Route key={route} path={route} element={<RubricManagementPreviewContent gateway={gateway} root="/rubrics" currentUserId={5} />} />)}</Routes></MemoryRouter>);
}
const gatewayWith = (rubrics: PreviewRubric[], more: Partial<RubricGateway> = {}): RubricGateway =>
  ({ live: true, supportsArchive: true, list: vi.fn().mockResolvedValue(rubrics), save: vi.fn(), archive: vi.fn(), restore: vi.fn(), ...more });

describe("Rubric type", () => {
  it("creates an interview rubric", async () => {
    const save = vi.fn().mockResolvedValue(rubric("r-new", "Backend interview", "INTERVIEW"));
    show(gatewayWith([], { save }), "/rubrics/create");
    const type = await screen.findByRole("radiogroup", { name: "Rubric type" });
    expect(within(type).getByRole("radio", { name: /Grading/ })).toBeChecked();
    fireEvent.click(within(type).getByRole("radio", { name: /Interview/ }));
    fireEvent.change(screen.getByLabelText("Rubric name *"), { target: { value: "Backend interview" } });
    fireEvent.change(screen.getAllByLabelText("Criterion name *")[0], { target: { value: "Communication" } });
    fireEvent.change(screen.getAllByLabelText(/Maximum points/)[0], { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /Create rubric|Save rubric/ }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][1].kind).toBe("INTERVIEW");
  });

  it("shows the type read-only when editing", async () => {
    show(gatewayWith([rubric("r-1", "Backend interview", "INTERVIEW")]), "/rubrics/r-1/edit");
    expect(await screen.findByText("Rubric type: Interview")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Rubric type" })).not.toBeInTheDocument();
  });

  it("marks interview rubrics in the list and filters by type", async () => {
    show(gatewayWith([rubric("r-1", "Java essay rubric"), rubric("r-2", "Backend interview", "INTERVIEW")]), "/rubrics");
    expect(await screen.findAllByText("Java essay rubric")).not.toHaveLength(0);
    expect(screen.getAllByText("Interview", { selector: "span" }).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("combobox", { name: "Type" }), { target: { value: "INTERVIEW" } });
    expect(screen.queryAllByText("Java essay rubric")).toHaveLength(0);
    expect(screen.getAllByText("Backend interview").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("combobox", { name: "Type" }), { target: { value: "ASSESSMENT" } });
    expect(screen.queryAllByText("Backend interview")).toHaveLength(0);
  });

  it("reads the type from the API, defaulting to grading", () => {
    expect(mapRubricFromApi({ id: "a", title: "t", kind: "INTERVIEW" }, []).kind).toBe("INTERVIEW");
    expect(mapRubricFromApi({ id: "b", title: "t" }, []).kind).toBe("ASSESSMENT");
  });
});
