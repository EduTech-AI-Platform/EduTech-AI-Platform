import { useState } from "react";
import { focusFirstError, getServerFieldErrors, validateForm, type FieldErrors, type ValidationRules } from "./form-validation";

export function useFormValidation() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const check = (values: Record<string, unknown>, rules: ValidationRules, root?: HTMLElement | null) => {
    const next = validateForm(values, rules);
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => focusFirstError(root ?? null, next));
      return false;
    }
    return true;
  };
  const capture = (error: unknown, root?: HTMLElement | null) => {
    const next = getServerFieldErrors(error);
    setErrors(next);
    if (Object.keys(next).length) { const form = root ?? document.activeElement?.closest("form") ?? null; requestAnimationFrame(() => focusFirstError(form as HTMLElement | null, next)); }
    return next;
  };
  const clear = (name: string) => setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([field]) => field !== name)));
  return { errors, check, capture, setErrors, clear };
}

