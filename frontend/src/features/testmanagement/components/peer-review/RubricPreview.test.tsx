import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RubricPreview } from "./RubricPreview";
import { reviewDisplayLabel } from "../../utils/review_display.utils";

describe("Review display labels", () => {
  it("hides rubric UUIDs while retaining its version and criterion names", () => {
    const id = "e0121220-0000-4000-8000-000000000010";
    render(<RubricPreview rubric={{ id, name: `Rubric ${id}`, versions: [{ number: 1,
      criteria: [{ id: "criterion", name: "Technical correctness", description: "Use the rubric", maxScore: 10 }],
    }] }} versionNumber={1} />);
    const preview = screen.getByRole("region", { name: "Rubric preview" });
    expect(preview).not.toHaveTextContent(id);
    expect(preview).toHaveTextContent("Version 1");
    expect(preview).toHaveTextContent("Technical correctness");
  });
  it("retains real names and readable review codes and replaces a bare UUID", () => {
    expect(reviewDisplayLabel("Java essay rubric", "Assessment rubric")).toBe("Java essay rubric");
    expect(reviewDisplayLabel("REV-001", "Assigned review")).toBe("REV-001");
    expect(reviewDisplayLabel("e0121220-0000-4000-8000-000000000010", "Assigned review")).toBe("Assigned review");
  });
});
