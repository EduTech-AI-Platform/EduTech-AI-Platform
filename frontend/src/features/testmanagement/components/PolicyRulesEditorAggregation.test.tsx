import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PolicyRulesEditor } from "@/features/testmanagement/components/PolicyRulesEditor";
import type { PolicyRule } from "@/features/testmanagement/types/exam-policy";

const attempts = (maxAttempts: number): PolicyRule => ({ type: "ATTEMPT_LIMIT", config: { maxAttempts } });

describe("PolicyRulesEditor score across attempts", () => {
  afterEach(cleanup);

  it("asks how to score when several attempts are allowed and none is chosen yet", () => {
    render(<PolicyRulesEditor value={[attempts(3)]} onChange={vi.fn()} />);

    expect(screen.getByLabelText("Score across attempts")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("A choice is required");
  });

  it("adds the rule with the chosen mode", () => {
    const onChange = vi.fn();
    render(<PolicyRulesEditor value={[attempts(3)]} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Score across attempts"), { target: { value: "HIGHEST" } });

    expect(onChange).toHaveBeenCalledWith([attempts(3), { type: "SCORE_AGGREGATION", config: { mode: "HIGHEST" } }]);
  });

  it("does not ask for a single attempt", () => {
    render(<PolicyRulesEditor value={[attempts(1)]} onChange={vi.fn()} />);

    expect(screen.queryByLabelText("Score across attempts")).toBeNull();
  });

  it("forgets the choice when the attempt limit drops to one", () => {
    const onChange = vi.fn();
    render(
      <PolicyRulesEditor
        value={[attempts(3), { type: "SCORE_AGGREGATION", config: { mode: "FIRST" } }]}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "1" } });

    expect(onChange).toHaveBeenLastCalledWith([attempts(1)]);
  });
});
