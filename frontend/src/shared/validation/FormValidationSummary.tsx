import { fieldLabel, type FieldErrors } from "./form-validation";

export function FormValidationSummary({ errors }: { errors: FieldErrors }) {
  if (!Object.keys(errors).length) return null;
  return <div role="alert" tabIndex={-1} data-form-error-summary className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
    <p>Please correct the following fields:</p>
    <ul className="mt-1 list-inside list-disc">{Object.entries(errors).map(([field, messages]) => <li key={field}>{fieldLabel(field)}: {messages.join(" ")}</li>)}</ul>
  </div>;
}
