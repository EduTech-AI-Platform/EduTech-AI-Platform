import { InterviewOperations } from "../components/InterviewOperations";
import { PageHeader } from "@/shared/components/page/PageHeader";
import {
    Bot,
    Check,
    ChevronDown,
    Coins,
    Cpu,
    Gauge,
    KeyRound,
    RotateCcw,
    Server,
    ShieldCheck,
    SlidersHorizontal,
    TriangleAlert,
    Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { CreditAdminPanel } from "../components/CreditAdminPanel";
import { CreditPanel } from "../components/CreditPanel";
import { PendingVideoPanel } from "../components/PendingVideoPanel";
import { canUseGemini, useGeminiProjects } from "../api/geminiProjects";
import { GeminiProjectsPanel } from "../components/GeminiProjectsPanel";
import { PlatformKeyPanel } from "../components/PlatformKeyPanel";
import { ProviderKeyForm } from "../components/ProviderKeyForm";
import { QuotaAdminPanel, QuotaSummary } from "../components/QuotaPanel";
import { AI_PROVIDERS, NO_DEFAULT_MODEL } from "../constants/aiProviders";
import {
    useAiModels,
    useAiSettings,
    useAllCredits,
    useCredit,
    useDeleteOwnKey,
    useDeleteSystemKey,
    useGrantCredit,
    useQuota,
    useSaveAiSettings,
    useSaveOwnKey,
    useSaveSystemKey,
} from "../hooks/useInterviewQueries";
import type { AiKeyStatus, AiProviderCode, KeySource } from "../types/interview.types";
import { formatUsd } from "../utils/money";

const SOURCE_CHOICES: readonly {
    value: KeySource;
    title: string;
    text: string;
    icon: typeof Server;
    tag: string;
}[] = [
    {
        value: "SYSTEM",
        title: "System models",
        text: "Run on the keys of the platform. No key of your own is needed.",
        icon: Server,
        tag: "Platform managed",
    },
    {
        value: "OWN",
        title: "My own API keys",
        text: "Run on the keys you save below. Your provider bills you.",
        icon: KeyRound,
        tag: "Bring your own key",
    },
];

function configuredProviders(keys: AiKeyStatus[]): Set<AiProviderCode> {
    return new Set(keys.filter((key) => key.configured).map((key) => key.providerCode));
}

function statusOf(keys: AiKeyStatus[], provider: AiProviderCode): AiKeyStatus {
    return keys.find((key) => key.providerCode === provider)
        ?? { providerCode: provider, configured: false, lastFour: null, baseUrl: null, voiceId: null, updatedAt: null };
}

function SettingsLoadingState() {
    return (
        <div className="w-full min-w-0 space-y-6" aria-busy="true">
            <div className="space-y-2">
                <Skeleton className="h-8 w-44" />
                <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="h-24 rounded-xl" />
            </div>
            <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
                <div className="hidden space-y-2 lg:block">
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                </div>
                <div className="space-y-6">
                    <Skeleton className="h-72 w-full rounded-xl" />
                    <Skeleton className="h-64 w-full rounded-xl" />
                </div>
            </div>
        </div>
    );
}

interface NavSectionItem {
    id: string;
    label: string;
    icon: typeof Bot;
    badge?: string;
}

export default function AiSettingsPage() {
    const { data: settings, isLoading, isError } = useAiSettings();
    const { data: models = [] } = useAiModels();
    const credit = useCredit().data;
    const quota = useQuota();
    const allCredits = useAllCredits(settings?.canManageSystem === true).data ?? [];
    const grantCredit = useGrantCredit();
    const saveSettings = useSaveAiSettings();
    const saveOwn = useSaveOwnKey();
    const removeOwn = useDeleteOwnKey();
    const saveSystem = useSaveSystemKey();
    const removeSystem = useDeleteSystemKey();
    const [draftSource, setDraftSource] = useState<KeySource | null>(null);
    const projects = useGeminiProjects((draftSource ?? settings?.keySource) === "OWN");
    const [draftModel, setDraftModel] = useState<string | null>(null);
    const [activeSection, setActiveSection] = useState("ai-engine");

    const hasCredit = Boolean(credit);
    const canManageSystem = settings?.canManageSystem === true;
    const activeKeySource = draftSource ?? settings?.keySource ?? "SYSTEM";
    const showOwnKeys = activeKeySource === "OWN";

    useEffect(() => {
        if (!settings || typeof IntersectionObserver === "undefined") return;
        const ids = [
            "ai-engine",
            ...(showOwnKeys ? ["personal-keys"] : []),
            ...(hasCredit ? ["my-credit"] : []),
            "my-allowance",
            ...(canManageSystem ? ["admin-operations", "admin-quotas", "admin-credits", "admin-keys"] : []),
        ];
        const elements = ids
            .map((id) => document.getElementById(id))
            .filter((el): el is HTMLElement => el !== null);
        if (elements.length === 0) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
                if (visible[0]?.target.id) {
                    setActiveSection(visible[0].target.id);
                }
            },
            { rootMargin: "-15% 0px -65% 0px", threshold: 0 },
        );
        elements.forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, [settings, showOwnKeys, hasCredit, canManageSystem]);

    if (isError) {
        return <Alert variant="destructive"><AlertTitle>AI settings are unavailable</AlertTitle><AlertDescription>Your account may not have permission to view AI settings. Contact an administrator if you need access.</AlertDescription></Alert>;
    }
    if (isLoading || !settings) {
        return <SettingsLoadingState />;
    }

    const source = draftSource ?? settings.keySource;
    const modelId = draftModel ?? settings.modelId ?? NO_DEFAULT_MODEL;
    const keys = source === "OWN" ? settings.ownKeys : settings.systemKeys;
    const usable = configuredProviders(keys);
    const hasSingleKey = statusOf(settings.ownKeys, "GEMINI").configured;
    const personalGemini = canUseGemini(projects.data ?? [], hasSingleKey);
    if (source === "OWN") {
        if (personalGemini) usable.add("GEMINI");
        else usable.delete("GEMINI");
    }
    const options = models.filter((model) => usable.has(model.providerCode));
    const chosenModel = models.find((model) => model.id === modelId);
    const modelUnusable = chosenModel !== undefined && !usable.has(chosenModel.providerCode);
    const changed = source !== settings.keySource || modelId !== (settings.modelId ?? NO_DEFAULT_MODEL);
    const nothingUsable = usable.size === 0;

    const ownProviders = AI_PROVIDERS.filter((provider) => !provider.systemOnly);
    const ownConfiguredCount = ownProviders.filter((provider) =>
        provider.code === "GEMINI" ? personalGemini : statusOf(settings.ownKeys, provider.code).configured).length;
    const systemConfiguredCount = AI_PROVIDERS.filter((provider) => statusOf(settings.systemKeys, provider.code).configured).length;
    const activeConfiguredCount = source === "OWN" ? ownConfiguredCount : systemConfiguredCount;
    const activeTotalProviders = source === "OWN" ? ownProviders.length : AI_PROVIDERS.length;

    const savedModelLabel = settings.modelId
        ? (models.find((m) => m.id === settings.modelId)?.name ?? "Custom default")
        : "Platform chooses";
    const availableUsd = credit ? (credit.availableUsd ?? credit.balanceUsd) : null;

    const workspaceNav: NavSectionItem[] = [
        { id: "ai-engine", label: "AI engine", icon: Bot },
        ...(showOwnKeys
            ? [{ id: "personal-keys", label: "Personal keys", icon: KeyRound, badge: `${ownConfiguredCount}/${ownProviders.length}` }]
            : []),
        ...(credit ? [{ id: "my-credit", label: "Credit", icon: Wallet }] : []),
        { id: "my-allowance", label: "Allowance", icon: Gauge },
    ];

    const adminNav: NavSectionItem[] = settings.canManageSystem
        ? [
            { id: "admin-operations", label: "Operations", icon: Gauge },
            { id: "admin-quotas", label: "Interviewer quotas", icon: SlidersHorizontal },
            { id: "admin-credits", label: "Interviewer credits", icon: Coins },
            { id: "admin-keys", label: "Platform keys", icon: ShieldCheck, badge: `${systemConfiguredCount}/${AI_PROVIDERS.length}` },
        ]
        : [];

    const jumpTo = (sectionId: string) => {
        setActiveSection(sectionId);
        document.getElementById(sectionId)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    };

    const submit = () => saveSettings.mutate(
        { keySource: source, modelId: modelId === NO_DEFAULT_MODEL ? null : modelId },
        { onSuccess: () => { setDraftSource(null); setDraftModel(null); } },
    );

    const discard = () => {
        setDraftSource(null);
        setDraftModel(null);
    };

    return (
        <div className="w-full min-w-0 space-y-6">
            <PageHeader
                title="AI settings"
                description="Select a model for new interviews and manage your credit and daily allowance."
                badge={<span className="rounded-md border bg-muted px-2 py-1 text-xs font-medium">
                    {settings.canManageSystem ? "Administrator" : "Interviewer"}
                </span>}
            />

            <section aria-label="Configuration summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div className="rounded-xl border bg-card p-4 shadow-2xs">
                    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>Active engine</span>
                        <Cpu className="size-4" aria-hidden="true" />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                        <span
                            className={cn(
                                "size-2 shrink-0 rounded-full",
                                usable.size > 0 ? "bg-emerald-500" : "bg-amber-500",
                            )}
                            aria-hidden="true"
                        />
                        <p className="break-words text-sm font-semibold text-foreground">
                            {settings.keySource === "OWN" ? "Own API keys" : "Platform models"}
                        </p>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{savedModelLabel}</p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-2xs">
                    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>Active credentials</span>
                        <KeyRound className="size-4" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-lg font-semibold tabular-nums text-foreground">
                        {activeConfiguredCount}
                        <span className="text-sm font-normal text-muted-foreground"> / {activeTotalProviders} ready</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {options.length} {options.length === 1 ? "model" : "models"} selectable
                    </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-2xs">
                    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>Available balance</span>
                        <Wallet className="size-4" aria-hidden="true" />
                    </div>
                    <p className={cn(
                        "mt-2 text-lg font-semibold tabular-nums",
                        credit && credit.enforced && (availableUsd ?? 0) <= 0
                            ? "text-rose-700 dark:text-rose-400"
                            : "text-foreground",
                    )}>
                        {availableUsd !== null ? formatUsd(availableUsd) : "—"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {credit ? (credit.enforced ? "Enforced for premium services" : "Enforcement disabled") : "Loading balance"}
                    </p>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-2xs">
                    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                        <span>Daily capacity</span>
                        <Gauge className="size-4" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-lg font-semibold tabular-nums text-foreground">
                        {quota.data ? (
                            <>
                                {quota.data.remainingToday}
                                <span className="text-sm font-normal text-muted-foreground"> left today</span>
                            </>
                        ) : "—"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {quota.data ? `${quota.data.usedToday} used · max ${quota.data.maxMinutes} min` : "Loading allowance"}
                    </p>
                </div>
            </section>

            <div className="grid items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
                <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-4">
                    <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-5 lg:overflow-visible lg:pb-0">
                        <div className="flex items-center gap-1 lg:flex-col lg:items-stretch lg:gap-1">
                            <p className="hidden px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground lg:block">
                                Workspace
                            </p>
                            {workspaceNav.map((item) => {
                                const Icon = item.icon;
                                const active = activeSection === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        aria-current={active ? "location" : undefined}
                                        onClick={() => jumpTo(item.id)}
                                        className={cn(
                                            "flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                                            active
                                                ? "bg-accent font-medium text-accent-foreground"
                                                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                        )}
                                    >
                                        <span className="flex items-center gap-2">
                                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                                            <span>{item.label}</span>
                                        </span>
                                        {item.badge && (
                                            <span className="rounded-md bg-background/80 px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground ring-1 ring-border">
                                                {item.badge}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {adminNav.length > 0 && (
                            <div className="flex items-center gap-1 border-l border-border pl-2 lg:flex-col lg:items-stretch lg:gap-1 lg:border-l-0 lg:border-t lg:pl-0 lg:pt-4">
                                <p className="hidden px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground lg:block">
                                    Administration
                                </p>
                                {adminNav.map((item) => {
                                    const Icon = item.icon;
                                    const active = activeSection === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            aria-current={active ? "location" : undefined}
                                            onClick={() => jumpTo(item.id)}
                                            className={cn(
                                                "flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                                                active
                                                    ? "bg-accent font-medium text-accent-foreground"
                                                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                                            )}
                                        >
                                            <span className="flex items-center gap-2">
                                                <Icon className="size-4 shrink-0" aria-hidden="true" />
                                                <span>{item.label}</span>
                                            </span>
                                            {item.badge && (
                                                <span className="rounded-md bg-background/80 px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground ring-1 ring-border">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </nav>

                <div className="min-w-0 space-y-6">
                    <Card id="ai-engine" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                        <CardHeader className="border-b border-border/70 py-5">
                            <CardTitle className="flex items-center gap-2.5 text-base">
                                <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                    <Bot className="size-4" aria-hidden="true" />
                                </span>
                                Where the AI comes from
                            </CardTitle>
                            <CardDescription>
                                Interviews already created keep the model they have. Credit and interview allowances apply according to your selected services.
                            </CardDescription>
                            {changed && (
                                <CardAction>
                                    <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                        Unsaved changes
                                    </Badge>
                                </CardAction>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-5 py-5">
                            <fieldset className="space-y-2.5">
                                <legend className="sr-only">Source of the AI</legend>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {SOURCE_CHOICES.map((choice) => {
                                        const Icon = choice.icon;
                                        const selected = source === choice.value;
                                        return (
                                            <label
                                                key={choice.value}
                                                className={cn(
                                                    "relative flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 text-sm transition-all",
                                                    selected
                                                        ? "border-primary bg-primary/[0.03] ring-1 ring-primary/20"
                                                        : "border-border/80 bg-background hover:border-foreground/25 hover:bg-muted/20",
                                                )}
                                            >
                                                <input
                                                    type="radio"
                                                    name="key-source"
                                                    className="sr-only"
                                                    checked={selected}
                                                    onChange={() => setDraftSource(choice.value === settings.keySource ? null : choice.value)}
                                                />
                                                <span
                                                    className={cn(
                                                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                                                        selected
                                                            ? "border-primary/30 bg-primary text-primary-foreground"
                                                            : "border-border bg-muted/40 text-muted-foreground",
                                                    )}
                                                >
                                                    <Icon className="size-4" aria-hidden="true" />
                                                </span>
                                                <span className="min-w-0 flex-1 space-y-1">
                                                    <span className="flex items-center justify-between gap-2">
                                                        <span className="font-semibold text-foreground">{choice.title}</span>
                                                        <span
                                                            className={cn(
                                                                "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                                                                selected
                                                                    ? "border-primary bg-primary text-primary-foreground"
                                                                    : "border-muted-foreground/35 bg-background",
                                                            )}
                                                            aria-hidden="true"
                                                        >
                                                            {selected && <Check className="size-2.5 stroke-[3]" />}
                                                        </span>
                                                    </span>
                                                    <span className="block text-xs leading-relaxed text-muted-foreground">
                                                        {choice.text}
                                                    </span>
                                                    {choice.value === "OWN" && ownConfiguredCount > 0 && (
                                                        <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                                            {ownConfiguredCount}/{ownProviders.length} keys saved
                                                        </span>
                                                    )}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </fieldset>

                            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/15 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label htmlFor="default-model" className="text-sm font-medium text-foreground">
                                        Default model
                                    </label>
                                    <Badge variant="secondary" className="text-[11px] tabular-nums">
                                        {options.length} {options.length === 1 ? "model" : "models"} ready
                                    </Badge>
                                </div>
                                <div className="relative">
                                    <select
                                        id="default-model"
                                        className="h-10 w-full appearance-none rounded-lg border border-input bg-background px-3 pr-9 text-sm shadow-2xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                        value={modelId}
                                        onChange={(event) => setDraftModel(event.target.value === (settings.modelId ?? NO_DEFAULT_MODEL) ? null : event.target.value)}
                                    >
                                        <option value={NO_DEFAULT_MODEL}>No default (the platform chooses)</option>
                                        {options.map((model) => (
                                            <option key={model.id} value={model.id}>{model.providerName} · {model.name}</option>
                                        ))}
                                        {modelUnusable && chosenModel && (
                                            <option value={chosenModel.id}>{chosenModel.providerName} · {chosenModel.name}</option>
                                        )}
                                    </select>
                                    <ChevronDown
                                        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                </div>
                                {nothingUsable && (
                                    <p className="text-xs text-muted-foreground">
                                        {source === "OWN"
                                            ? "Save a key below to pick a model."
                                            : "The administrator has not set a system key yet."}
                                    </p>
                                )}
                            </div>

                            {modelUnusable && chosenModel && (
                                <Alert variant="destructive">
                                    <TriangleAlert aria-hidden="true" />
                                    <AlertTitle>No key for {chosenModel.providerName}</AlertTitle>
                                    <AlertDescription>
                                        {source === "OWN" ? "Save your own key for this provider" : "Ask the administrator for a system key"} or pick another model.
                                    </AlertDescription>
                                </Alert>
                            )}
                        </CardContent>
                        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/20 py-3.5">
                            <p className="text-xs text-muted-foreground">
                                Applies to new interviews created after saving.
                            </p>
                            <div className="flex items-center gap-2">
                                {changed && (
                                    <Button type="button" variant="ghost" size="sm" onClick={discard} disabled={saveSettings.isPending}>
                                        <RotateCcw className="size-3.5" aria-hidden="true" />
                                        Reset
                                    </Button>
                                )}
                                <Button onClick={submit} disabled={!changed || modelUnusable || saveSettings.isPending}>
                                    {saveSettings.isPending ? "Saving..." : "Save settings"}
                                </Button>
                            </div>
                        </CardFooter>
                    </Card>

                    {showOwnKeys && (
                        <Card id="personal-keys" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                            <CardHeader className="border-b border-border/70 py-5">
                                <CardTitle className="flex items-center gap-2.5 text-base">
                                    <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                        <KeyRound className="size-4" aria-hidden="true" />
                                    </span>
                                    My API keys
                                </CardTitle>
                                <CardDescription>
                                    A key is encrypted before it is stored and is never shown again; only its last four characters are.
                                </CardDescription>
                                <CardAction>
                                    <Badge variant="outline" className="tabular-nums text-xs">
                                        {ownConfiguredCount} of {ownProviders.length} configured
                                    </Badge>
                                </CardAction>
                            </CardHeader>
                            <CardContent className="space-y-4 py-5">
                                <GeminiProjectsPanel query={projects} hasSingleKey={hasSingleKey} />
                                {ownProviders.map((provider) => (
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
                    )}

                    {credit && (
                        <Card id="my-credit" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                            <CardHeader className="border-b border-border/70 py-5">
                                <CardTitle className="flex items-center gap-2.5 text-base">
                                    <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                        <Wallet className="size-4" aria-hidden="true" />
                                    </span>
                                    My credit
                                </CardTitle>
                                <CardDescription>
                                    What an administrator gave you and what the platform spent on your interviews.
                                </CardDescription>
                                <CardAction>
                                    <Badge
                                        variant="outline"
                                        className={cn(
                                            "text-xs",
                                            credit.enforced
                                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                : "text-muted-foreground",
                                        )}
                                    >
                                        {credit.enforced ? "Enforced" : "Not enforced"}
                                    </Badge>
                                </CardAction>
                            </CardHeader>
                            <CardContent className="py-5">
                                <CreditPanel credit={credit} />
                            </CardContent>
                        </Card>
                    )}

                    <Card id="my-allowance" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                        <CardHeader className="border-b border-border/70 py-5">
                            <CardTitle className="flex items-center gap-2.5 text-base">
                                <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                    <Gauge className="size-4" aria-hidden="true" />
                                </span>
                                My interview allowance
                            </CardTitle>
                            <CardDescription>Your allowance and limits for interviews.</CardDescription>
                            <CardAction>
                                <Badge variant="outline" className="text-xs text-muted-foreground">
                                    Resets 00:00 UTC
                                </Badge>
                            </CardAction>
                        </CardHeader>
                        <CardContent className="py-5">
                            {quota.isLoading && (
                                <div className="space-y-3">
                                    <Skeleton className="h-16 w-full rounded-xl" />
                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                        <Skeleton className="h-20 rounded-xl" />
                                        <Skeleton className="h-20 rounded-xl" />
                                        <Skeleton className="h-20 rounded-xl" />
                                        <Skeleton className="h-20 rounded-xl" />
                                    </div>
                                </div>
                            )}
                            {quota.isError && (
                                <div
                                    role="alert"
                                    className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                                >
                                    <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
                                    Could not load your allowance.
                                </div>
                            )}
                            {quota.data && <QuotaSummary quota={quota.data} />}
                        </CardContent>
                    </Card>

                    {settings.canManageSystem && (
                        <>
                            <div className="flex items-center gap-3 pt-4">
                                <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">
                                        <ShieldCheck className="size-3" aria-hidden="true" />
                                        Platform administration
                                    </Badge>
                                </div>
                                <div className="h-px flex-1 bg-border" />
                                <span className="hidden text-xs text-muted-foreground sm:inline">
                                    Applies across all interviewers
                                </span>
                            </div>

                            <InterviewOperations />

                            <Card id="admin-quotas" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                                <CardHeader className="border-b border-border/70 py-5">
                                    <CardTitle className="flex items-center gap-2.5 text-base">
                                        <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                            <SlidersHorizontal className="size-4" aria-hidden="true" />
                                        </span>
                                        Interviewer allowances
                                    </CardTitle>
                                    <CardDescription>Set limits or grant additional interviews to an interviewer.</CardDescription>
                                    <CardAction>
                                        <Badge variant="secondary" className="text-[11px]">Admin</Badge>
                                    </CardAction>
                                </CardHeader>
                                <CardContent className="py-5">
                                    <QuotaAdminPanel />
                                </CardContent>
                            </Card>

                            <Card id="admin-credits" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                                <CardHeader className="border-b border-border/70 py-5">
                                    <CardTitle className="flex items-center gap-2.5 text-base">
                                        <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                            <Coins className="size-4" aria-hidden="true" />
                                        </span>
                                        Credit of the interviewers
                                    </CardTitle>
                                    <CardDescription>
                                        Give an interviewer credit in US dollars, or take some back with a negative amount.
                                    </CardDescription>
                                    <CardAction>
                                        <Badge variant="secondary" className="text-[11px]">Admin</Badge>
                                    </CardAction>
                                </CardHeader>
                                <CardContent className="py-5">
                                    <PendingVideoPanel />
                                    <CreditAdminPanel
                                        balances={allCredits}
                                        busy={grantCredit.isPending}
                                        onGrant={(userId, amountUsd, note) => grantCredit.mutateAsync({ userId, amountUsd, note })}
                                    />
                                </CardContent>
                            </Card>

                            <Card id="admin-keys" className="scroll-mt-4 overflow-hidden gap-0 py-0">
                                <CardHeader className="border-b border-border/70 py-5">
                                    <CardTitle className="flex items-center gap-2.5 text-base">
                                        <span className="flex size-8 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-foreground">
                                            <ShieldCheck className="size-4" aria-hidden="true" />
                                        </span>
                                        System keys
                                    </CardTitle>
                                    <CardDescription>
                                        For administrators. Everyone who picks &quot;System models&quot; runs on these keys, so keep them current.
                                    </CardDescription>
                                    <CardAction>
                                        <Badge variant="outline" className="tabular-nums text-xs">
                                            {systemConfiguredCount} of {AI_PROVIDERS.length} providers configured
                                        </Badge>
                                    </CardAction>
                                </CardHeader>
                                <CardContent className="space-y-4 py-5">
                                    {AI_PROVIDERS.map((provider) => provider.code !== "ELEVENLABS" ? (
                                        <PlatformKeyPanel key={provider.code} provider={provider}
                                            status={statusOf(settings.systemKeys, provider.code)} />
                                    ) : (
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
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
