import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InterviewApiError, HTTP } from "../interview.errors";
import { demoControls, demoInterviewApi as api } from "./interview.demo.api";
import { loadSampleData } from "./demoSeed";

const VALID_KEY = "AIzaSyDemoKeyForTestsOnly_1234567890";
const REPORT_WAIT_MS = 10_000;

const request = {
    departmentId: 1,
    participantId: "5b0b1c55-0b0e-4a53-9a55-3c1e3a3f1d10",
    candidateEmail: "an.vo@example.com",
    candidateName: "An Vo",
    position: "Junior Java Developer",
    questionCount: 3,
};

async function settled<T>(action: Promise<T>): Promise<T> {
    await vi.runAllTimersAsync();
    return action;
}

async function failureOf(action: Promise<unknown>): Promise<unknown> {
    const outcome = action.then(() => null, (error: unknown) => error);
    await vi.runAllTimersAsync();
    return outcome;
}

function tokenOf(link: string): string {
    return new URL(link).searchParams.get("token") ?? "";
}

async function inviteCandidate() {
    await settled(api.saveKey(VALID_KEY));
    const session = await settled(api.createInterview(request));
    const mail = demoControls.getMailbox()[0];
    return { session, inviteToken: tokenOf(mail.link) };
}

describe("demo interview api", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
    });
    afterEach(() => vi.useRealTimers());

    it("refuses to create an interview before a key is saved", async () => {
        const failure = await failureOf(api.createInterview(request));
        expect(failure).toMatchObject({ status: HTTP.conflict });
    });

    it("stores the selected rubric with creation and leaves no invitation for an invalid rubric", async () => {
        await settled(api.saveKey(VALID_KEY));
        const [rubric] = await api.listInterviewRubrics();
        const failed = await failureOf(api.createInterview({ ...request, rubricId: "missing" }));
        expect(failed).toMatchObject({ status: HTTP.conflict });
        expect(demoControls.getMailbox()).toHaveLength(0);
        expect((await settled(api.listInterviews(0))).items).toHaveLength(0);
        const created = await settled(api.createInterview({ ...request, rubricId: rubric.id }));
        expect(await api.getInterviewRubric(created.id)).toMatchObject({ rubricId: rubric.id, title: rubric.title, version: 1 });
    });

    it("rejects a key with illegal characters", async () => {
        const failure = await failureOf(api.saveKey("not a valid key!!!!!!!!!!!!!"));
        expect(failure).toBeInstanceOf(InterviewApiError);
    });

    it("keeps only the last four characters of a saved key", async () => {
        const status = await settled(api.saveKey(VALID_KEY));
        expect(status).toMatchObject({ configured: true, lastFour: VALID_KEY.slice(-4) });
        expect(JSON.stringify(localStorage)).not.toContain(VALID_KEY);
    });

    it("mails an invitation whose link opens the candidate flow", async () => {
        const { session, inviteToken } = await inviteCandidate();

        expect(session.status).toBe("INVITED");
        expect(demoControls.getMailbox()).toHaveLength(1);
        const summary = await settled(api.previewInvitation(inviteToken));
        expect(summary.interviewId).toBe(session.id);
    });

    it("runs the whole interview from invitation to a teacher decision", async () => {
        const { session, inviteToken } = await inviteCandidate();

        const accepted = await settled(api.acceptInvitation(inviteToken));
        expect(accepted.status).toBe("READY");

        let view = await settled(api.candidateQuestion(accepted.accessToken));
        expect(view.status).toBe("IN_PROGRESS");
        expect(view.currentQuestion?.number).toBe(1);

        for (let answered = 1; answered < request.questionCount; answered++) {
            view = await settled(api.candidateAnswer(accepted.accessToken, `Answer number ${answered}`));
            expect(view.currentQuestion?.number).toBe(answered + 1);
        }
        view = await settled(api.candidateAnswer(accepted.accessToken, "The last answer"));
        expect(view.status).toBe("REPORTING");

        vi.advanceTimersByTime(REPORT_WAIT_MS);
        const report = await settled(api.getReport(session.id));
        expect(report.status).toBe("PENDING_REVIEW");
        expect(report.reportStatus).toBe("DONE");
        expect(report.transcript).toHaveLength(2 * request.questionCount);
        expect(report.rubric?.criteria.map((criterion) => criterion.key)).toEqual([
            "TECHNICAL_ACCURACY", "DEPTH_OF_UNDERSTANDING", "PRACTICAL_EXPERIENCE", "COMMUNICATION",
        ]);
        const answers = (report.transcript ?? []).filter((segment) => segment.speaker === "CANDIDATE").map((segment) => segment.text);
        for (const criterion of report.ai?.criteria ?? []) {
            for (const item of criterion.evidence) {
                expect(answers.some((answer) => answer.includes(item.quote))).toBe(true);
            }
        }
        expect(report.score100).toBeNull();

        const decided = await settled(api.approveReport(session.id));
        expect(decided.status).toBe("APPROVED");
        expect(decided.score100).toBeGreaterThanOrEqual(0);
        expect(decided.rank).not.toBeNull();
    });

    it("rejects a report only with the reason kept in the history", async () => {
        const { session, inviteToken } = await inviteCandidate();
        const accepted = await settled(api.acceptInvitation(inviteToken));
        await settled(api.candidateQuestion(accepted.accessToken));
        for (let answered = 1; answered <= request.questionCount; answered++) {
            await settled(api.candidateAnswer(accepted.accessToken, `Answer number ${answered}`));
        }
        vi.advanceTimersByTime(REPORT_WAIT_MS);
        await settled(api.getReport(session.id));

        const decided = await settled(api.rejectReport(session.id, "Answers were off topic"));

        expect(decided.status).toBe("REJECTED");
        expect(decided.score100).toBeNull();
        const stored = await settled(api.getInterview(session.id));
        expect(stored.history.at(-1)?.reason).toBe("Answers were off topic");
    });

    it("refuses a decision before there is a report and refuses to reopen what the system did not approve", async () => {
        const { session } = await inviteCandidate();

        const early = await failureOf(api.approveReport(session.id));
        const reopen = await failureOf(api.reopenReport(session.id));

        expect((early as InterviewApiError).status).toBe(HTTP.conflict);
        expect((reopen as InterviewApiError).status).toBe(HTTP.conflict);
    });

    it("refuses an invitation link a second time", async () => {
        const { inviteToken } = await inviteCandidate();
        await settled(api.acceptInvitation(inviteToken));

        const failure = await failureOf(api.previewInvitation(inviteToken));
        expect(failure).toBeInstanceOf(InterviewApiError);
    });

    it("keeps the answer when the AI is down and lets the candidate ask again", async () => {
        const { inviteToken } = await inviteCandidate();
        const accepted = await settled(api.acceptInvitation(inviteToken));
        await settled(api.candidateQuestion(accepted.accessToken));

        demoControls.setAiOutage(true);
        const failure = await failureOf(api.candidateAnswer(accepted.accessToken, "My first answer"));
        expect(failure).toMatchObject({ status: HTTP.unavailable });

        demoControls.setAiOutage(false);
        const waiting = await settled(api.candidateView(accepted.accessToken));
        expect(waiting.awaitingQuestion).toBe(true);
        expect(waiting.answeredCount).toBe(1);

        const next = await settled(api.candidateQuestion(accepted.accessToken));
        expect(next.currentQuestion?.number).toBe(2);
    });

    it("marks an interview abandoned when the candidate leaves without answering", async () => {
        const { session, inviteToken } = await inviteCandidate();
        const accepted = await settled(api.acceptInvitation(inviteToken));
        await settled(api.candidateQuestion(accepted.accessToken));

        const left = await settled(api.candidateFinish(accepted.accessToken));
        expect(left.status).toBe("ABANDONED");
        expect((await settled(api.getInterview(session.id))).status).toBe("ABANDONED");
    });

    it("loads realistic sample interviews and a mail for the waiting candidate", async () => {
        loadSampleData();

        const sessions = await settled(api.listInterviews(0));
        expect(sessions.items.map((session) => session.status).sort()).toEqual(["APPROVED", "INVITED", "PENDING_REVIEW"]);
        expect(demoControls.getMailbox()).toHaveLength(1);
    });

    it("starts fresh after a reset", async () => {
        loadSampleData();
        demoControls.reset();

        expect((await settled(api.listInterviews(0))).items).toEqual([]);
    });
});
