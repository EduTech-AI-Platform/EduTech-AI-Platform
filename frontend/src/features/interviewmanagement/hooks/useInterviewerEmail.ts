import { useQuery } from "@tanstack/react-query";
import client from "@/shared/api/axios";

export interface Interviewer {
    id: number;
    email: string;
    status: string;
}

export async function users(params: { search: string } | { ids: string }, size: number, signal: AbortSignal) {
    const { data } = await client.get<{ content: Interviewer[] }>("/users", {
        params: { ...params, page: 0, size }, signal,
    });
    return data.content.filter(row => row.email && Number.isSafeInteger(row.id))
        .map(({ id, email, status }) => ({ id, email, status }));
}

export function useLedgerEmails(ids: number[]) {
    return useQuery({
        queryKey: ["interviews", "ledger-emails", ids],
        enabled: ids.length > 0,
        retry: false,
        staleTime: 60000,
        queryFn: async ({ signal }) => {
            const result = new Map<number, Interviewer>();
            for (let start = 0; start < ids.length; start += 50) {
                const batch = ids.slice(start, start + 50);
                const rows = await users({ ids: batch.join(",") }, batch.length, signal);
                for (const row of rows) if (batch.includes(row.id)) result.set(row.id, row);
            }
            return result;
        },
    });
}
