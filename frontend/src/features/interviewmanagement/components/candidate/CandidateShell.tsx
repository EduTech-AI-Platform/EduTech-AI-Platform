import type { ReactNode } from "react";
import { DemoNotice } from "../DemoNotice";

export function CandidateShell({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
            <div className="mx-auto w-full max-w-2xl space-y-3">
                <main className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                    <div className="h-1.5 bg-emerald-600" />
                    <div className="p-6 sm:p-8">{children}</div>
                </main>
                <DemoNotice compact />
            </div>
        </div>
    );
}
