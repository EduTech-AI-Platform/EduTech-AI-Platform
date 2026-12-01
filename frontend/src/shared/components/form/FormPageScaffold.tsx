import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { cn } from "@/shared/lib/utils";
import type { ComponentProps, FormEventHandler, ReactNode } from "react";
import { FormActions, FormBody, FormFrame } from "./FormLayout";

interface FormPageScaffoldProps extends Omit<ComponentProps<typeof PageScaffold>, "children" | "actions" | "primaryAction" | "fill"> {
  formId: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  actions: ReactNode;
}

export function FormPageScaffold({ formId, onSubmit, children, actions, className, ...page }: FormPageScaffoldProps) {
  return <PageScaffold {...page} fill className={cn("app-form-page um-form", className)}>
    <FormFrame id={formId} onSubmit={onSubmit}>
      <FormBody>{children}</FormBody>
      <FormActions>{actions}</FormActions>
    </FormFrame>
  </PageScaffold>;
}
