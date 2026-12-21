export type InterviewerActivity = "idle" | "thinking" | "speaking" | "listening";

export interface QuestionVoiceDriver {
    setVolume?(volume: number): void;
    setOutputDevice?(id: string): Promise<void>;
    playStream?(audio: ReadableStream<Uint8Array>, onStart: () => void, format?: "pcm" | "mp3"): Promise<void>;
    play(audio: Blob, onStart?: () => void): Promise<void>;
    stop(): void;
}
