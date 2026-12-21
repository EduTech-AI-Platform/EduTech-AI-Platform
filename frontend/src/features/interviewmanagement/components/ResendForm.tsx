import { Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { Recipient } from "../types/interview.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ResendFormProps {
    defaultName: string;
    busy: boolean;
    onSend: (recipient: Recipient) => void;
}

export function ResendForm({ defaultName, busy, onSend }: ResendFormProps) {
    const [candidateName, setCandidateName] = useState(defaultName);
    const [candidateEmail, setCandidateEmail] = useState("");
    const valid = candidateName.trim().length > 0 && EMAIL_PATTERN.test(candidateEmail.trim());

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (valid) onSend({ candidateName: candidateName.trim(), candidateEmail: candidateEmail.trim() });
    };

    return (
        <form onSubmit={submit} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1">
                <label htmlFor="resend-name" className="text-xs font-medium">Candidate name</label>
                <Input id="resend-name" value={candidateName} maxLength={200} onChange={(event) => setCandidateName(event.target.value)} />
            </div>
            <div className="space-y-1">
                <label htmlFor="resend-email" className="text-xs font-medium">Candidate email</label>
                <Input id="resend-email" type="email" value={candidateEmail} maxLength={254} onChange={(event) => setCandidateEmail(event.target.value)} />
            </div>
            <Button type="submit" disabled={!valid || busy}>
                <Send aria-hidden="true" /> Send a new link
            </Button>
        </form>
    );
}
