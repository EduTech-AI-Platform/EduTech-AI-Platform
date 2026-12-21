import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ConsentItem } from "../../types/interview.types";
import { DeviceCheck } from "./DeviceCheck";

vi.mock("../../hooks/useMicLevel", () => ({ useMicLevel: () => 0.42 }));

const ITEMS: ConsentItem[] = [
    { code: "RECORD_AUDIO", text: "My voice is recorded and kept for up to 90 days." },
    { code: "AGREEMENT", text: "I will not use notes or another person." },
];

function check(overrides: Partial<Parameters<typeof DeviceCheck>[0]> = {}) {
    const props = {
        title: "Java backend developer",
        description: "Check your devices.",
        startLabel: "Start the interview",
        phase: "ready" as const,
        stream: null,
        showCamera: true,
        items: ITEMS,
        agreed: [] as never[],
        alreadyAgreed: false,
        busy: false,
        problem: null,
        onAgree: vi.fn(),
        onAllow: vi.fn(),
        onStart: vi.fn(),
        ...overrides,
    };
    render(<DeviceCheck {...props} />);
    return props;
}

describe("DeviceCheck", () => {
    it("explains the shared time extension before starting without another checkbox", () => {
        check();
        const timing = screen.getByRole("complementary", { name: "Answer timing" });
        expect(timing).toHaveTextContent("30 extra seconds once per answer");
        expect(timing).toHaveTextContent("last 3 seconds");
        expect(timing).toHaveTextContent("can run over so you can finish your final answer");
        expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    });
    it("shows a prominent input meter and clears the displayed signal when muted", () => {
        const setup = { devices: [], cameraId: "", microphoneId: "", speakerId: "", cameraEnabled: true, microphoneEnabled: false, canStart: false, select: vi.fn(), selectSpeaker: vi.fn(), toggleCamera: vi.fn(), toggleMicrophone: vi.fn() };
        check({ stream: {} as MediaStream, setup });
        expect(screen.getByText("Microphone input")).toBeInTheDocument();
        expect(screen.getByRole("meter", { name: "Microphone level" })).toHaveAttribute("aria-valuenow", "0");
        expect(screen.getByText("0%")).toBeInTheDocument();
        expect(screen.getByText("Microphone muted.")).toBeInTheDocument();
    });
    it("displays live input strength during device checks", () => {
        check({ stream: {} as MediaStream });
        expect(screen.getByRole("meter", { name: "Microphone level" })).toHaveAttribute("aria-valuenow", "42");
        expect(screen.getByText("42%")).toBeInTheDocument();
        expect(screen.getByText("Input detected. Your microphone is receiving sound.")).toBeInTheDocument();
    });
    it("shows interview metadata without exposing the pressure level", () => {
        check({ title: "Engineering screening", position: "Java Team Lead", candidateName: "Linh", durationMinutes: 25 });
        expect(screen.getByRole("heading", { name: "Engineering screening" })).toBeInTheDocument();
        expect(screen.getByText("Java Team Lead")).toBeInTheDocument();
        expect(screen.getByText("Up to 25 minutes")).toBeInTheDocument();
        expect(screen.getByText("Linh")).toBeInTheDocument();
        expect(screen.getByText("FAMS S26")).toBeInTheDocument();
        expect(screen.queryByText(/Strict|Relaxed|pressure/i)).not.toBeInTheDocument();
    });
    it("groups audio and video recording consent while retaining both policy texts", () => {
        const audio = { code: "RECORD_AUDIO" as const, text: "Audio is kept for 90 days." };
        const video = { code: "RECORD_VIDEO" as const, text: "Video is kept for 90 days." };
        const props = check({ items: [audio, video] });
        const consent = screen.getByRole("checkbox", { name: "I agree to the interview terms." });
        expect(screen.queryByText(`${audio.text} ${video.text}`)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "interview terms" }));
        expect(screen.getByText(`${audio.text} ${video.text}`)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.getAllByRole("checkbox")).toHaveLength(1);
        expect(props.onAgree).not.toHaveBeenCalled();
        fireEvent.click(consent);
        expect(props.onAgree).toHaveBeenCalledWith("RECORD_AUDIO", true);
        expect(props.onAgree).toHaveBeenCalledWith("RECORD_VIDEO", true);
        expect(screen.queryByText(/YOUR INTERVIEW ROOM|AI interviewer|Mei|Standby/i)).not.toBeInTheDocument();
    });
    it("uses one audio and video sentence for standard consent", () => {
        check({ items: [
            { code: "RECORD_AUDIO", text: "I agree to audio recording for review by the interviewer." },
            { code: "RECORD_VIDEO", text: "I agree to video recording for review by the interviewer." },
        ] });
        fireEvent.click(screen.getByRole("button", { name: "interview terms" }));
        expect(screen.getByText("I agree to audio and video recording for review by the interviewer.")).toBeInTheDocument();
    });
    it("combines recording consent without losing retention duration", () => {
        check({ items: [
            { code: "RECORD_AUDIO", text: "My voice is recorded during the interview and kept for up to 90 days so the teacher can listen to it again." },
            { code: "RECORD_VIDEO", text: "My camera is recorded during the interview and kept for up to 90 days so the teacher can watch it again." },
        ] });
        fireEvent.click(screen.getByRole("button", { name: "interview terms" }));
        expect(screen.getByText("I agree to audio and video recording during the interview, kept for up to 90 days for review by the interviewer.")).toBeInTheDocument();
    });
    it("blocks joining when a required device is disabled even after consent", () => {
        const setup = { devices: [], cameraId: "", microphoneId: "", speakerId: "", cameraEnabled: true, microphoneEnabled: false, canStart: false, select: vi.fn(), selectSpeaker: vi.fn(), toggleCamera: vi.fn(), toggleMicrophone: vi.fn() };
        const props = check({ setup, alreadyAgreed: true });
        expect(screen.getByRole("button", { name: "Start the interview" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "Leave setup" }));
        expect(props.onStart).not.toHaveBeenCalled();
    });
    it("shows one unchecked box for partial acceptance and blocks starting until all terms are accepted", () => {
        check({ agreed: ["RECORD_AUDIO"] });

        expect(screen.getAllByRole("checkbox")).toHaveLength(1);
        expect(screen.getByRole("checkbox")).not.toBeChecked();
        expect(screen.getByRole("button", { name: "Start the interview" })).toBeDisabled();
    });

    it("lets the candidate start once every item was ticked", () => {
        const props = check({ agreed: ["RECORD_AUDIO", "AGREEMENT"] });

        fireEvent.click(screen.getByRole("button", { name: "Start the interview" }));

        expect(props.onStart).toHaveBeenCalledTimes(1);
    });

    it("accepts every server consent code from the single checkbox", () => {
        const props = check();

        fireEvent.click(screen.getByRole("checkbox", { name: "I agree to the interview terms." }));

        expect(props.onAgree).toHaveBeenCalledTimes(ITEMS.length);
        expect(props.onAgree).toHaveBeenCalledWith("RECORD_AUDIO", true);

        expect(props.onAgree).toHaveBeenCalledWith("AGREEMENT", true);
    });

    it("shows all additional policies in the dialog without accepting them", () => {
        const items: ConsentItem[] = [...ITEMS,
            { code: "VOICE_TRANSCRIPTION", text: "Spoken answers are sent to Google Gemini for transcription." },
            { code: "RECORD_VIDEO", text: "Video is retained for 90 days." },
        ];
        const props = check({ items });
        expect(screen.getAllByRole("checkbox")).toHaveLength(1);
        expect(screen.queryByText(items[2].text)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "interview terms" }));
        expect(screen.getByRole("dialog", { name: "Interview terms" })).toBeInTheDocument();
        expect(screen.getByText(items[2].text)).toBeInTheDocument();
        expect(screen.getByText(ITEMS[1].text)).toBeInTheDocument();
        expect(screen.getByText(`${ITEMS[0].text} ${items[3].text}`)).toBeInTheDocument();
        expect(props.onAgree).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.getByRole("checkbox")).not.toBeChecked();
        expect(screen.getByRole("button", { name: "Start the interview" })).toBeDisabled();
    });

    it("revokes all codes when the single agreement is unchecked", () => {
        const props = check({ agreed: ["RECORD_AUDIO", "AGREEMENT"] });
        fireEvent.click(screen.getByRole("checkbox"));
        for (const item of ITEMS) expect(props.onAgree).toHaveBeenCalledWith(item.code, false);
        expect(props.onAgree).toHaveBeenCalledTimes(ITEMS.length);
    });

    it("offers the start button again when starting failed after the recording had begun", () => {
        check({ phase: "recording", agreed: ["RECORD_AUDIO", "AGREEMENT"], problem: "The AI interviewer is not available right now." });

        expect(screen.getByRole("button", { name: "Start the interview" })).toBeEnabled();
        expect(screen.queryByRole("button", { name: /Allow/ })).not.toBeInTheDocument();
    });

    it("does not ask again for what was already agreed to", () => {
        check({ alreadyAgreed: true });

        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Start the interview" })).toBeEnabled();
    });

    it("asks only for the microphone and shows no camera when the policy does not record the video", () => {
        check({ showCamera: false, phase: "idle", items: [] });

        expect(screen.queryByLabelText("Your camera")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Allow microphone" })).toBeInTheDocument();
    });
});
