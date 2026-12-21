import { CheckCircle2, Eye, EyeOff, Globe, KeyRound, Lock, Mic, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";
import { AI_PROVIDERS } from "../constants/aiProviders";
import { API_KEY_RULE } from "../constants/interview.constants";
import type { AiKeyInput, AiKeyStatus, AiProviderCode } from "../types/interview.types";
import { formatDateTime } from "../utils/format";

const KEY_RULE_MESSAGE = `The key has ${API_KEY_RULE.min} to ${API_KEY_RULE.max} letters, digits, dots, dashes or underscores.`;

const VOICE_ID_PATTERN = /^[A-Za-z0-9]{1,64}$/;

const PROVIDER_META: Record<AiProviderCode, { capability: string; icon: typeof Sparkles; accent: string }> = {
    GEMINI: {
        capability: "LLM · Audio",
        icon: Sparkles,
        accent: "bg-sky-500/10 text-sky-700 border-sky-200/80 dark:text-sky-300 dark:border-sky-800/60",
    },
    QWEN: {
        capability: "LLM · Workspace",
        icon: Globe,
        accent: "bg-violet-500/10 text-violet-700 border-violet-200/80 dark:text-violet-300 dark:border-violet-800/60",
    },
    ELEVENLABS: {
        capability: "Voice · STT",
        icon: Mic,
        accent: "bg-amber-500/10 text-amber-700 border-amber-200/80 dark:text-amber-300 dark:border-amber-800/60",
    },
};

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
    const [revealKey, setRevealKey] = useState(false);

    if (!info) return null;

    const meta = PROVIDER_META[provider];
    const ProviderIcon = meta.icon;
    const trimmed = apiKey.trim();
    const trimmedAddress = address.trim();
    const keyError = trimmed.length > 0 && !isValidKey(trimmed);
    const trimmedVoice = voice.trim();
    const voiceError = info.needsVoice && trimmedVoice.length > 0 && !VOICE_ID_PATTERN.test(trimmedVoice);
    const ready = isValidKey(trimmed)
        && (!info.needsAddress || trimmedAddress.length > 0)
        && (!info.needsVoice || VOICE_ID_PATTERN.test(trimmedVoice));
    const fieldId = `key-${scope}-${provider.toLowerCase()}`;
    const isServerManaged = status.configured && !status.updatedAt;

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
            setRevealKey(false);
        }, () => undefined);
    };

    return (
        <form
            onSubmit={submit}
            aria-label={scope === "system" ? `${info.label} system key` : `${info.label} key`}
            className={cn(
                "rounded-xl border bg-card transition-colors",
                status.configured
                    ? "border-border/90 shadow-xs"
                    : "border-dashed border-border/80 bg-muted/15",
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-4 py-3.5 sm:px-5">
                <div className="flex items-start gap-3">
                    <div className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border", meta.accent)}>
                        <ProviderIcon className="size-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold tracking-tight text-foreground">{info.label}</h3>
                            <Badge variant="outline" className="font-normal text-[11px] text-muted-foreground">
                                {meta.capability}
                            </Badge>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">{info.help}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {status.configured ? (
                        isServerManaged ? (
                            <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-300">
                                <ShieldCheck className="size-3" aria-hidden="true" />
                                Env-managed
                            </Badge>
                        ) : (
                            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                                <CheckCircle2 className="size-3" aria-hidden="true" />
                                Configured
                            </Badge>
                        )
                    ) : (
                        <Badge variant="secondary" className="text-muted-foreground">
                            No key saved
                        </Badge>
                    )}
                </div>
            </div>

            <div className="space-y-4 px-4 py-4 sm:px-5">
                {status.configured && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/40 px-3.5 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-foreground">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-medium tracking-tight">
                                <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
                                ••••••••{status.lastFour ?? ""}
                            </span>
                            {status.voiceId && (
                                <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground ring-1 ring-border">
                                    voice {status.voiceId},
                                </span>
                            )}
                            {status.baseUrl && (
                                <span className="max-w-[260px] truncate text-muted-foreground" title={status.baseUrl}>
                                    {status.baseUrl}
                                </span>
                            )}
                            {status.updatedAt ? (
                                <span className="text-muted-foreground">saved {formatDateTime(status.updatedAt)}</span>
                            ) : (
                                <span className="text-muted-foreground">set by the server configuration</span>
                            )}
                        </div>
                        {status.updatedAt && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={busy}
                                onClick={onRemove}
                                className="h-7 gap-1.5 border-rose-200/80 px-2.5 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-900/70 dark:text-rose-400 dark:hover:bg-rose-950/50"
                            >
                                <Trash2 className="size-3.5" aria-hidden="true" /> Remove
                            </Button>
                        )}
                    </div>
                )}

                <div className={cn("grid gap-3.5", (info.needsAddress || info.needsVoice) && "sm:grid-cols-2")}>
                    <div className="space-y-1.5">
                        <label htmlFor={fieldId} className="text-xs font-medium text-foreground">
                            {info.label} API key
                        </label>
                        <div className="relative">
                            <Input
                                id={fieldId}
                                type={revealKey ? "text" : "password"}
                                autoComplete="off"
                                value={apiKey}
                                maxLength={API_KEY_RULE.max}
                                placeholder={status.configured ? "Enter new key to rotate..." : "Paste secret API key..."}
                                aria-invalid={keyError}
                                onChange={(event) => setApiKey(event.target.value)}
                                className="pr-9 font-mono text-xs sm:text-sm"
                            />
                            <button
                                type="button"
                                onClick={() => setRevealKey((current) => !current)}
                                aria-label={revealKey ? `Hide ${info.label} API key` : `Show ${info.label} API key`}
                                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                            >
                                {revealKey ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                            </button>
                        </div>
                        {keyError && (
                            <p className="text-xs text-rose-700 dark:text-rose-400">{KEY_RULE_MESSAGE}</p>
                        )}
                    </div>

                    {info.needsAddress && (
                        <div className="space-y-1.5">
                            <label htmlFor={`${fieldId}-address`} className="text-xs font-medium text-foreground">
                                Workspace address
                            </label>
                            <Input
                                id={`${fieldId}-address`}
                                autoComplete="off"
                                value={address}
                                placeholder={info.addressPlaceholder}
                                onChange={(event) => setAddress(event.target.value)}
                                className="font-mono text-xs sm:text-sm"
                            />
                        </div>
                    )}

                    {info.needsVoice && (
                        <div className="space-y-1.5">
                            <label htmlFor={`${fieldId}-voice`} className="text-xs font-medium text-foreground">
                                Voice id
                            </label>
                            <Input
                                id={`${fieldId}-voice`}
                                autoComplete="off"
                                value={voice}
                                placeholder={status.voiceId ?? "e.g. 21m00Tcm4TlvDq8ikWAM"}
                                aria-invalid={voiceError}
                                onChange={(event) => setVoice(event.target.value)}
                                className="font-mono text-xs sm:text-sm"
                            />
                            {voiceError && (
                                <p className="text-xs text-rose-700 dark:text-rose-400">
                                    Voice id must be 1 to 64 letters or digits.
                                </p>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <KeyRound className="size-3" aria-hidden="true" />
                        Encrypted at rest · never displayed again
                    </span>
                    <Button type="submit" size="sm" disabled={!ready || busy}>
                        {status.configured ? "Replace key" : "Save key"}
                    </Button>
                </div>
            </div>
        </form>
    );
}
