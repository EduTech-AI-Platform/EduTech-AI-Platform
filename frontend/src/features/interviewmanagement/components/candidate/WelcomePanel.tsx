import { Bot, Camera, Clock, EyeOff, Mic, ShieldCheck } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { InvitationSummary } from "../../types/interview.types";
import { InterviewBrand } from "./InterviewBrand";
import { formatDateTime } from "../../utils/format";

interface WelcomePanelProps {
    summary: InvitationSummary;
    accepting: boolean;
    onAccept: () => void;
}

export function WelcomePanel({ summary, accepting, onAccept }: WelcomePanelProps) {
    const rules = [
        { icon: Mic, text: "Answer out loud, one question at a time, and press Send answer when you are done. A working microphone is required. You cannot go back to an earlier question, and each answer has a time limit." },
        { icon: Camera, text: "Your interview policy may require camera and microphone recordings for teacher review. You will see the required permissions before starting." },
        { icon: Clock, text: summary.durationMinutes != null ? `Plan for up to ${summary.durationMinutes} minutes. Long inactivity can close the interview.` : "Your interviewer sets the duration. Long inactivity can close the interview." },
        { icon: Bot, text: "An AI interviewer asks the questions and reads your answers. It writes a draft report for a teacher." },
        { icon: ShieldCheck, text: "A teacher reads your answers and decides. The AI does not decide anything." },
        { icon: EyeOff, text: "Never share passwords, ID numbers or other private data in an answer." },
    ];

    return (
        <div className="space-y-6"><InterviewBrand/><div className="prejoin-welcome space-y-6">
            <header>
                <p className="text-sm font-medium text-emerald-700">You are invited to an online interview</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">{summary.title ?? "AI interview"}</h1>
                <p className="mt-1 text-sm text-slate-600">
                    This invitation is valid until {formatDateTime(summary.expiresAt)}.
                </p>
            </header>
            <ul className="space-y-3">
                {rules.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex gap-3 text-sm">
                        <Icon className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span>{text}</span>
                    </li>
                ))}
            </ul>
            <Button className="prejoin-primary" size="lg" disabled={accepting} onClick={onAccept}>
                {accepting ? "Opening setup..." : "Set up devices"}
            </Button>
        </div></div>
    );
}
