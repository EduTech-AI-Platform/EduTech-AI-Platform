import { FlaskConical } from "lucide-react";
import { isDemoMode } from "../api/interview.api";

export function DemoNotice({ compact = false }: { compact?: boolean }) {
    if (!isDemoMode) return null;
    return (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <FlaskConical className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <p>
                <strong>Demo mode.</strong>{" "}
                {compact
                    ? "Nothing is sent. The AI is simulated."
                    : "Nothing is emailed and no real AI is called. Your data stays in this browser. Open the candidate link in a second tab to play both sides."}
            </p>
        </div>
    );
}
