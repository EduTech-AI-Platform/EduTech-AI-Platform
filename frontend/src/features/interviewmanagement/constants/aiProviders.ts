import type { AiProviderCode } from "../types/interview.types";

export interface AiProviderInfo {
    code: AiProviderCode;
    label: string;
    help: string;
    needsAddress: boolean;
    addressPlaceholder: string;
    needsVoice: boolean;
    systemOnly: boolean;
}

export const AI_PROVIDERS: readonly AiProviderInfo[] = [
    {
        code: "GEMINI",
        label: "Google Gemini",
        help: "Create a key in Google AI Studio.",
        needsAddress: false,
        addressPlaceholder: "",
        needsVoice: false,
        systemOnly: false,
    },
    {
        code: "QWEN",
        label: "Alibaba Qwen",
        help: "Create a key in Alibaba Cloud Model Studio, Singapore region, and copy the address of your workspace.",
        needsAddress: true,
        addressPlaceholder: "https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1",
        needsVoice: false,
        systemOnly: false,
    },
    {
        code: "ELEVENLABS",
        label: "ElevenLabs voice",
        help: "The voice that reads the questions aloud and the speech to text of the answers run on system keys only. Copy the voice id from the ElevenLabs voice library.",
        needsAddress: false,
        addressPlaceholder: "",
        needsVoice: true,
        systemOnly: true,
    },
];

export const NO_DEFAULT_MODEL = "";
