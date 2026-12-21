import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssessmentBankAvailability, AssessmentBankScoringDetails, AssessmentBankScoringFields, AssessmentBankWeightField, AssessmentScoringNotice } from "./AssessmentBankScoringFields";
import { formatQuestionPoints, getBankScoringPreview, totalBankWeight, validateBankScoring } from "../utils/assessment-scoring.utils";
import type { AssessmentBankDTO, AssessmentBankQuestionStats } from "../types/assessment";

const stats: AssessmentBankQuestionStats = { bankId: "bank", bankName: "Bank", questionType: "QUIZ",
  availableQuestionCount: 33, availableEasyCount: 15, availableMediumCount: 12, availableHardCount: 6,
  easyMinPoints: 1, easyMaxPoints: 1, mediumMinPoints: 2, mediumMaxPoints: 2, hardMinPoints: 3, hardMaxPoints: 3 };

afterEach(cleanup);

describe("Assessment bank scoring", () => {
  it("accepts decimal percentages totaling exactly 100", () => {
    const banks = [{ weightPercent: 33.33 }, { weightPercent: 33.33 }, { weightPercent: 33.34 }];
    expect(totalBankWeight(banks)).toBe(100);
    expect(validateBankScoring(banks)).toBeNull();
    expect(validateBankScoring([{ weightPercent: 100, easyPoints: null }])).toBeNull();
  });

  it.each([-1, 100.01, 1.001, NaN, Infinity])("rejects invalid weight %s", (weightPercent) => {
    expect(validateBankScoring([{ weightPercent }])).not.toBeNull();
  });

  it("rejects missing weights and totals different from 100", () => {
    expect(validateBankScoring([{ weightPercent: null }])).not.toBeNull();
    expect(validateBankScoring([{ weightPercent: 30 }, { weightPercent: 60 }])).toContain("100%");
    expect(validateBankScoring([{ weightPercent: 30 }, { weightPercent: 80 }])).toContain("100%");
  });

  it.each([0, -1, 0.24, 100.01, 1.001, NaN, Infinity])("rejects invalid points %s", (points) => {
    expect(validateBankScoring([{ weightPercent: 100, mediumPoints: points }])).not.toBeNull();
  });

  it("formats uniform, mixed, absent and unavailable original points", () => {
    expect(formatQuestionPoints(15, 1, 1)).toBe("1 point");
    expect(formatQuestionPoints(15, 1, 3)).toBe("1–3 points");
    expect(formatQuestionPoints(0, null, null)).toBe("No questions");
    expect(formatQuestionPoints(15)).toBe("Points unavailable");
    render(<AssessmentBankAvailability bank={{ easyCount: 2, mediumCount: 1, hardCount: 0 }} stats={{ bankId: "bank", bankName: "Bank", questionType: "QUIZ",
      availableQuestionCount: 3, availableEasyCount: 2, availableMediumCount: 1, availableHardCount: 0,
      easyMinPoints: 1, easyMaxPoints: 2, mediumMinPoints: 1, mediumMaxPoints: 1 }} />);
    expect(screen.getByText("3/3")).toBeInTheDocument();
  });

  it("edits and clears point overrides and disables empty difficulties", () => {
    const onChange = vi.fn();
    const { rerender } = render(<>
      <AssessmentBankScoringFields id="bank" bank={{ easyCount: 2, mediumCount: 0,
        hardCount: 0, easyPoints: 2.5 }} onChange={onChange} />
      <AssessmentBankWeightField id="bank" bank={{ weightPercent: 30 }} onChange={onChange} />
    </>);
    expect(screen.getByLabelText("Easy questions")).toHaveValue(2);
    fireEvent.change(screen.getByLabelText("Easy questions"), { target: { value: "3" } });
    expect(onChange).toHaveBeenLastCalledWith({ easyCount: 3 });
    expect(screen.getByLabelText("Easy points/question")).toHaveValue(2.5);
    expect(screen.getByLabelText("Medium points/question")).toBeDisabled();
    expect(screen.getByLabelText("Assessment weight (%)")).toHaveValue(30);
    fireEvent.change(screen.getByLabelText("Easy points/question"), { target: { value: "3.5" } });
    expect(onChange).toHaveBeenLastCalledWith({ easyPoints: 3.5 });
    fireEvent.change(screen.getByLabelText("Easy points/question"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ easyPoints: null });
    rerender(<>
      <AssessmentBankScoringFields id="bank" bank={{ easyCount: 2, mediumCount: 0,
        hardCount: 0, easyPoints: 4 }} onChange={onChange} />
      <AssessmentBankWeightField id="bank" bank={{ weightPercent: 70 }} onChange={onChange} />
    </>);
    expect(screen.getByLabelText("Easy points/question")).toHaveValue(4);
    expect(screen.getByLabelText("Assessment weight (%)")).toHaveValue(70);
  });

  it("groups question totals and weight validation in a summary", () => {
    render(<AssessmentScoringNotice banks={[
      { weightPercent: 30, easyCount: 1, mediumCount: 1, hardCount: 1 },
      { weightPercent: 60, easyCount: 1, mediumCount: 0, hardCount: 0 },
    ]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Total weight: 90% / 100%");
    expect(screen.getByText("Assessment total: 4/100 questions")).toBeInTheDocument();
  });

  it("keeps the empty summary neutral until a bank is added", () => {
    render(<AssessmentScoringNotice banks={[]} />);
    expect(screen.getByText("Total weight: 0% / 100%")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("accepts 100% plus 0% and shows no weight error", () => {
    const banks = [
      { weightPercent: 100, easyCount: 1, mediumCount: 0, hardCount: 0 },
      { weightPercent: 0, easyCount: 1, mediumCount: 0, hardCount: 0 },
    ];
    expect(validateBankScoring(banks)).toBeNull();
    render(<><AssessmentScoringNotice banks={banks} />
      <AssessmentBankWeightField id="bank" bank={banks[1]} onChange={vi.fn()} /></>);
    expect(screen.getByText("Total weight: 100% / 100%")).toBeInTheDocument();
    expect(screen.getByLabelText("Assessment weight (%)")).toHaveValue(0);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("uses original points until overridden and converts relative points using the bank weight", () => {
    const bank = { easyCount: 5, mediumCount: 2, hardCount: 1, weightPercent: 30 };
    const original = getBankScoringPreview(bank, stats);
    expect(original.rawTotal).toBe(12);
    expect(original.groups[0].points).toBe(1);
    const changed = getBankScoringPreview({ ...bank, easyPoints: 2 }, stats);
    expect(changed.rawTotal).toBe(17);
    expect(changed.groups[0].rawTotal).toBe(10);
    expect(changed.groups[0].weightedPerQuestion).toBeCloseTo(2 / 17 * 30);
    expect(changed.groups.reduce((sum, group) => sum + group.weightedTotal!, 0)).toBeCloseTo(30);
    expect(getBankScoringPreview({ ...bank, weightPercent: 70 }, stats).weightedTotal).toBe(70);
    expect(getBankScoringPreview({ ...bank, weightPercent: 0 }, stats).groups[0].weightedPerQuestion).toBe(0);
  });

  it("does not invent totals for mixed original points and avoids division by zero", () => {
    const bank = { easyCount: 5, mediumCount: 0, hardCount: 0, weightPercent: 100 };
    const mixed = { ...stats, easyMaxPoints: 3 };
    expect(getBankScoringPreview(bank, mixed).rawTotal).toBeNull();
    expect(getBankScoringPreview({ ...bank, easyPoints: 2 }, mixed).rawTotal).toBe(10);
    const empty = getBankScoringPreview({ ...bank, easyCount: 0 }, mixed);
    expect(empty.rawTotal).toBe(0);
    expect(empty.weightedTotal).toBeNull();
    expect(getBankScoringPreview({ ...bank, easyPoints: 1.001 }, stats).rawTotal).toBeNull();
    expect(getBankScoringPreview({ ...bank, easyCount: 3, easyPoints: 0.29 }, stats).rawTotal).toBe(0.87);
  });

  it("updates points and opens a compact summary of selected difficulties", () => {
    function Editor() {
      const [bank, setBank] = useState<AssessmentBankDTO>({ bankId: "bank", bankName: "Bank", questionCount: 5,
        easyCount: 5, mediumCount: 0, hardCount: 0, easyPoints: null, weightPercent: 30, questions: [] });
      return <>
        <AssessmentBankScoringFields id="bank" bank={bank} stats={stats} onChange={(changes) => setBank((current) => ({ ...current, ...changes }))} />
        <AssessmentBankScoringDetails bank={bank} stats={stats} />
      </>;
    }
    render(<Editor />);
    expect(screen.getByLabelText("Easy points/question")).toHaveValue(1);
    expect(screen.getByLabelText("Easy total points")).toHaveTextContent("5 points");
    fireEvent.change(screen.getByLabelText("Easy points/question"), { target: { value: "2" } });
    expect(screen.getByRole("group", { name: /Easy.*5\/15.*2 points/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Easy total points")).toHaveTextContent("10 points");
    fireEvent.click(screen.getByRole("button", { name: "Scoring details" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Total questions:")).toHaveTextContent("Total questions: 5");
    expect(dialog.getByText("Total points:")).toHaveTextContent("Total points: 10");
    expect(dialog.getByRole("row", { name: /^easy / })).toHaveTextContent("5 questions × 2 points");
    expect(dialog.queryByRole("row", { name: /^medium / })).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Close" }));
    fireEvent.change(screen.getByLabelText("Easy points/question"), { target: { value: "" } });
    fireEvent.blur(screen.getByLabelText("Easy points/question"));
    expect(screen.getByLabelText("Easy points/question")).toHaveValue(1);
    expect(screen.getByLabelText("Easy total points")).toHaveTextContent("5 points");
  });
});
