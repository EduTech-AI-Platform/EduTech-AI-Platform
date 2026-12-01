import { cn } from "@/shared/lib/utils";
import type { ComponentProps, ReactNode } from "react";
import "./form-layout.css";

export function FormBody({ className, ...props }: ComponentProps<"div">) {
  return <div tabIndex={0} role="region" aria-label="Form fields" className={cn("app-form-body", className)} {...props} />;
}

export function FormActions({ className, children, ...props }: ComponentProps<"div">) {
  return <div role="group" aria-label="Form actions" className={cn("app-form-actions", className)} {...props}>{children}</div>;
}

/** Bounded form: header/actions stay visible while only its body scrolls. */
export function FormFrame({ className, ...props }: ComponentProps<"form">) {
  return <form className={cn("app-form-frame", className)} {...props} />;
}

export interface FormContentProps {
  children: ReactNode;
  actions: ReactNode;
}
