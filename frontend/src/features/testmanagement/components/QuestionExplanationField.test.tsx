import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { QuestionExplanationField } from "./QuestionExplanationField";

it("keeps an empty explanation collapsed until requested", () => {
  render(<QuestionExplanationField id="explanation" value="" maxLength={1000} onChange={vi.fn()} />);

  expect(screen.getByRole("button", { name: "Add explanation" })).toBeInTheDocument();
  expect(screen.queryByRole("textbox", { name: "Question content" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Add explanation" }));

  expect(screen.getByRole("textbox", { name: "Question content" })).toBeInTheDocument();
});

it("shows an existing explanation when editing", () => {
  render(<QuestionExplanationField id="explanation" value="Existing explanation" maxLength={1000} onChange={vi.fn()} />);

  expect(screen.getByRole("textbox", { name: "Question content" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add explanation" })).not.toBeInTheDocument();
});
