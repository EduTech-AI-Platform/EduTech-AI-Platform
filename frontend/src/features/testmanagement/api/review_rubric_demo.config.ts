/** Temporary assessment → rubric binding while the Assessment team completes integration.
 * Only this relationship is mocked. Rubric criteria, authorization and writes still use real APIs.
 * Set enabled=false or remove the entry once Assessment provides the binding.
 */
const enabled = true;
const bindings: Record<string, { rubricId: string; versionNumber: number }> = {
  "f32237a2-6949-421e-adcb-563f7fe9a6d2": {
    rubricId: "08136fee-b6c9-4101-bf8f-3d8beae44cbe",
    versionNumber: 1,
  },
};

export function getDemoReviewRubricBinding(assessmentId: string) {
  return import.meta.env.DEV && enabled ? bindings[assessmentId] : undefined;
}
