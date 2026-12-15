import { createElement, useLayoutEffect, type ComponentType } from "react";

const QUESTION_CATALOG_PATH = /^\/(?:preview\/)?(?:question-banks|essay-question-banks|coding-problems|question-tags|question-tag-groups|question-rubrics|questions|interview-questions)(?:\/|$)/;

export function usesQuestionCatalogTheme(path: string): boolean {
  return QUESTION_CATALOG_PATH.test(path);
}

export function withQuestionCatalogTheme(Component: ComponentType) {
  function ThemedQuestionCatalogPage() {
    useLayoutEffect(() => {
      document.documentElement.classList.add("question-catalog-theme");
      return () => document.documentElement.classList.remove("question-catalog-theme");
    }, []);
    return createElement(Component);
  }
  return ThemedQuestionCatalogPage;
}
