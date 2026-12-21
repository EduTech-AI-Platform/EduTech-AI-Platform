import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { CriterionLevelsEditor } from "../../pages/rubric-management/CriterionLevelsEditor";
import type { RubricLevel } from "../../utils/rubric_levels";

const three: RubricLevel[] = [
  { label: "Not yet", minScore: 0, maxScore: 1.99, description: "" },
  { label: "Meets", minScore: 2, maxScore: 3.74, description: "" },
  { label: "Excellent", minScore: 3.75, maxScore: 5, description: "" },
];

function Controlled({ spy }: { spy: (levels: RubricLevel[]) => void }) {
  const [levels, setLevels] = useState(three);
  return <CriterionLevelsEditor index={1} max={5} levels={levels} onChange={next => { spy(next); setLevels(next); }} />;
}

describe("CriterionLevelsEditor", () => {
  it("keeps a typed decimal point while typing", () => {
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    const minimum = screen.getByLabelText("Criterion 1 level 2 minimum");
    fireEvent.change(minimum, { target: { value: "1." } });
    expect(minimum).toHaveValue("1.");
    fireEvent.change(minimum, { target: { value: "1.5" } });
    expect(minimum).toHaveValue("1.5");
    expect(spy.mock.lastCall![0][1].minScore).toBe(1.5);
  });

  it("shows stored decimals with a dot", () => {
    render(<Controlled spy={vi.fn()} />);
    expect(screen.getByLabelText("Criterion 1 level 1 maximum")).toHaveValue("1.99");
  });

  it("labels the level columns", () => {
    render(<Controlled spy={vi.fn()} />);
    for (const name of ["Level", "From", "To", "Description"])
      expect(screen.getByRole("columnheader", { name })).toBeInTheDocument();
  });

  it("asks before removing all levels", () => {
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove all levels from criterion 1" }));
    expect(spy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep levels" }));
    expect(screen.getByLabelText("Criterion 1 level 1 label")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove all levels from criterion 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove 3 levels" }));
    expect(spy).toHaveBeenLastCalledWith([]);
  });
  it("keeps keyboard focus while confirming level removal", () => {
    render(<Controlled spy={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove all levels from criterion 1" }));
    expect(screen.getByRole("button", { name: "Keep levels" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Keep levels" }));
    expect(screen.getByRole("button", { name: "Remove all levels from criterion 1" })).toHaveFocus();
  });

  it("treats hex and exponent text as invalid", () => {
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    const minimum = screen.getByLabelText("Criterion 1 level 2 minimum");
    fireEvent.change(minimum, { target: { value: "0x1" } });
    expect(spy.mock.lastCall![0][1].minScore).toBeNaN();
    fireEvent.change(minimum, { target: { value: "1e0" } });
    expect(spy.mock.lastCall![0][1].minScore).toBeNaN();
  });
  it("labels the score fields inside each row for narrow screens", () => {
    render(<Controlled spy={vi.fn()} />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(within(row).getByText("From")).toBeInTheDocument();
      expect(within(row).getByText("To")).toBeInTheDocument();
    }
  });
});
