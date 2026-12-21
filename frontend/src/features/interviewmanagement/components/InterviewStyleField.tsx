import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";

const descriptions: Record<string, string> = {
    RELAXED: "Supportive. Gives candidates time to think and invites them to clarify.",
    STANDARD: "Balanced. Probes unclear answers and checks reasoning.",
    STRICT: "An experienced technical lead challenges assumptions and asks candidates to defend trade-offs.",
};

interface Props {
    value: string;
    onChange: (value: string) => void;
    readOnlyName?: string;
}

export function InterviewStyleField({ value, onChange, readOnlyName }: Props) {
    const profiles = useQuery({
        queryKey: ["interview-pressure-profiles"],
        queryFn: interviewTemplateApi.pressureProfiles,
        enabled: !readOnlyName,
        retry: false,
    });
    const selected = profiles.data?.find(item => value ? item.id === value : item.code === "STANDARD");
    useEffect(() => {
        if (!readOnlyName && !value && selected) onChange(selected.id);
    }, [onChange, readOnlyName, selected, value]);
    const code = selected?.code ?? readOnlyName?.toUpperCase() ?? (!value ? "STANDARD" : "");
    return (
        <div className="grid min-w-0 content-start gap-1.5 text-sm">
            <label className="font-medium" htmlFor="interview-style">Interviewer style</label>
            {readOnlyName ? <output id="interview-style">{readOnlyName}</output> : (
                <select id="interview-style" aria-describedby="style-help" value={value || selected?.id || ""} disabled={profiles.isPending || profiles.isError}
                    className="h-9 w-full rounded-md border bg-background px-3" onChange={event => onChange(event.target.value)}>
                    {!value && !selected && <option value="">Standard (default)</option>}
                    {value && !selected && <option value={value}>Current style</option>}
                    {profiles.data?.map(item => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                </select>
            )}
            <div id="style-help" className="space-y-1 text-xs text-muted-foreground">
                <p>{descriptions[code]} The grading target stays fixed.</p>
                {selected && <p>Silence prompt after {selected.silencePromptSeconds}s · {selected.answerLimitSeconds}s per answer · Question repeats: {selected.maxQuestionRepeats}</p>}
                {profiles.isError && !readOnlyName && <p role="alert">Styles unavailable. <button type="button" className="underline" onClick={() => void profiles.refetch()}>Retry</button></p>}
            </div>
        </div>
    );
}
