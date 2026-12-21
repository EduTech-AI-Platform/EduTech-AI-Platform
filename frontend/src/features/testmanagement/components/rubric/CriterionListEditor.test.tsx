import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { CriterionListEditor } from "./CriterionListEditor";
import type { Criterion } from "../../pages/rubric-management/rubric-preview.data";

const three = (): Criterion[] => [
  { id: "a", name: "Accuracy", description: "", points: "5", levels: [
    { label: "Low", minScore: 0, maxScore: 2.49, description: "" }, { label: "High", minScore: 2.5, maxScore: 5, description: "" }] },
  { id: "b", name: "Reasoning", description: "", points: "3" },
  { id: "c", name: "Clarity", description: "", points: "2" },
];

function Editor({ initial = three(), showIncomplete = false }: { initial?: Criterion[]; showIncomplete?: boolean }) {
  const [criteria, setCriteria] = useState(initial);
  return <CriterionListEditor criteria={criteria} onChange={setCriteria} showIncomplete={showIncomplete} />;
}
const expanded = () => screen.getAllByRole("button", { expanded: true });

describe("CriterionListEditor", () => {
  it("opens only one criterion at a time", () => {
    render(<Editor />);
    expect(expanded()).toHaveLength(1);
    expect(screen.getByLabelText("Criterion name *")).toHaveValue("Accuracy");
    fireEvent.click(screen.getByRole("button", { name: "Criterion 2: Reasoning" }));
    expect(expanded()).toHaveLength(1);
    expect(screen.getByLabelText("Criterion name *")).toHaveValue("Reasoning");
  });

  it("opens a newly added criterion", () => {
    render(<Editor />);
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));
    expect(screen.getByRole("button", { name: "Criterion 4: Untitled criterion" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Criterion name *")).toHaveValue("");
  });

  it("opens the previous criterion after removing the open one", () => {
    render(<Editor />);
    fireEvent.click(screen.getByRole("button", { name: "Criterion 3: Clarity" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove criterion 3" }));
    expect(screen.getByRole("button", { name: "Criterion 2: Reasoning" })).toHaveAttribute("aria-expanded", "true");
  });

  it("summarises points, weight and levels in the collapsed row", () => {
    render(<Editor />);
    expect(within(screen.getByRole("region", { name: "Criterion 2" })).getByText("3 pts · 30% · no levels")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Criterion 1" })).getByText("5 pts · 50% · 2 levels")).toBeInTheDocument();
  });

  it("collapses the open criterion without opening another", () => {
    render(<Editor />);
    fireEvent.click(screen.getByRole("button", { name: "Criterion 1: Accuracy" }));
    expect(screen.queryAllByRole("button", { expanded: true })).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Criterion 2: Reasoning" }));
    fireEvent.click(screen.getByRole("button", { name: "Criterion 2: Reasoning" }));
    expect(screen.queryAllByRole("button", { expanded: true })).toHaveLength(0);
  });

  it("marks incomplete criteria when asked", () => {
    const initial = [...three(), { id: "d", name: "", description: "", points: "" }];
    const { rerender } = render(<Editor initial={initial} />);
    expect(screen.queryByText("Incomplete")).not.toBeInTheDocument();
    rerender(<Editor initial={initial} showIncomplete />);
    expect(within(screen.getByRole("region", { name: "Criterion 4" })).getByText("Incomplete")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Criterion 1" })).queryByText("Incomplete")).not.toBeInTheDocument();
  });
  it("marks criteria that validation would reject and announces it", () => {
    const initial = [{ id: "x", name: "Too many", description: "", points: "12" }, { id: "y", name: "Decimals", description: "", points: "1.234" }, { id: "z", name: "Exponent", description: "", points: "1e1" }];
    render(<Editor initial={initial} showIncomplete />);
    for (const n of [1, 2, 3]) expect(within(screen.getByRole("region", { name: `Criterion ${n}` })).getByText("Incomplete")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criterion 1: Too many, incomplete" })).toBeInTheDocument();
  });
});


describe("interview criterion targets", () => {
  it("keeps competence targets separate from score bands and saves all six levels", () => {
    function Editor() {
      const [criteria, setCriteria] = useState<Criterion[]>(three());
      return <CriterionListEditor criteria={criteria} onChange={setCriteria} showTargetLevel />;
    }
    render(<Editor />);
    const selector = screen.getByLabelText("Target competence level");
    for (const [value, label] of [["INTERN", "Intern"], ["FRESHER", "Fresher"], ["JUNIOR", "Junior"], ["MIDDLE", "Middle"], ["SENIOR", "Senior"], ["TEAM_LEAD", "Team Lead"]]) {
      fireEvent.change(selector, { target: { value } });
      expect(screen.getByText(`Target: ${label}`, { exact: false })).toBeInTheDocument();
    }
    expect(screen.getByDisplayValue("Low")).toBeInTheDocument();
    expect(screen.getByDisplayValue("High")).toBeInTheDocument();
    fireEvent.change(selector, { target: { value: "" } });
    expect(within(screen.getByRole("region", { name: "Criterion 1" })).getByText("Target: Not specified", { exact: false })).toBeInTheDocument();
  });
  it("does not expose interview seniority in shared essay criteria", () => {
    render(<CriterionListEditor criteria={three()} onChange={() => {}} />);
    expect(screen.queryByLabelText("Target competence level")).not.toBeInTheDocument();
  });
});
