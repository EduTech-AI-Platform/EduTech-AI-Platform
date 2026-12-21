import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import { GENERIC_ERROR_MESSAGE, HTTP, InterviewApiError } from "./interview.errors";
import { httpInterviewApi as api } from "./interview.http.api";

const publicClient = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("@/shared/api/axios", () => ({
    default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock("axios", async (importOriginal) => {
    const actual = await importOriginal<typeof import("axios")>();
    return { ...actual, default: { ...actual.default, create: () => publicClient } };
});

const http = vi.mocked(axiosInstance);

const INTERVIEW_ID = "7d0a6a64-5e0b-4cc2-9a8b-0c1f4a3d9e21";

const participant = { key: "g:5b0b1c55-0b0e-4a53-9a55-3c1e3a3f1d10", userId: null, participantId: "5b0b1c55-0b0e-4a53-9a55-3c1e3a3f1d10" };
const owner = { key: "u:42", userId: 42, participantId: null };

const serverSession = {
    id: INTERVIEW_ID,
    departmentId: 3,
    candidate: participant,
    contactName: "Linh Tran",
    owner,
    position: "Junior Java Developer",
    questionCount: 5,
    status: "INVITED",
    createdAt: "2026-12-09T03:10:00Z",
    startedAt: null,
    endedAt: null,
    plannedStartAt: "2026-12-12T02:00:00Z",
    plannedEndAt: "2026-12-12T03:00:00Z",
    history: [],
};

function respond<T>(data: T) {
    return Promise.resolve({ data });
}

function rejectWith(status: number, message: unknown) {
    return Promise.reject(new AxiosError("failed", "ERR_BAD_REQUEST", undefined, undefined, {
        status,
        data: { message },
        statusText: "",
        headers: {},
        config: {} as never,
    }));
}


it("sends the recorder identity on both media start and chunk uploads", async () => {
    publicClient.post.mockResolvedValue({ data: { nextSequence: 3 } });
    expect(await api.candidateMediaStart("candidate-token", "VIDEO", "video/webm", "recorder-id")).toBe(3);
    expect(publicClient.post).toHaveBeenCalledWith("/v1/interviews/candidate/media/start", {
        token: "candidate-token", kind: "VIDEO", mimeType: "video/webm", recorderId: "recorder-id",
    });
    const data = new Blob(["recording"], { type: "video/webm" });
    await api.candidateMediaChunk("candidate-token", "VIDEO", 2, data, "recorder-id");
    const form = publicClient.post.mock.calls.at(-1)?.[1] as FormData;
    expect(form.get("recorderId")).toBe("recorder-id");
    expect(form.get("sequence")).toBe("2");
    expect((form.get("data") as File).size).toBe(data.size);
});

describe("httpInterviewApi", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("reads and attaches a frozen rubric through the interview endpoint", async () => {
        const snapshot = { rubricId: "rubric-id", title: "Backend", version: 2, criteria: [], attachedAt: "2026-12-11T00:00:00Z" };
        http.get.mockReturnValue(respond(snapshot));
        http.put.mockReturnValue(respond(snapshot));
        expect(await api.getInterviewRubric(INTERVIEW_ID)).toEqual(snapshot);
        expect(await api.attachInterviewRubric(INTERVIEW_ID, "rubric-id")).toEqual(snapshot);
        expect(http.put).toHaveBeenCalledWith(`/v1/interviews/${INTERVIEW_ID}/rubric`, { rubricId: "rubric-id" });
    });

    it("treats only a missing rubric as unattached and preserves permission and server errors", async () => {
        http.get.mockImplementation(() => rejectWith(404, "No rubric"));
        expect(await api.getInterviewRubric(INTERVIEW_ID)).toBeNull();
        for (const status of [403, 500]) {
            http.get.mockImplementation(() => rejectWith(status, "Not available"));
            await expect(api.getInterviewRubric(INTERVIEW_ID)).rejects.toMatchObject({ status });
        }
    });

    it("turns the server page into the list the screens use and asks for the right page", async () => {
        http.get.mockReturnValue(respond({
            content: [serverSession],
            number: 2,
            size: 20,
            totalElements: 41,
            totalPages: 3,
        }));

        const page = await api.listInterviews(2);

        expect(http.get).toHaveBeenCalledWith("/v1/interviews", { params: { page: 2, size: 20 } });
        expect(page).toEqual({
            items: [{
                id: INTERVIEW_ID,
                departmentId: 3,
                candidate: participant,
                candidateName: "Linh Tran",
                position: "Junior Java Developer",
                questionCount: 5,
                status: "INVITED",
                createdAt: "2026-12-09T03:10:00Z",
                endedAt: null,
            }],
            page: 2,
            size: 20,
            totalItems: 41,
            totalPages: 3,
        });
    });

    it("shows no candidate name when the server has no contact name", async () => {
        http.get.mockReturnValue(respond({
            content: [{ ...serverSession, contactName: undefined }],
            number: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
        }));

        const page = await api.listInterviews(0);

        expect(page.items[0].candidateName).toBeNull();
    });

    it.each([
        ["getInterview", () => api.getInterview(INTERVIEW_ID), "get", [`/v1/interviews/${INTERVIEW_ID}`]],
        ["cancelInterview", () => api.cancelInterview(INTERVIEW_ID, "Candidate withdrew"), "post", [`/v1/interviews/${INTERVIEW_ID}/cancel`, { reason: "Candidate withdrew" }]],
        ["retryReport", () => api.retryReport(INTERVIEW_ID), "post", [`/v1/interviews/${INTERVIEW_ID}/report/retry`]],
    ] as const)("%s returns a session with the candidate name taken from the contact name", async (_name, action, method, expectedArguments) => {
        http[method].mockReturnValue(respond(serverSession));

        const session = await action();

        expect(http[method]).toHaveBeenCalledWith(...expectedArguments);
        expect(session.candidateName).toBe("Linh Tran");
        expect(session).not.toHaveProperty("contactName");
        expect(session.departmentId).toBe(3);
    });

    it("sends the new interview as it is and returns the created session", async () => {
        http.post.mockReturnValue(respond(serverSession));
        const request = {
            departmentId: 3,
            participantId: participant.participantId as string,
            candidateEmail: "linh.tran@example.com",
            candidateName: "Linh Tran",
            position: "Junior Java Developer",
            questionCount: 5,
        };

        const session = await api.createInterview(request);

        expect(http.post).toHaveBeenCalledWith("/v1/interviews", request);
        expect(session.candidateName).toBe("Linh Tran");
    });

    it("reads the report of an interview as the server sends it", async () => {
        const report = { sessionId: INTERVIEW_ID, status: "PENDING_REVIEW", owner: true, ai: null };
        http.get.mockReturnValue(respond(report));

        const result = await api.getReport(INTERVIEW_ID);

        expect(http.get).toHaveBeenCalledWith(`/v1/interviews/${INTERVIEW_ID}/report`);
        expect(result).toBe(report);
    });

    it.each([
        ["approveReport", () => api.approveReport(INTERVIEW_ID), `/v1/interviews/${INTERVIEW_ID}/approve`, undefined],
        ["rejectReport", () => api.rejectReport(INTERVIEW_ID, "Answers were off topic"), `/v1/interviews/${INTERVIEW_ID}/reject`, { reason: "Answers were off topic" }],
        ["reopenReport", () => api.reopenReport(INTERVIEW_ID), `/v1/interviews/${INTERVIEW_ID}/reopen`, undefined],
    ] as const)("%s posts to its own path and returns the report", async (_name, action, path, body) => {
        const report = { sessionId: INTERVIEW_ID, status: "APPROVED" };
        http.post.mockReturnValue(respond(report));

        const result = await action();

        expect(http.post).toHaveBeenCalledWith(...(body === undefined ? [path] : [path, body]));
        expect(result).toBe(report);
    });

    it("reads the AI usage of an interview without changing its shape", async () => {
        const usage = { calls: [], callCount: 0, inputTokens: 0, outputTokens: 0, costUsd: null, complete: true };
        http.get.mockReturnValue(respond(usage));

        const result = await api.getAiUsage(INTERVIEW_ID);

        expect(http.get).toHaveBeenCalledWith(`/v1/interviews/${INTERVIEW_ID}/ai-usage`);
        expect(result).toEqual(usage);
    });

    it("keeps the server message and status when the server refuses", async () => {
        http.get.mockReturnValue(rejectWith(HTTP.notFound, "Interview not found"));

        const failure = await api.getInterview(INTERVIEW_ID).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(InterviewApiError);
        expect((failure as InterviewApiError).status).toBe(HTTP.notFound);
        expect((failure as InterviewApiError).message).toBe("Interview not found");
    });

    it("uses the generic message when the server sends no usable message", async () => {
        http.post.mockReturnValue(rejectWith(HTTP.conflict, { unexpected: true }));

        const failure = await api.cancelInterview(INTERVIEW_ID, "Candidate withdrew").catch((error: unknown) => error);

        expect((failure as InterviewApiError).status).toBe(HTTP.conflict);
        expect((failure as InterviewApiError).message).toBe(GENERIC_ERROR_MESSAGE);
    });

    it("reports status 0 and the generic message when the request never reached the server", async () => {
        http.get.mockReturnValue(Promise.reject(new Error("socket closed")));

        const failure = await api.listInterviews(0).catch((error: unknown) => error);

        expect((failure as InterviewApiError).status).toBe(0);
        expect((failure as InterviewApiError).message).toBe(GENERIC_ERROR_MESSAGE);
    });

    it("asks for the audio of the open question with the token in the body and gets it as a blob", async () => {
        const audio = new Blob(["audio"], { type: "audio/mpeg" });
        publicClient.post.mockReturnValue(respond(audio));

        const result = await api.candidateQuestionSpeech("candidate-access-token");

        expect(publicClient.post).toHaveBeenCalledWith("/v1/interviews/candidate/speech", { token: "candidate-access-token" }, { responseType: "blob" });
        expect(result).toBe(audio);
    });

    it.each([HTTP.unavailable, HTTP.tooManyRequests])("keeps status %i when the voice is refused, even though the body is a blob", async (status) => {
        publicClient.post.mockReturnValue(rejectWith(status, new Blob(["{}"])));

        const failure = await api.candidateQuestionSpeech("candidate-access-token").catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(InterviewApiError);
        expect((failure as InterviewApiError).status).toBe(status);
        expect((failure as InterviewApiError).message).toBe(GENERIC_ERROR_MESSAGE);
    });

    it("sends the recording as a multipart form with the token as a text field and returns the words and whether they only ask for the question again", async () => {
        publicClient.post.mockReturnValue(respond({ text: "I would measure the query first", repeatRequested: false }));
        const recording = new Blob(["wav"], { type: "audio/wav" });

        const dictation = await api.candidateTranscribe("candidate-access-token", recording);

        expect(dictation).toEqual({ text: "I would measure the query first", repeatRequested: false });
        const [path, form] = publicClient.post.mock.calls.at(-1) as [string, FormData];
        expect(path).toBe("/v1/interviews/candidate/transcribe");
        expect(form.get("token")).toBe("candidate-access-token");
        expect((form.get("audio") as File).name).toBe("answer.wav");
    });

    it.each([HTTP.unavailable, HTTP.tooManyRequests, HTTP.badRequest])("keeps status %i when dictation is refused", async (status) => {
        publicClient.post.mockReturnValue(rejectWith(status, "no"));

        const failure = await api.candidateTranscribe("candidate-access-token", new Blob(["wav"])).catch((error: unknown) => error);

        expect((failure as InterviewApiError).status).toBe(status);
    });
});
