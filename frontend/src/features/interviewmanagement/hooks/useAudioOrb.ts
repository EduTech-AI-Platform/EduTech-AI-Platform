import { useEffect, useMemo, type MutableRefObject } from "react";
import { createAudioOrbVoiceDriver, createOrbSignal, type OrbAudioSignal } from "../utils/audioOrbVoiceDriver";
import type { QuestionVoiceDriver } from "../utils/interviewerMedia";

export interface AudioOrbSession {
    phase: "ready" | "disabled";
    driver?: QuestionVoiceDriver;
    energyRef: MutableRefObject<OrbAudioSignal>;
}

export function useAudioOrb(enabled: boolean, stream: MediaStream | null = null): AudioOrbSession {
    const connection = useMemo(() => {
        const energyRef = { current: createOrbSignal() };
        return { ...createAudioOrbVoiceDriver(energyRef, stream), energyRef };
    }, [stream]);
    useEffect(() => () => connection.dispose(), [connection, enabled]);
    return { phase: enabled ? "ready" : "disabled", driver: enabled ? connection.driver : undefined, energyRef: connection.energyRef };
}
