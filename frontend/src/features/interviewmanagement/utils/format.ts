const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});

const TOKEN_COUNT = new Intl.NumberFormat("en-GB");
const USD_COST = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
});

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatDateTime(iso: string | null): string {
    return iso ? DATE_TIME.format(new Date(iso)) : "-";
}

export function formatTokens(count: number | null): string {
    return count === null ? "-" : TOKEN_COUNT.format(count);
}

export function formatUsd(cost: number | null): string {
    return cost === null ? "-" : USD_COST.format(cost);
}

export function formatAgo(iso: string, now: number = Date.now()): string {
    const elapsed = Math.max(0, now - new Date(iso).getTime());
    if (elapsed < MINUTE_MS) return "just now";
    if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
    if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} h ago`;
    return `${Math.floor(elapsed / DAY_MS)} d ago`;
}

export function actorLabel(key: string): string {
    if (key === "system") return "AI / system";
    if (key.startsWith("u:")) return "Teacher";
    return "Candidate";
}

export function initialsOf(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}
