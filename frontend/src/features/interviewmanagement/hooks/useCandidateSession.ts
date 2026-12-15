import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { interviewApi } from "../api/interview.api";
import { HTTP, messageOf, statusOf } from "../api/interview.errors";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import type { AnswerMeta, CandidateInterview, ConsentCode } from "../types/interview.types";

const LINK_GONE_STATUSES: readonly number[] = [HTTP.notFound, HTTP.gone];

function isLinkGone(error: unknown): boolean {
    const status = statusOf(error);
    return status !== null && LINK_GONE_STATUSES.includes(status);
}

function storedToken(): string | null {
    return sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY);
}

export function useCandidateSession(inviteToken: string | null) {
    const client = useQueryClient();
    const [accessToken, setAccessToken] = useState<string | null>(storedToken);
    const [problem, setProblem] = useState<string | null>(null);
    const [linkGone, setLinkGone] = useState(false);
    const viewKey = ["candidate", accessToken] as const;

    const forget = () => {
        sessionStorage.removeItem(CANDIDATE_TOKEN_STORAGE_KEY);
        setAccessToken(null);
    };

    const preview = useQuery({
        queryKey: ["candidate", "preview", inviteToken],
        queryFn: () => interviewApi.previewInvitation(inviteToken ?? ""),
        enabled: inviteToken !== null && accessToken === null,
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
        enabled: accessToken !== null,
        retry: false,
    });

    const handleFailure = (error: unknown) => {
        if (isLinkGone(error)) {
            forget();
            setLinkGone(true);
            return;
        }
        setProblem(messageOf(error));
        void client.invalidateQueries({ queryKey: viewKey });
    };

    const store = (next: CandidateInterview) => {
        setProblem(null);
        client.setQueryData(viewKey, next);
    };

    const accept = useMutation({
        mutationFn: () => interviewApi.acceptInvitation(inviteToken ?? ""),
        onSuccess: (accepted) => {
            sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, accepted.accessToken);
            setProblem(null);
            setAccessToken(accepted.accessToken);
        },
        onError: handleFailure,
    });

    const fetchQuestion = useMutation({
        mutationFn: () => interviewApi.candidateQuestion(accessToken ?? ""),
        onSuccess: store,
        onError: handleFailure,
    });

    const answer = useMutation({
        mutationFn: (given: { text: string; meta?: AnswerMeta }) => interviewApi.candidateAnswer(accessToken ?? "", given.text, given.meta),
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
    const viewFailed = view.isError && !viewGone;
    const invalid =
        linkGone ||
        (accessToken === null && (inviteToken === null || preview.isError));

    if (viewGone && accessToken !== null) {
        setAccessToken(null);
    }

    return {
        accessToken,
        preview: preview.data ?? null,
        previewLoading: preview.isLoading,
        interview: view.data ?? null,
        loading: view.isLoading || preview.isLoading,
        invalid,
        loadFailed: viewFailed,
        problem,
        accepting: accept.isPending,
        busy: fetchQuestion.isPending || answer.isPending || finish.isPending || consent.isPending,
        accept: () => accept.mutate(),
        agree: (accepted: ConsentCode[]) => consent.mutateAsync(accepted).then(() => true, () => false),
        start: () => fetchQuestion.mutate(),
        retryQuestion: () => fetchQuestion.mutate(),
        sendAnswer: (text: string, meta?: AnswerMeta) => answer.mutate({ text, meta }),
        finishEarly: () => finish.mutate(),
        speakQuestion: () => interviewApi.candidateQuestionSpeech(accessToken ?? ""),
        transcribeAnswer: (audio: Blob) => interviewApi.candidateTranscribe(accessToken ?? "", audio),
    };
}
