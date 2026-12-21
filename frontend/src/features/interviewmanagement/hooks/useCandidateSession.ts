import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { interviewApi } from "../api/interview.api";
import { HTTP, InterviewApiError, messageOf, statusOf } from "../api/interview.errors";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import type { AnswerMeta, CandidateInterview, ConsentCode } from "../types/interview.types";

type StartRecording = { stop: () => Promise<void>; restart: () => Promise<boolean> };
const SLOT_WAIT_MS = 180_000;
const LINK_GONE_STATUSES: readonly number[] = [HTTP.notFound, HTTP.gone];

function transientTransport(error: unknown) {
    return error instanceof InterviewApiError && [0, 500, 502, 503, 504].includes(error.status);
}

function isLinkGone(error: unknown): boolean {
    const status = statusOf(error);
    return status !== null && LINK_GONE_STATUSES.includes(status);
}

async function waitForSlot(check: () => Promise<{ ready: boolean }>, current: () => boolean, deadline: number) {
    while (current()) {
        await new Promise(resolve => window.setTimeout(resolve, 5000 + Math.random() * 1500));
        if (!current() || Date.now() >= deadline) break;
        try {
            if ((await check()).ready && current() && Date.now() < deadline) return;
        } catch (error) {
            const status = statusOf(error);
            if (status && status < 500) throw error;
        }
    }
    throw new Error("All interview slots are still busy. Your interview has not started. Try again in a few minutes.");
}

function storedToken(): string | null {
    return sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY);
}

export function useCandidateSession(inviteToken: string | null, onInvitationAccepted?: () => void) {
    const client = useQueryClient();
    const [accessToken, setAccessToken] = useState<string | null>(storedToken);
    const [acceptedInvitation, setAcceptedInvitation] = useState<string | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [blockedReference, setBlockedReference] = useState<{ invitation: string | null; access: string | null } | null>(null);
    const [goneReference, setGoneReference] = useState<{ invitation: string | null; access: string | null } | null>(null);
    const previewing = inviteToken !== null && (!accessToken || inviteToken !== acceptedInvitation);
    const currentReference = { invitation: previewing ? inviteToken : null, access: previewing ? null : accessToken };
    const viewKey = ["candidate", accessToken] as const;

    const [waitingForSlot, setWaitingForSlot] = useState(false);
    const [pausedSeconds, setPausedSeconds] = useState<number | null>(null);
    const generation = useRef(0);
    const waiting = useRef(0);
    useEffect(() => {
        const id = ++generation.current;
        waiting.current = 0;
        setWaitingForSlot(false);
        return () => { generation.current = id + 1; };
    }, [accessToken, inviteToken]);

    async function withCapacity<T>(request: () => Promise<T>, resume?: () => Promise<T>): Promise<T> {
        const current = generation.current;
        try {
            return await request();
        } catch (error) {
            if (current !== generation.current || statusOf(error) !== 423 || !interviewApi.candidateAvailability || !accessToken) throw error;
            waiting.current++;
            const end = view.data?.endsAt;
            setPausedSeconds(end ? Math.max(0, Math.ceil((Date.parse(end) - Date.now()) / 1000)) : 0);
            try {
                let delay = 0;
                while (current === generation.current) {
                    if (delay) await new Promise(resolve => window.setTimeout(resolve, delay));
                    if (current !== generation.current) break;
                    delay = 2500 + Math.random() * 1000;
                    let state;
                    try {
                        state = await interviewApi.candidateAvailability(accessToken);
                    } catch (pollError) {
                        const status = statusOf(pollError);
                        if (status && status >= 400 && status < 500) throw pollError;
                        continue;
                    }
                    if (current !== generation.current) break;
                    setPausedSeconds(state.remainingSeconds ?? 0);
                    if (!state.ready) continue;
                    try {
                        const result = await (resume ?? request)();
                        if (!resume) await client.refetchQueries({ queryKey: viewKey, exact: true });
                        return result;
                    } catch (retryError) {
                        if (statusOf(retryError) !== 423) throw retryError;
                        delay = 250;
                    }
                }
                throw error;
            } finally {
                if (current === generation.current && --waiting.current === 0) setPausedSeconds(null);
            }
        }
    }

    const nextQuestion = () => interviewApi.candidateQuestion(accessToken ?? "");
    const forget = () => {
        sessionStorage.removeItem(CANDIDATE_TOKEN_STORAGE_KEY);
        setAccessToken(null);
        setAcceptedInvitation(null);
    };

    const preview = useQuery({
        queryKey: ["candidate", "preview", inviteToken],
        queryFn: () => interviewApi.previewInvitation(inviteToken ?? ""),
        enabled: previewing,
        retry: false,
    });

    const view = useQuery({
        queryKey: viewKey,
        queryFn: async () => {
            try {
                return await interviewApi.candidateView(accessToken ?? "");
            } catch (error) {
                if (isLinkGone(error)) {
                    sessionStorage.removeItem(CANDIDATE_TOKEN_STORAGE_KEY);
                }
                throw error;
            }
        },
        enabled: (query) => accessToken !== null && !previewing && !query.state.data?.replay,
        retry: false,
    });

    const handleFailure = (error: unknown) => {
        if (statusOf(error) === HTTP.forbidden) {
            setBlockedReference(currentReference);
            setProblem(messageOf(error));
            return;
        }
        if (isLinkGone(error)) {
            if (!previewing) forget();
            setGoneReference(currentReference);
            return;
        }
        setProblem(messageOf(error));
        void client.invalidateQueries({ queryKey: viewKey });
    };

    const store = (next: CandidateInterview) => {
        setProblem(null);
        setBlockedReference(null);
        client.setQueryData(viewKey, next);
    };

    const accept = useMutation({
        mutationFn: () => interviewApi.acceptInvitation(inviteToken ?? ""),
        onSuccess: (accepted) => {
            sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, accepted.accessToken);
            setProblem(null);
            setGoneReference(null);
            setBlockedReference(null);
            setAccessToken(accepted.accessToken);
            setAcceptedInvitation(inviteToken);
            onInvitationAccepted?.();
        },
        onError: handleFailure,
    });

    const fetchQuestion = useMutation({
        mutationFn: async (recording?: StartRecording) => {
            const current = generation.current;
            let deadline = 0;
            while (current === generation.current) {
                try {
                    return await withCapacity(nextQuestion, nextQuestion);
                } catch (error) {
                    if (current !== generation.current || !(error instanceof InterviewApiError)
                        || error.status !== HTTP.tooManyRequests || !error.concurrentLimit
                        || !recording || !accessToken || !interviewApi.candidateAvailability) throw error;
                    deadline ||= Date.now() + SLOT_WAIT_MS;
                    setWaitingForSlot(true);
                    try {
                        await recording.stop();
                        const check = interviewApi.candidateAvailability;
                        await waitForSlot(() => check(accessToken), () => current === generation.current, deadline);
                        if (!(await recording.restart())) throw new Error("Please check your devices before starting the interview.");
                    } finally {
                        if (current === generation.current) setWaitingForSlot(false);
                    }
                }
            }
            throw new Error("Interview setup closed.");
        },
        onSuccess: store,
        onError: handleFailure,
    });

    const answer = useMutation({
        mutationFn: async (given: { text: string; meta?: AnswerMeta; beforeStore?: (next: CandidateInterview | null) => Promise<void> }) => {
            let next: CandidateInterview;
            try {
                next = await withCapacity(() => interviewApi.candidateAnswer(accessToken ?? "", given.text, given.meta), nextQuestion);
            } catch (error) {
                await given.beforeStore?.(null);
                throw error;
            }
            try { await given.beforeStore?.(next); }
            finally { client.setQueryData(viewKey, next); }
            return next;
        },
        onSuccess: store,
        onError: handleFailure,
    });

    const consent = useMutation({
        mutationFn: (accepted: ConsentCode[]) => interviewApi.candidateConsent(accessToken ?? "", accepted),
        onSuccess: store,
        onError: handleFailure,
    });

    const finish = useMutation({
        mutationFn: () => interviewApi.candidateFinish(accessToken ?? ""),
        onSuccess: store,
        onError: handleFailure,
    });

    const viewGone = view.isError && isLinkGone(view.error);
    const previewGone = preview.isError && isLinkGone(preview.error);
    const loadFailed = previewing ? preview.isError && !previewGone : view.isError && !viewGone;
    const networkBlocked = (previewing ? statusOf(preview.error) : statusOf(view.error)) === HTTP.forbidden
        || (blockedReference !== null && blockedReference.invitation === currentReference.invitation && blockedReference.access === currentReference.access);
    const invalid =
        (goneReference !== null && goneReference.invitation === currentReference.invitation && goneReference.access === currentReference.access) ||
        (previewing ? previewGone : accessToken === null || viewGone);

    if (!previewing && viewGone && accessToken !== null) {
        setAccessToken(null);
        setAcceptedInvitation(null);
    }

    return {
        accessToken,
        preview: previewing ? preview.data ?? null : null,
        previewLoading: preview.isLoading,
        interview: previewing ? null : view.data ?? null,
        loading: previewing ? preview.isLoading : view.isLoading,
        invalid,
        loadFailed,
        networkBlocked,
        retryLoad: async () => {
            const result = await (previewing ? preview.refetch() : view.refetch());
            if (result.isSuccess) { setBlockedReference(null); setProblem(null); }
            return result.isSuccess ? result.data : null;
        },
        problem,
        pausedSeconds,
        accepting: accept.isPending,
        busy: fetchQuestion.isPending || answer.isPending || finish.isPending || consent.isPending,
        accept: () => accept.mutate(),
        agree: (accepted: ConsentCode[]) => consent.mutateAsync(accepted).then(() => true, () => false),
        waitingForSlot,
        start: (recording?: StartRecording) => fetchQuestion.mutate(recording),
        retryQuestion: () => fetchQuestion.mutate(undefined),
        sendAnswer: (text: string, meta?: AnswerMeta, beforeStore?: (next: CandidateInterview | null) => Promise<void>) => answer.mutateAsync({ text, meta, beforeStore }),
        finishEarly: () => finish.mutateAsync(),
        played: async (number: number) => {
            if (!accessToken || !interviewApi.candidatePlayed) return;
            const result = await interviewApi.candidatePlayed(accessToken, number);
            client.setQueryData<CandidateInterview>(viewKey, current =>
                current?.currentQuestion?.number === number && result.endsAt ? { ...current, endsAt: result.endsAt } : current);
        },
        speakQuestion: () => {
            const wav = view.data?.currentQuestion?.liveWav;
            if (wav && view.data?.voiceProvider === "GEMINI") {
                const bytes = Uint8Array.from(atob(wav), char => char.charCodeAt(0));
                return Promise.resolve(new Blob([bytes], { type: "audio/wav" }));
            }
            return withCapacity<Blob | Response>(() => interviewApi.candidateSpeechStream
                && ((view.data?.voiceProvider === "GEMINI" && typeof AudioContext !== "undefined")
                    || (view.data?.voiceProvider === "ELEVENLABS" && typeof MediaSource !== "undefined" && MediaSource.isTypeSupported("audio/mpeg")))
                ? interviewApi.candidateSpeechStream(accessToken ?? "")
                : interviewApi.candidateQuestionSpeech(accessToken ?? ""));
        },
        liveApi: view.data?.liveTranscription && accessToken && interviewApi.startLive && interviewApi.completeLive ? {
            start: () => interviewApi.startLive!(accessToken),
            frame: (receipt: string, sequence: number, data: string, end: boolean) =>
                interviewApi.liveFrame!(accessToken, receipt, sequence, data, end),
            complete: (receipt: string, seconds: number, text: string) => interviewApi.completeLive!(accessToken, receipt, seconds, text),
        } : undefined,
        transcribeAnswer: async (audio: Blob) => {
            const original = view.data;
            const run = generation.current;
            const send = () => withCapacity(() => interviewApi.candidateTranscribe(accessToken ?? "", audio));
            try {
                return await send();
            } catch (error) {
                if (!accessToken || !original?.currentQuestion || !transientTransport(error)) throw error;
                const deadline = Date.now() + 120_000;
                let delay = 500;
                while (run === generation.current && Date.now() < deadline) {
                    await new Promise(resolve => window.setTimeout(resolve, delay));
                    if (run !== generation.current || Date.now() >= deadline) break;
                    let current;
                    try {
                        current = await interviewApi.candidateView(accessToken);
                    } catch (probeError) {
                        if (!transientTransport(probeError)) throw probeError;
                        delay = Math.min(delay * 2, 5000);
                        continue;
                    }
                    if (run !== generation.current || Date.now() >= deadline || current.status !== "IN_PROGRESS"
                        || current.interviewId !== original.interviewId || !current.consent?.given
                        || current.currentQuestion?.number !== original.currentQuestion.number
                        || current.answeredCount !== original.answeredCount) break;
                    return send();
                }
                throw error;
            }
        },
    };
}
