export interface PreviewDevices {
    devices: MediaDeviceInfo[];
    cameraId: string;
    microphoneId: string;
    speakerId: string;
    cameraEnabled: boolean;
    microphoneEnabled: boolean;
    canStart: boolean;
    select: (kind: "camera" | "microphone", id: string) => void;
    selectSpeaker: (id: string) => void;
    toggleCamera: () => void;
    toggleMicrophone: () => void;
}

export async function setAudioOutput(target: object, id: string): Promise<void> {
    const sink = target as { setSinkId?: (id: string) => Promise<void> };
    if (sink.setSinkId) await sink.setSinkId(id);
    else if (id) throw new Error("Audio output selection is not supported. Use your system default speaker.");
}
