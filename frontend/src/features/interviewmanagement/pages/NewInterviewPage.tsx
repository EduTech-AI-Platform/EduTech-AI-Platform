import { TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
    DEFAULT_DEPARTMENT_ID,
    INTERVIEW_PATHS,
    POSITION_MAX_LENGTH,
    QUESTION_COUNT,
} from "../constants/interview.constants";
import { useAiSettings, useCreateInterview } from "../hooks/useInterviewQueries";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NewInterviewPage() {
    const navigate = useNavigate();
    const { data: settings } = useAiSettings();
    const create = useCreateInterview();
    const [candidateName, setCandidateName] = useState("");
    const [candidateEmail, setCandidateEmail] = useState("");
    const [position, setPosition] = useState("");
    const [questionCount, setQuestionCount] = useState<number>(QUESTION_COUNT.default);

    const keyMissing = settings !== undefined && ![...settings.ownKeys, ...settings.systemKeys].some((key) => key.configured);
    const valid =
        candidateName.trim().length > 0 &&
        EMAIL_PATTERN.test(candidateEmail.trim()) &&
        position.trim().length > 0 &&
        questionCount >= QUESTION_COUNT.min &&
        questionCount <= QUESTION_COUNT.max;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!valid || keyMissing) return;
        create.mutate(
            {
                departmentId: DEFAULT_DEPARTMENT_ID,
                participantId: crypto.randomUUID(),
                candidateName: candidateName.trim(),
                candidateEmail: candidateEmail.trim(),
                position: position.trim(),
                questionCount,
            },
            { onSuccess: (created) => navigate(INTERVIEW_PATHS.teacherDetail(created.id)) },
        );
    };

    return (
        <div className="mx-auto max-w-2xl space-y-6">
            <header>
                <h1 className="text-2xl font-semibold tracking-tight">New interview</h1>
                <p className="text-sm text-muted-foreground">The candidate gets an email with a private link.</p>
            </header>

            {keyMissing && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>Set up the AI first</AlertTitle>
                    <AlertDescription>
                        The AI interviewer needs a key, yours or the system's. <Link className="underline" to={INTERVIEW_PATHS.teacherSettings}>Open Settings</Link>.
                    </AlertDescription>
                </Alert>
            )}

            <Card>
                <CardContent className="pt-6">
                    <form onSubmit={submit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="candidate-name" className="text-sm font-medium">Candidate name</label>
                            <Input id="candidate-name" value={candidateName} maxLength={200} onChange={(event) => setCandidateName(event.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="candidate-email" className="text-sm font-medium">Candidate email</label>
                            <Input id="candidate-email" type="email" value={candidateEmail} maxLength={254} onChange={(event) => setCandidateEmail(event.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="position" className="text-sm font-medium">Position</label>
                            <Input id="position" value={position} maxLength={POSITION_MAX_LENGTH} placeholder="Junior Java Developer" onChange={(event) => setPosition(event.target.value)} />
                            <p className="text-xs text-muted-foreground">The AI writes its questions for this position.</p>
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="question-count" className="text-sm font-medium">Number of questions</label>
                            <Input
                                id="question-count"
                                type="number"
                                className="w-28"
                                min={QUESTION_COUNT.min}
                                max={QUESTION_COUNT.max}
                                value={questionCount}
                                onChange={(event) => setQuestionCount(Number(event.target.value))}
                            />
                            <p className="text-xs text-muted-foreground">Between {QUESTION_COUNT.min} and {QUESTION_COUNT.max}.</p>
                        </div>
                        <div className="flex gap-2">
                            <Button type="submit" disabled={!valid || keyMissing || create.isPending}>
                                {create.isPending ? "Sending..." : "Send invitation"}
                            </Button>
                            <Button type="button" variant="ghost" asChild>
                                <Link to={INTERVIEW_PATHS.teacher}>Cancel</Link>
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
