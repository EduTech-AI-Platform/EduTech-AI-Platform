import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { users, type Interviewer } from "../hooks/useInterviewerEmail";
import { Input } from "@/shared/components/ui/input";

interface Props {
    value: Interviewer | null;
    onSelect: (value: Interviewer | null) => void;
    disabled: boolean;
    label: string;
}

export function InterviewerEmail({ value, onSelect, disabled, label }: Props) {
    const [text, setText] = useState("");
    const [debounced, setDebounced] = useState("");
    const term = value ? "" : text.trim().toLowerCase();
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(term), 350);
        return () => clearTimeout(timer);
    }, [term]);
    const searching = term.length >= 3 && term === debounced;
    const results = useQuery({
        queryKey: ["interviews", "email-search", searching ? term : ""],
        enabled: searching,
        queryFn: async ({ signal }) => (await users({ search: term }, 20, signal))
            .filter(row => row.status === "ACTIVE" && row.email.toLowerCase().includes(term)),
        retry: false,
        staleTime: 30000,
    });

    return <div className="min-w-0 flex-1 space-y-1.5 text-xs">
        <label className="grid gap-1.5 font-medium">
            {label}
            <Input className="bg-background" autoComplete="off" inputMode="email" disabled={disabled}
                placeholder="Search by email (at least 3 characters)" value={value?.email ?? text}
                onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}
                onChange={event => {
                    setText(event.target.value);
                    if (value) onSelect(null);
                }} />
        </label>
        {searching && results.isFetching && <span role="status">Searching…</span>}
        {searching && results.isError && <span role="alert">Could not search accounts. Check your access or try again.</span>}
        {searching && results.isSuccess && (results.data.length === 0
            ? <span role="status">No matching active account. Try a more specific email.</span>
            : <ul className="max-h-44 overflow-auto rounded-md border bg-background p-1">
                {results.data.map(row => <li key={row.id}>
                    <button className="w-full rounded px-2 py-2 text-left break-all hover:bg-muted focus:bg-muted"
                        type="button" disabled={disabled} onClick={() => onSelect(row)}>{row.email}</button>
                </li>)}
            </ul>)}
    </div>;
}
