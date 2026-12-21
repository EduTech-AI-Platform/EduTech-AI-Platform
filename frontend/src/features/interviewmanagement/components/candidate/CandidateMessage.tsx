import { CheckCircle2, CircleAlert, Settings2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

type MessageTone = "success" | "problem" | "setup";

const TONE: Record<MessageTone, { icon: LucideIcon; classes: string }> = {
    setup: { icon: Settings2, classes: "bg-blue-50 text-blue-800" },
    success: { icon: CheckCircle2, classes: "bg-emerald-50 text-emerald-700" },
    problem: { icon: CircleAlert, classes: "bg-amber-50 text-amber-700" },
};

interface CandidateMessageProps {
    tone: MessageTone;
    title: string;
    children: ReactNode;
    action?: ReactNode;
}

export function CandidateMessage({ tone, title, children, action }: CandidateMessageProps) {
    const { icon: Icon, classes } = TONE[tone];
    return (
        <div className="space-y-4 text-center" role={tone === "problem" ? "alert" : "status"}>
            <span className={cn("mx-auto flex size-14 items-center justify-center rounded-full", classes)}>
                <Icon className="size-7" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <div className="mx-auto max-w-md space-y-2 text-sm leading-6 text-slate-600">{children}</div>
            {action}
        </div>
    );
}
