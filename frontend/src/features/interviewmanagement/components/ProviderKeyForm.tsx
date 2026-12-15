import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { AI_PROVIDERS } from "../constants/aiProviders";
import { API_KEY_RULE } from "../constants/interview.constants";
import type { AiKeyInput, AiKeyStatus, AiProviderCode } from "../types/interview.types";
import { formatDateTime } from "../utils/format";

const KEY_RULE_MESSAGE = `The key has ${API_KEY_RULE.min} to ${API_KEY_RULE.max} letters, digits, dots, dashes or underscores.`;

const VOICE_ID_PATTERN = /^[A-Za-z0-9]{1,64}$/;

function isValidKey(value: string): boolean {
    return value.length >= API_KEY_RULE.min && value.length <= API_KEY_RULE.max && API_KEY_RULE.pattern.test(value);
}

interface ProviderKeyFormProps {
    scope: "own" | "system";
    provider: AiProviderCode;
    status: AiKeyStatus;
    busy: boolean;
    onSave: (input: AiKeyInput) => Promise<unknown>;
    onRemove: () => void;
}

export function ProviderKeyForm({ scope, provider, status, busy, onSave, onRemove }: ProviderKeyFormProps) {
    const info = AI_PROVIDERS.find((candidate) => candidate.code === provider);
    const [apiKey, setApiKey] = useState("");
    const [address, setAddress] = useState("");
    const [voice, setVoice] = useState("");
    if (!info) return null;
    const trimmed = apiKey.trim();
    const trimmedAddress = address.trim();
    const keyError = trimmed.length > 0 && !isValidKey(trimmed);
    const trimmedVoice = voice.trim();
    const ready = isValidKey(trimmed) && (!info.needsAddress || trimmedAddress.length > 0)
        && (!info.needsVoice || VOICE_ID_PATTERN.test(trimmedVoice));
    const fieldId = `key-${scope}-${provider.toLowerCase()}`;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!ready) return;
        void onSave({
            apiKey: trimmed,
            baseUrl: info.needsAddress ? trimmedAddress : undefined,
            voiceId: info.needsVoice ? trimmedVoice : undefined,
        }).then(() => {
            setApiKey("");
            setAddress("");
            setVoice("");
        }, () => undefined);
    };

    return (
        <form onSubmit={submit} className="space-y-3 rounded-md border p-4" aria-label={scope === "system" ? `${info.label} system key` : `${info.label} key`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium">{info.label}</h3>
                {status.configured ? (
                    <span className="flex items-center gap-3 text-sm">
                        <span>
                            <span className="font-mono">••••••••{status.lastFour ?? ""}</span>
                            {status.voiceId && <span className="text-muted-foreground"> voice {status.voiceId},</span>}
                            {status.updatedAt && <span className="text-muted-foreground"> saved {formatDateTime(status.updatedAt)}</span>}
                            {!status.updatedAt && <span className="text-muted-foreground"> set by the server configuration</span>}
                        </span>
                        {status.updatedAt && (
                            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onRemove}>
                                <Trash2 aria-hidden="true" /> Remove
                            </Button>
                        )}
                    </span>
                ) : (
                    <span className="text-sm text-muted-foreground">No key saved</span>
                )}
            </div>
            <p className="text-xs text-muted-foreground">{info.help}</p>
            <div className="space-y-1.5">
                <label htmlFor={fieldId} className="text-sm font-medium">{info.label} API key</label>
                <Input
                    id={fieldId}
                    type="password"
                    autoComplete="off"
                    value={apiKey}
                    maxLength={API_KEY_RULE.max}
                    aria-invalid={keyError}
                    onChange={(event) => setApiKey(event.target.value)}
                />
                {keyError && <p className="text-xs text-rose-700">{KEY_RULE_MESSAGE}</p>}
            </div>
            {info.needsAddress && (
                <div className="space-y-1.5">
                    <label htmlFor={`${fieldId}-address`} className="text-sm font-medium">Workspace address</label>
                    <Input
                        id={`${fieldId}-address`}
                        autoComplete="off"
                        value={address}
                        placeholder={info.addressPlaceholder}
                        onChange={(event) => setAddress(event.target.value)}
                    />
                </div>
            )}
            {info.needsVoice && (
                <div className="space-y-1.5">
                    <label htmlFor={`${fieldId}-voice`} className="text-sm font-medium">Voice id</label>
                    <Input
                        id={`${fieldId}-voice`}
                        autoComplete="off"
                        value={voice}
                        placeholder={status.voiceId ?? ""}
                        onChange={(event) => setVoice(event.target.value)}
                    />
                </div>
            )}
            <Button type="submit" size="sm" disabled={!ready || busy}>
                {status.configured ? "Replace key" : "Save key"}
            </Button>
        </form>
    );
}
