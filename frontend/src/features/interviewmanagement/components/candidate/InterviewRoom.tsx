import { Bot, Loader2, LogOut, RefreshCw, SendHorizonal, TriangleAlert } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Progress } from "@/shared/components/ui/progress";
import { Textarea } from "@/shared/components/ui/textarea";
import { ANSWER_MAX_LENGTH, NO_PRESSURE_LIMITS } from "../../constants/interview.constants";
import { useDictation } from "../../hooks/useDictation";
import { useQuestionVoice } from "../../hooks/useQuestionVoice";
import { useMicLevel } from "../../hooks/useMicLevel";
import type { AnswerMeta, CandidateInterview } from "../../types/interview.types";
import { DictationControls } from "./DictationControls";
import { QuestionVoiceControls } from "./QuestionVoiceControls";
import { TimeLeft } from "./TimeLeft";
import { VoiceAnswerPanel } from "./VoiceAnswerPanel";

interface InterviewRoomProps {
    interview: CandidateInterview;
    busy: boolean;
    problem: string | null;
    onAnswer: (answer: string, meta?: AnswerMeta) => void;
    onRetryQuestion: () => void;
    onFinish: () => void;
    onSpeak: () => Promise<Blob>;
    onTranscribe: (audio: Blob) => Promise<string>;
    stream?: MediaStream | null;
}

const PERCENT = 100;

export function InterviewRoom({ interview, busy, problem, onAnswer, onRetryQuestion, onFinish, onSpeak, onTranscribe, stream = null }: InterviewRoomProps) {
    const [answer, setAnswer] = useState("");
    const [typingFor, setTypingFor] = useState<number | null>(null);
    const [typingReason, setTypingReason] = useState<string | null>(null);
    const level = useMicLevel(stream);
    const [confirmingLeave, setConfirmingLeave] = useState(false);
    const question = interview.currentQuestion;
    const trimmed = answer.trim();
    const canSend = question !== null && trimmed.length > 0 && !busy;
    const currentNumber = question?.number ?? interview.answeredCount + 1;
    const voice = useQuestionVoice({ questionNumber: question?.number ?? null, available: interview.voiceAvailable, load: onSpeak });

    const addDictated = (text: string) => setAnswer((current) => `${current.trim()} ${text}`.trim().slice(0, ANSWER_MAX_LENGTH));
    const dictation = useDictation({ available: interview.dictationAvailable, transcribe: onTranscribe, onText: addDictated });

    const voiceMode = stream !== null && interview.dictationAvailable && typingFor !== (question?.number ?? null);
    const limits = {
        silencePromptSeconds: interview.silencePromptSeconds ?? NO_PRESSURE_LIMITS.silencePromptSeconds,
        answerLimitSeconds: interview.answerLimitSeconds ?? NO_PRESSURE_LIMITS.answerLimitSeconds,
        maxRepeats: interview.maxQuestionRepeats ?? NO_PRESSURE_LIMITS.maxRepeats,
    };

    const send = () => {
        if (!canSend) return;
        onAnswer(trimmed);
        setAnswer("");
    };
    const sendWithShortcut = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) send();
    };

    return (
        <div className="space-y-5">
            <header className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                    <h1 className="text-lg font-semibold">{interview.position ?? "Written interview"}</h1>
                    <p className="text-sm text-slate-600" aria-live="polite">
                        Question {Math.min(currentNumber, interview.questionCount)} of {interview.questionCount}
                    </p>
                </div>
                <Progress value={(interview.answeredCount / interview.questionCount) * PERCENT} aria-label="Interview progress" />
                <TimeLeft endsAt={interview.endsAt} />
            </header>

            {problem && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>{problem}</AlertTitle>
                    {interview.awaitingQuestion && (
                        <AlertDescription>Your last answer is saved. Press the button to get the next question.</AlertDescription>
                    )}
                </Alert>
            )}

            <section aria-label="Interviewer" className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                    <Bot className="size-5" aria-hidden="true" />
                </span>
                <div className="min-h-12 rounded-2xl rounded-tl-sm bg-violet-50 px-4 py-3 text-sm leading-relaxed">
                    {question && !busy && question.text}
                    {busy && (
                        <span role="status" className="flex items-center gap-2 text-slate-600">
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> The interviewer is thinking...
                        </span>
                    )}
                    {!question && !busy && interview.awaitingQuestion && "The next question is not ready yet."}
                </div>
            </section>

            {interview.voiceAvailable && question && !busy && !voiceMode && (
                <QuestionVoiceControls
                    state={voice.state}
                    notice={voice.notice}
                    autoPlay={voice.autoPlay}
                    onListen={voice.listen}
                    onStop={voice.stop}
                    onToggleAutoPlay={voice.toggleAutoPlay}
                />
            )}

            {interview.awaitingQuestion && !busy ? (
                <Button className="w-full" onClick={onRetryQuestion}>
                    <RefreshCw aria-hidden="true" /> Get the next question
                </Button>
            ) : voiceMode && question && !busy ? (
                <VoiceAnswerPanel
                    key={question.number}
                    reading={voice.state !== "idle"}
                    readingExpected={interview.voiceAvailable && voice.autoPlay}
                    canHear
                    level={level}
                    limits={limits}
                    transcribe={onTranscribe}
                    onSubmit={(text, meta) => onAnswer(text, meta)}
                    onRepeat={voice.listen}
                    onFallback={(reason) => {
                        setTypingReason(reason || null);
                        setTypingFor(question.number);
                    }}
                />
            ) : (
                <div className="space-y-2">
                    {typingReason && <p role="alert" className="text-sm text-rose-700">{typingReason}</p>}
                    <label htmlFor="candidate-answer" className="text-sm font-medium">Your answer</label>
                    <Textarea
                        id="candidate-answer"
                        value={answer}
                        maxLength={ANSWER_MAX_LENGTH}
                        disabled={busy || !question}
                        rows={6}
                        placeholder="Write your answer here. Press Ctrl+Enter to send."
                        onChange={(event) => setAnswer(event.target.value)}
                        onKeyDown={sendWithShortcut}
                    />
                    {interview.dictationAvailable && question && (
                        <DictationControls
                            state={dictation.state}
                            seconds={dictation.seconds}
                            notice={dictation.notice}
                            disabled={busy}
                            onStart={dictation.start}
                            onStop={dictation.stop}
                        />
                    )}
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{answer.length}/{ANSWER_MAX_LENGTH}</span>
                        <Button onClick={send} disabled={!canSend}>
                            <SendHorizonal aria-hidden="true" /> Send answer
                        </Button>
                    </div>
                </div>
            )}

            <footer className="border-t pt-4">
                {confirmingLeave ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>Leave now? Your answers so far are still sent to the teacher.</span>
                        <span className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => setConfirmingLeave(false)}>Keep going</Button>
                            <Button size="sm" variant="destructive" disabled={busy} onClick={onFinish}>Leave interview</Button>
                        </span>
                    </div>
                ) : (
                    <Button variant="ghost" size="sm" className="text-slate-600" onClick={() => setConfirmingLeave(true)}>
                        <LogOut aria-hidden="true" /> Finish early
                    </Button>
                )}
            </footer>
        </div>
    );
}
