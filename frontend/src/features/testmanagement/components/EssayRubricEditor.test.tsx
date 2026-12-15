import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { EssayRubricEditor } from "./EssayRubricEditor";
import type { RubricCriterionDTO } from "../types";

const loaded: RubricCriterionDTO[] = [{ criterionId: "0b7c1a52-8f4e-4c55-9a4f-5d2f1f7f2a11", displayOrder: 1, name: "Content", description: "Main ideas", maxScore: 10,
  levels: [{ label: "Weak", minScore: 0, maxScore: 4.99, description: "" }, { label: "Strong", minScore: 5, maxScore: 10, description: "" }] }];

describe("EssayRubricEditor", () => {
  it("shows criteria loaded after mount", () => {
    const { rerender } = render(<EssayRubricEditor questionContent="Q" title="" criteria={[]} onChange={vi.fn()} />);
    rerender(<EssayRubricEditor questionContent="Q" title="Essay" criteria={loaded} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Criterion name *")).toHaveValue("Content");
  });

  it("keeps levels when saving", () => {
    const onChange = vi.fn();
    render(<EssayRubricEditor questionContent="Q" title="Essay" criteria={loaded} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Criterion name *"), { target: { value: "Content and ideas" } });
    const sent = onChange.mock.lastCall![0].rubricCriteria as RubricCriterionDTO[];
    expect(sent[0]).toMatchObject({ name: "Content and ideas", maxScore: 10, criterionId: loaded[0].criterionId });
    expect(sent[0].levels?.map(level => level.label)).toEqual(["Weak", "Strong"]);
  });

  it("keeps a decimal point typed into the points field", () => {
    render(<EssayRubricEditor questionContent="Q" title="Essay" criteria={loaded} onChange={vi.fn()} />);
    const points = screen.getByLabelText("Maximum points *");
    fireEvent.change(points, { target: { value: "7." } });
    expect(points).toHaveValue("7.");
  });
  it("marks incomplete criteria after a failed save", () => {
    const missing: RubricCriterionDTO[] = [...loaded, { displayOrder: 2, name: "", description: "", maxScore: 0, levels: [] }];
    render(<EssayRubricEditor questionContent="Q" title="Essay" criteria={missing} onChange={vi.fn()} showIncomplete />);
    expect(within(screen.getByRole("region", { name: "Criterion 2" })).getByText("Incomplete")).toBeInTheDocument();
  });
});
