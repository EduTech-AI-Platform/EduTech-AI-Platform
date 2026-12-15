import { Bot, KeyRound, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { CreditAdminPanel } from "../components/CreditAdminPanel";
import { CreditPanel } from "../components/CreditPanel";
import { ProviderKeyForm } from "../components/ProviderKeyForm";
import { AI_PROVIDERS, NO_DEFAULT_MODEL } from "../constants/aiProviders";
import {
    useAiModels,
    useAiSettings,
    useAllCredits,
    useCredit,
    useDeleteOwnKey,
    useDeleteSystemKey,
    useGrantCredit,
    useSaveAiSettings,
    useSaveOwnKey,
    useSaveSystemKey,
} from "../hooks/useInterviewQueries";
import type { AiKeyStatus, AiProviderCode, KeySource } from "../types/interview.types";

const SOURCE_CHOICES: readonly { value: KeySource; title: string; text: string }[] = [
    { value: "SYSTEM", title: "System models", text: "Run on the keys of the platform. No key of your own is needed." },
    { value: "OWN", title: "My own API keys", text: "Run on the keys you save below. Your provider bills you." },
];

function configuredProviders(keys: AiKeyStatus[]): Set<AiProviderCode> {
    return new Set(keys.filter((key) => key.configured).map((key) => key.providerCode));
}

function statusOf(keys: AiKeyStatus[], provider: AiProviderCode): AiKeyStatus {
    return keys.find((key) => key.providerCode === provider)
        ?? { providerCode: provider, configured: false, lastFour: null, baseUrl: null, voiceId: null, updatedAt: null };
}

export default function AiSettingsPage() {
    const { data: settings, isLoading } = useAiSettings();
    const { data: models = [] } = useAiModels();
    const credit = useCredit().data;
    const allCredits = useAllCredits(settings?.canManageSystem === true).data ?? [];
    const grantCredit = useGrantCredit();
    const saveSettings = useSaveAiSettings();
    const saveOwn = useSaveOwnKey();
    const removeOwn = useDeleteOwnKey();
    const saveSystem = useSaveSystemKey();
    const removeSystem = useDeleteSystemKey();
    const [draftSource, setDraftSource] = useState<KeySource | null>(null);
    const [draftModel, setDraftModel] = useState<string | null>(null);

    if (isLoading || !settings) {
        return <p className="text-sm text-muted-foreground">Loading...</p>;
    }

    const source = draftSource ?? settings.keySource;
    const modelId = draftModel ?? settings.modelId ?? NO_DEFAULT_MODEL;
    const keys = source === "OWN" ? settings.ownKeys : settings.systemKeys;
    const usable = configuredProviders(keys);
    const options = models.filter((model) => usable.has(model.providerCode));
    const chosenModel = models.find((model) => model.id === modelId);
    const modelUnusable = chosenModel !== undefined && !usable.has(chosenModel.providerCode);
    const changed = source !== settings.keySource || modelId !== (settings.modelId ?? NO_DEFAULT_MODEL);
    const nothingUsable = usable.size === 0;

    const submit = () => saveSettings.mutate(
        { keySource: source, modelId: modelId === NO_DEFAULT_MODEL ? null : modelId },
        { onSuccess: () => { setDraftSource(null); setDraftModel(null); } },
    );

    return (
        <div className="mx-auto max-w-2xl space-y-6">
            <header>
                <h1 className="text-2xl font-semibold tracking-tight">AI settings</h1>
                <p className="text-sm text-muted-foreground">
                    Choose what runs the AI interviewer for the interviews you create, and the model it uses.
                </p>
            </header>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Bot className="size-4" aria-hidden="true" /> Where the AI comes from</CardTitle>
                    <CardDescription>
                        Interviews already created keep the model they have. System models are not limited by credits yet.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <fieldset className="space-y-2">
                        <legend className="sr-only">Source of the AI</legend>
                        {SOURCE_CHOICES.map((choice) => (
                            <label key={choice.value} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm">
                                <input
                                    type="radio"
                                    name="key-source"
                                    className="mt-1"
                                    checked={source === choice.value}
                                    onChange={() => setDraftSource(choice.value === settings.keySource ? null : choice.value)}
                                />
                                <span>
                                    <span className="block font-medium">{choice.title}</span>
                                    <span className="text-muted-foreground">{choice.text}</span>
                                </span>
                            </label>
                        ))}
                    </fieldset>

                    <div className="space-y-1.5">
                        <label htmlFor="default-model" className="text-sm font-medium">Default model</label>
                        <select
                            id="default-model"
                            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                            value={modelId}
                            onChange={(event) => setDraftModel(event.target.value === (settings.modelId ?? NO_DEFAULT_MODEL) ? null : event.target.value)}
                        >
                            <option value={NO_DEFAULT_MODEL}>No default (the platform chooses)</option>
                            {options.map((model) => (
                                <option key={model.id} value={model.id}>{model.providerName} · {model.name}</option>
                            ))}
                            {modelUnusable && chosenModel && <option value={chosenModel.id}>{chosenModel.providerName} · {chosenModel.name}</option>}
                        </select>
                        {nothingUsable && (
                            <p className="text-xs text-muted-foreground">
                                {source === "OWN" ? "Save a key below to pick a model." : "The administrator has not set a system key yet."}
                            </p>
                        )}
                    </div>

                    {modelUnusable && chosenModel && (
                        <Alert variant="destructive">
                            <AlertTitle>No key for {chosenModel.providerName}</AlertTitle>
                            <AlertDescription>
                                {source === "OWN" ? "Save your own key for this provider" : "Ask the administrator for a system key"} or pick another model.
                            </AlertDescription>
                        </Alert>
                    )}

                    <Button onClick={submit} disabled={!changed || modelUnusable || saveSettings.isPending}>
                        {saveSettings.isPending ? "Saving..." : "Save settings"}
                    </Button>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><KeyRound className="size-4" aria-hidden="true" /> My API keys</CardTitle>
                    <CardDescription>A key is encrypted before it is stored and is never shown again; only its last four characters are.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {AI_PROVIDERS.filter((provider) => !provider.systemOnly).map((provider) => (
                        <ProviderKeyForm
                            key={provider.code}
                            scope="own"
                            provider={provider.code}
                            status={statusOf(settings.ownKeys, provider.code)}
                            busy={saveOwn.isPending || removeOwn.isPending}
                            onSave={(input) => saveOwn.mutateAsync({ provider: provider.code, ...input })}
                            onRemove={() => removeOwn.mutate(provider.code)}
                        />
                    ))}
                </CardContent>
            </Card>

            {credit && (
                <Card>
                    <CardHeader>
                        <CardTitle>My credit</CardTitle>
                        <CardDescription>What an administrator gave you and what the platform spent on your interviews.</CardDescription>
                    </CardHeader>
                    <CardContent><CreditPanel credit={credit} /></CardContent>
                </Card>
            )}

            {settings.canManageSystem && (
                <Card>
                    <CardHeader>
                        <CardTitle>Credit of the interviewers</CardTitle>
                        <CardDescription>Give an interviewer credit in US dollars, or take some back with a negative amount.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <CreditAdminPanel
                            balances={allCredits}
                            busy={grantCredit.isPending}
                            onGrant={(userId, amountUsd, note) => grantCredit.mutateAsync({ userId, amountUsd, note })}
                        />
                    </CardContent>
                </Card>
            )}

            {settings.canManageSystem && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" aria-hidden="true" /> System keys</CardTitle>
                        <CardDescription>
                            For administrators. Everyone who picks "System models" runs on these keys, so keep them current.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {AI_PROVIDERS.map((provider) => (
                            <ProviderKeyForm
                                key={provider.code}
                                scope="system"
                                provider={provider.code}
                                status={statusOf(settings.systemKeys, provider.code)}
                                busy={saveSystem.isPending || removeSystem.isPending}
                                onSave={(input) => saveSystem.mutateAsync({ provider: provider.code, ...input })}
                                onRemove={() => removeSystem.mutate(provider.code)}
                            />
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
