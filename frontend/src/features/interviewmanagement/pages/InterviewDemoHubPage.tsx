import { useQueryClient } from "@tanstack/react-query";
import { Database, Play, RotateCcw, UserRound, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { demoControls } from "../api/demo/interview.demo.api";
import { loadSampleData } from "../api/demo/demoSeed";
import { DemoMailbox } from "../components/DemoMailbox";
import { DemoNotice } from "../components/DemoNotice";
import { FlowDiagram } from "../components/FlowDiagram";
import { INTERVIEW_PATHS } from "../constants/interview.constants";
import { interviewKeys, useDemoMailbox } from "../hooks/useInterviewQueries";

const WALKTHROUGH = [
    "Open the teacher view and look at the three sample interviews.",
    "Press New interview and invite a candidate. Nothing is emailed, the mail shows up in the demo mailbox below.",
    "Open the link from the mailbox in a second tab. That tab is the candidate.",
    "Answer the questions as the candidate. The AI asks the next question after each answer.",
    "Go back to the teacher tab. The report appears by itself. Read the answers, then approve or reject.",
];

export default function InterviewDemoHubPage() {
    const client = useQueryClient();
    const { data: mails = [] } = useDemoMailbox();

    const refresh = () => client.invalidateQueries({ queryKey: interviewKeys.all });
    const loadSamples = () => {
        loadSampleData();
        void refresh();
    };
    const startFresh = () => {
        demoControls.reset();
        void refresh();
    };

    return (
        <div className="mx-auto min-h-screen max-w-6xl space-y-8 bg-slate-50 px-4 py-8 text-slate-900">
            <header className="space-y-3">
                <p className="text-sm font-medium text-emerald-700">EduTech AI Platform · Interview service</p>
                <h1 className="text-3xl font-semibold tracking-tight">AI interviews: AI first, a teacher decides</h1>
                <p className="max-w-3xl text-slate-600">
                    A teacher invites a candidate. An AI interviewer asks written questions and writes a draft report.
                    A teacher reads the real answers and makes the final decision. This page lets you try the whole flow.
                </p>
                <DemoNotice />
            </header>

            <section aria-labelledby="flow-title" className="space-y-3">
                <h2 id="flow-title" className="text-lg font-semibold">How it works</h2>
                <FlowDiagram />
            </section>

            <section className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Try it yourself</CardTitle>
                        <CardDescription>Follow these steps. You play the teacher and the candidate.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <ol className="list-decimal space-y-2 pl-5 text-sm">
                            {WALKTHROUGH.map((step) => <li key={step}>{step}</li>)}
                        </ol>
                        <div className="flex flex-wrap gap-2">
                            <Button asChild>
                                <Link to={INTERVIEW_PATHS.teacher}><Users aria-hidden="true" /> Open the teacher view</Link>
                            </Button>
                            <Button variant="outline" onClick={loadSamples}>
                                <Database aria-hidden="true" /> Load sample data
                            </Button>
                            <Button variant="ghost" onClick={startFresh}>
                                <RotateCcw aria-hidden="true" /> Start fresh
                            </Button>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>What the team built</CardTitle>
                        <CardDescription>The backend behind these screens already exists.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <p className="flex gap-2"><Play className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" /> Invitation by email with a one-time link that expires.</p>
                        <p className="flex gap-2"><UserRound className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" /> Each teacher uses their own Gemini key, stored encrypted.</p>
                        <p className="flex gap-2"><Play className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" /> If the AI is down the candidate can retry and loses nothing.</p>
                        <p className="flex gap-2"><Play className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" /> The report is written in the background and retried on failure.</p>
                        <p className="flex gap-2"><Play className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" /> Answers are treated as data, so a candidate cannot give the AI orders.</p>
                    </CardContent>
                </Card>
            </section>

            <DemoMailbox mails={mails} />
        </div>
    );
}
