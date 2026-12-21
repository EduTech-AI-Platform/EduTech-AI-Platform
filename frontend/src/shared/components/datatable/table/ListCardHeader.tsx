import type { HTMLAttributes, ReactNode } from "react";
import { CardHeader } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

type ListCardHeaderProps = HTMLAttributes<HTMLDivElement> & { summary?: ReactNode };

export function ListCardHeader({ className, summary, children, ...props }: ListCardHeaderProps) {
  return (
    <CardHeader
      className={cn("flex items-center border-b bg-muted/20 px-6 py-3 [.border-b]:pb-3", className)}
      {...props}
    >
      {children}
      {summary && <p aria-live="polite" className="ml-auto whitespace-nowrap text-sm text-muted-foreground">{summary}</p>}
    </CardHeader>
  );
}
