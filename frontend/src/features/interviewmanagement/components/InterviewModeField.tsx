import type { InterviewMode, InterviewPurpose } from "../types/interview.types";

export const purposeLabels = {
    TECHNICAL_INTERVIEW: "Technical Interview",
    MOCK_INTERVIEW: "Mock Interview",
    COURSE_AUDIT: "Course Audit",
};

export function purposeOf(item: { purpose?: InterviewPurpose; interviewMode?: InterviewMode }) {
    return item.purpose ?? (item.interviewMode === "COACHING" ? "MOCK_INTERVIEW" : "TECHNICAL_INTERVIEW");
}

interface Props {
    value: InterviewPurpose;
    onChange: (purpose: InterviewPurpose) => void;
    disabled?: boolean;
    allowAudit?: boolean;
}

export function InterviewModeField({ value, onChange, disabled, allowAudit }: Props) {
    return (
        <div className="grid min-w-0 content-start gap-1.5 text-sm">
            <label htmlFor="interview-purpose" className="font-medium">Interview purpose</label>
            <select id="interview-purpose" value={value} disabled={disabled} aria-describedby="interview-purpose-help"
                className="h-9 w-full rounded-md border bg-background px-3"
                onChange={event => onChange(event.target.value as InterviewPurpose)}>
                {Object.entries(purposeLabels).filter(([key]) => allowAudit || key !== "COURSE_AUDIT")
                    .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <p id="interview-purpose-help" className="text-xs text-muted-foreground">
                {value === "COURSE_AUDIT" ? "Choose a saved course audit and approve learning outcomes in the next step."
                    : value === "MOCK_INTERVIEW" ? "Practice with hints and explanations. A career rubric is optional."
                    : "Assess independent skills against the career level set by the rubric."}
            </p>
        </div>
    );
}
