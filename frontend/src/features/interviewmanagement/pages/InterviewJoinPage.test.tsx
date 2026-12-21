import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoControls, demoInterviewApi } from "../api/demo/interview.demo.api";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import InterviewJoinPage from "./InterviewJoinPage";

const VALID_KEY = "AIzaSyDemoKeyForTestsOnly_1234567890";
const SLOW_TEST_MS = 15_000;

function openJoinPage(query: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={[`/interview/join${query}`]}>
                <InterviewJoinPage />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

class FakeStream {
    stopped = false;
    getTracks() {
        return [{ stop: () => { this.stopped = true; } }];
    }
    getAudioTracks() {
        return [{}];
    }
}

class FakeRecorder {
    static isTypeSupported = () => true;
    state = "inactive";
    onstop: (() => void) | null = null;
    ondataavailable: unknown = null;
    start() {
        this.state = "recording";
    }
    stop() {
        this.state = "inactive";
        this.onstop?.();
    }
}

function allowDevices(result: "granted" | "denied") {
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    vi.stubGlobal("MediaStream", FakeStream);
    const getUserMedia = result === "granted"
        ? vi.fn().mockResolvedValue(new FakeStream())
        : vi.fn().mockRejectedValue(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
}

async function acceptedInvitation() {
    await demoInterviewApi.saveKey(VALID_KEY);
    await demoInterviewApi.createInterview({
        departmentId: 1,
        participantId: "7a5e1c20-2f64-4b1d-9a43-8c0b6d3e5f77",
        candidateEmail: "an.pham@example.com",
        candidateName: "An Pham",
        position: "Data analyst",
        questionCount: 3,
    });
    const link = new URL(demoControls.getMailbox()[0].link);
    openJoinPage(link.search);
    fireEvent.click(await screen.findByRole("button", { name: "Set up devices" }, { timeout: 3000 }));
}

describe("InterviewJoinPage", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });
    afterEach(() => vi.unstubAllGlobals());

    it("does not start the interview until the camera and the microphone work and the candidate agreed to every item", async () => {
        allowDevices("granted");
        await acceptedInvitation();

        const allow = await screen.findByRole("button", { name: "Allow camera and microphone" }, { timeout: 3000 });
        expect(allow).toBeDisabled();
        fireEvent.click(screen.getByRole("checkbox"));
        expect(allow).toBeEnabled();
        fireEvent.click(allow);
        const start = await screen.findByRole("button", { name: "Start the interview" }, { timeout: 3000 });
        expect(start).toBeEnabled();
        expect(screen.getByRole("meter", { name: "Microphone level" })).toBeInTheDocument();

        const boxes = screen.getAllByRole("checkbox");
        expect(boxes).toHaveLength(1);
        fireEvent.click(boxes[0]);
        expect(start).toBeDisabled();
        fireEvent.click(boxes[0]);
        expect(start).toBeEnabled();

        fireEvent.click(start);
        expect(await screen.findByLabelText("Interview stage", undefined, { timeout: 5000 })).toBeInTheDocument();
        expect(screen.queryByLabelText("Your answer")).not.toBeInTheDocument();
    }, SLOW_TEST_MS);

    it("tells the candidate what to do when the camera or the microphone is blocked", async () => {
        allowDevices("denied");
        await acceptedInvitation();

        const allow = await screen.findByRole("button", { name: "Allow camera and microphone" }, { timeout: 3000 });
        expect(allow).toBeDisabled();
        fireEvent.click(screen.getByRole("checkbox"));
        expect(allow).toBeEnabled();
        fireEvent.click(allow);

        expect(await screen.findByText(/camera or the microphone is blocked/i)).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Start the interview" })).not.toBeInTheDocument();
    }, SLOW_TEST_MS);

    it("tells a visitor without a token that the link does not work", async () => {
        openJoinPage("");

        expect(await screen.findByText("This link does not work")).toBeInTheDocument();
    });

    it("tells a visitor with an unknown token that the link does not work", async () => {
        openJoinPage("?token=nothing-like-a-real-token");

        expect(await screen.findByText("This link does not work", undefined, { timeout: 3000 })).toBeInTheDocument();
    });

    it("opens setup without initial consent and asks for agreement only with the complete device terms", async () => {
        await demoInterviewApi.saveKey(VALID_KEY);
        await demoInterviewApi.createInterview({
            departmentId: 1,
            participantId: "9c3b2f6e-6a39-4d8a-8d2c-0a7d1d2d4e11",
            candidateEmail: "binh.le@example.com",
            candidateName: "Binh Le",
            position: "QA Engineer",
            questionCount: 3,
        });
        const link = new URL(demoControls.getMailbox()[0].link);
        openJoinPage(link.search);

        const accept = await screen.findByRole("button", { name: "Set up devices" }, { timeout: 3000 });
        expect(accept).toBeEnabled();
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();

        fireEvent.click(accept);
        await waitFor(() => expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).not.toBeNull(), { timeout: 3000 });
        expect(await screen.findByRole("button", { name: "Allow camera and microphone" }, { timeout: 3000 })).toBeInTheDocument();
        expect(screen.getAllByRole("checkbox")).toHaveLength(1);
        expect(screen.getByRole("checkbox", { name: "I agree to the interview terms." })).not.toBeChecked();
        expect(screen.getByRole("button", { name: "interview terms" })).toBeInTheDocument();
    }, SLOW_TEST_MS);

    it("keeps the earlier access token while showing a new invitation", async () => {
        await demoInterviewApi.saveKey(VALID_KEY);
        await demoInterviewApi.createInterview({
            departmentId: 1,
            participantId: "4f1d7a52-93b0-4c0e-8a6b-5d2f7e9c1a30",
            candidateEmail: "linh.chi.bui@example.com",
            candidateName: "Linh Chi Bui",
            position: "Frontend developer",
            questionCount: 3,
        });
        const link = new URL(demoControls.getMailbox()[0].link);
        sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access-token-of-an-earlier-interview");
        openJoinPage(link.search);

        expect(await screen.findByRole("button", { name: "Set up devices" }, { timeout: 3000 })).toBeInTheDocument();
        expect(screen.queryByText("This link does not work")).not.toBeInTheDocument();
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe("access-token-of-an-earlier-interview");
    }, SLOW_TEST_MS);

    it("still says the link does not work when the stale token is all the visitor has", async () => {
        sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access-token-of-an-earlier-interview");
        openJoinPage("");

        expect(await screen.findByText("This link does not work", undefined, { timeout: 3000 })).toBeInTheDocument();
    });
});
