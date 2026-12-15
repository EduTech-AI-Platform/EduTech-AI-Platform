import { Bot, Camera, Clock, EyeOff, PenLine, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import type { InvitationSummary } from "../../types/interview.types";
import { formatDateTime } from "../../utils/format";

interface WelcomePanelProps {
    summary: InvitationSummary;
    accepting: boolean;
    onAccept: () => void;
}

export function WelcomePanel({ summary, accepting, onAccept }: WelcomePanelProps) {
    const [understood, setUnderstood] = useState(false);
    const rules = [
        { icon: PenLine, text: "You answer out loud, one question at a time, and press the button when you are done. You can type instead. You cannot go back to an earlier question, and each answer has a time limit." },
        { icon: Camera, text: "Your camera and your microphone are recorded during the interview, so you need both. The teacher can watch and listen to the recording afterwards." },
        { icon: Clock, text: "Plan for about 15 minutes. If you stop for a long time, the interview closes by itself." },
        { icon: Bot, text: "An AI interviewer asks the questions and reads your answers. It writes a draft report for a teacher." },
        { icon: ShieldCheck, text: "A teacher reads your answers and decides. The AI does not decide anything." },
        { icon: EyeOff, text: "Never type passwords, ID numbers or other private data into an answer." },
    ];

    return (
        <div className="space-y-6">
            <header>
                <p className="text-sm font-medium text-emerald-700">You are invited to an online interview</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">Written interview</h1>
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
            <label className="flex items-start gap-3 rounded-md border bg-slate-50 p-3 text-sm">
                <Checkbox checked={understood} onCheckedChange={(checked) => setUnderstood(checked === true)} aria-label="I understand and agree" />
                <span>
                    I understand that an AI will read my answers, and I agree to continue. If I dictate an answer, that voice is sent
                    to Alibaba Cloud (Singapore) to be turned into text; I can type instead.
                </span>
            </label>
            <Button className="w-full" size="lg" disabled={!understood || accepting} onClick={onAccept}>
                {accepting ? "Accepting..." : "Accept and continue"}
            </Button>
        </div>
    );
}
