import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { usesQuestionCatalogTheme, withQuestionCatalogTheme } from "./QuestionCatalogTheme";

afterEach(cleanup);

it("scopes the blue theme to question catalog routes", () => {
  expect(usesQuestionCatalogTheme("/question-banks/:bankId/edit")).toBe(true);
  expect(usesQuestionCatalogTheme("/essay-question-banks")).toBe(true);
  expect(usesQuestionCatalogTheme("/coding-problems/banks/:bankId")).toBe(true);
  expect(usesQuestionCatalogTheme("/interview-questions")).toBe(true);
  expect(usesQuestionCatalogTheme("/preview/question-tags")).toBe(true);
  expect(usesQuestionCatalogTheme("/assessments")).toBe(false);
});

it("applies the theme to dialogs through the document and removes it after leaving", () => {
  const Themed = withQuestionCatalogTheme(() => <p>Catalog</p>);
  const view = render(<Themed />);
  expect(document.documentElement).toHaveClass("question-catalog-theme");
  view.unmount();
  expect(document.documentElement).not.toHaveClass("question-catalog-theme");
});
