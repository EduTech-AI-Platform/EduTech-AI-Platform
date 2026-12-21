import { Bot, CheckCircle2, ClipboardCheck, KeyRound, Mail, UserCheck } from "lucide-react";
import type { ComponentType } from "react";
import { cn } from "@/shared/lib/utils";
import type { InterviewStatus } from "../types/interview.types";

type Actor = "Teacher" | "Candidate" | "AI";

interface FlowStep {
    title: string;
    detail: string;
    actor: Actor;
    statuses: readonly InterviewStatus[];
    icon: ComponentType<{ className?: string }>;
}

const FLOW_STEPS: readonly FlowStep[] = [
    { title: "Create", detail: "The teacher saves their own Gemini key, then invites a candidate for a position.", actor: "Teacher", statuses: [], icon: KeyRound },
    { title: "Invite", detail: "The candidate gets an email with a personal link that works once.", actor: "Candidate", statuses: ["INVITED"], icon: Mail },
    { title: "Accept", detail: "The candidate opens the link, reads what to expect and accepts.", actor: "Candidate", statuses: ["READY"], icon: UserCheck },
    { title: "Interview", detail: "The AI asks one written question at a time, using the teacher's key.", actor: "AI", statuses: ["IN_PROGRESS"], icon: Bot },
    { title: "Report", detail: "The AI writes a draft scorecard: a score per criterion, each backed by a quote.", actor: "AI", statuses: ["REPORTING", "REPORT_FAILED"], icon: ClipboardCheck },
    { title: "Review", detail: "A teacher reads the transcript and the draft, then approves or rejects.", actor: "Teacher", statuses: ["PENDING_REVIEW", "APPROVED", "REJECTED"], icon: CheckCircle2 },
];

const ACTOR_CLASSES: Record<Actor, string> = {
    Teacher: "bg-emerald-50 text-emerald-700",
    Candidate: "bg-sky-50 text-sky-700",
    AI: "bg-violet-50 text-violet-700",
};

interface FlowDiagramProps {
    currentStatus?: InterviewStatus;
}

export function FlowDiagram({ currentStatus }: FlowDiagramProps) {
    const currentIndex = currentStatus === undefined
        ? -1
        : FLOW_STEPS.findIndex((step) => step.statuses.includes(currentStatus));

    return (
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {FLOW_STEPS.map((step, index) => {
                const Icon = step.icon;
                const reached = currentIndex >= 0 && index <= currentIndex;
                const current = index === currentIndex;
                return (
                    <li
                        key={step.title}
                        aria-current={current ? "step" : undefined}
                        className={cn(
                            "rounded-lg border bg-card p-3 text-sm shadow-xs",
                            current && "border-emerald-500 ring-2 ring-emerald-500/30",
                            reached && !current && "border-emerald-200",
                        )}
                    >
                        <div className="flex items-center justify-between">
                            <span className="flex size-7 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                                {index + 1}
                            </span>
                            <Icon className="size-4 text-muted-foreground" />
                        </div>
                        <p className="mt-2 font-semibold">{step.title}</p>
                        <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium", ACTOR_CLASSES[step.actor])}>
                            {step.actor}
                        </span>
                        <p className="mt-2 text-xs text-muted-foreground">{step.detail}</p>
                    </li>
                );
            })}
        </ol>
    );
}
