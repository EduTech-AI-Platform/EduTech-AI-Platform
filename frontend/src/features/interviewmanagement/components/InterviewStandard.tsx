import { Link } from "react-router-dom";
import { INTERVIEW_TARGET_LEVELS, targetLevelLabel, type InterviewTargetLevel } from "../../testmanagement/utils/interview_target_levels";
import { useInterviewRubricOptions } from "../hooks/useInterviewQueries";

export function useInterviewStandard(id: string, departmentId?: number, enabled = true) {
    const options = useInterviewRubricOptions(enabled);
    const choices = options.data?.filter(item => !departmentId || !item.departmentId || item.departmentId === departmentId);
    const selected = choices?.find(item => item.id === id);
    const targetLevel = selected?.targetLevel;
    const valid = !options.isError && !options.isFetching && !!selected?.version && !!targetLevel
        && INTERVIEW_TARGET_LEVELS.some(level => level.value === targetLevel);
    const request = valid ? { rubricId: id, targetLevel, expectedRubricVersion: selected.version } : {};
    return { options, choices, selected, valid, request };
}

type Props = {
    standard: ReturnType<typeof useInterviewStandard>;
    value: string;
    onChange: (value: string) => void;
    optional?: boolean;
    disabled?: boolean;
    expected?: InterviewTargetLevel | null;
};

export function InterviewStandard({ standard, value, onChange, optional, disabled, expected }: Props) {
    const { options, choices, selected, valid } = standard;
    return (
        <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="interview-rubric" className="font-medium">Interview rubric</label>
                <Link className="text-xs text-primary underline" to={selected ? `/rubrics/${selected.id}?kind=INTERVIEW` : "/rubrics?kind=INTERVIEW"} target="_blank" rel="noopener noreferrer">
                    {selected ? "View criteria" : "Browse rubrics"}
                </Link>
            </div>
            <select id="interview-rubric" className="block h-9 w-full min-w-0 rounded-md border bg-background px-3"
                disabled={disabled || options.isPending} value={value} onChange={event => onChange(event.target.value)}>
                <option value="">{options.isPending ? "Loading rubrics…" : optional ? "No rubric" : "Choose a rubric"}</option>
                {value && !selected && <option value={value}>Unavailable rubric</option>}
                {choices?.map(item => <option key={item.id} value={item.id}>{item.title} ({item.criteriaCount} criteria)</option>)}
            </select>
            {options.isError ? <p role="alert" className="text-destructive">Interview rubrics could not be loaded. <button type="button" className="underline" onClick={() => void options.refetch()}>Try again</button></p>
                : options.isFetching ? <p role="status">Checking rubric…</p>
                : value && !valid ? <p role="alert" className="text-destructive">Choose an active rubric with a published version and the same target level on every criterion. Each criterion needs a description and positive points.</p>
                : selected ? <p className="text-muted-foreground">Target level · <strong className="text-foreground">{targetLevelLabel(selected.targetLevel)}</strong> · Version {selected.version}</p>
                : <p className="text-xs text-muted-foreground">{optional ? "No default grading standard selected." : "Select a rubric to set the target level."} <Link to="/rubrics/create?kind=INTERVIEW" target="_blank" rel="noopener noreferrer" className="underline">Create a rubric</Link></p>}
            {expected && valid && expected !== selected?.targetLevel && <p role="alert" className="text-destructive">This template requires {targetLevelLabel(expected)}. Select a matching rubric.</p>}
        </div>
    );
}

export function PracticeTarget({ value, onChange, disabled }: {
    value?: InterviewTargetLevel | null;
    onChange: (level: InterviewTargetLevel | null) => void;
    disabled?: boolean;
}) {
    return <label className="grid gap-2 text-sm font-medium">
        Practice level
        <select className="h-9 w-full rounded-md border bg-background px-3 font-normal" disabled={disabled}
            value={value ?? ""} onChange={e => onChange(e.target.value as InterviewTargetLevel || null)}>
            <option value="">General practice</option>
            {INTERVIEW_TARGET_LEVELS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <span className="text-xs font-normal text-muted-foreground">Practice without a rubric gives coaching feedback only.</span>
    </label>;
}
