import { Clock3, PanelsTopLeft } from "lucide-react";
import type { WindowProctoringStats } from "../types/attempt";

export function WindowProctoringSummary({ warningCount, totalAwayMillis }: WindowProctoringStats) {
  const seconds = Math.floor(totalAwayMillis / 1000);
  return (
    <section aria-label="Window proctoring" className="mt-6 rounded-md border border-slate-200 bg-white p-6 text-left">
      <h2 className="text-lg font-semibold text-slate-900">Window proctoring</h2>
      <div className="mt-4 flex flex-wrap gap-8">
        <div className="flex items-center gap-3">
          <PanelsTopLeft className="size-7 text-slate-500" />
          <div><p className="text-2xl font-semibold text-slate-900">{warningCount} <span className="text-sm font-normal">time(s)</span></p>
            <p className="text-sm text-slate-500">Window warnings</p></div>
        </div>
        <div className="flex items-center gap-3">
          <Clock3 className="size-7 text-slate-500" />
          <div><p className="text-2xl font-semibold text-slate-900">{Math.floor(seconds / 60)}m {seconds % 60}s</p>
            <p className="text-sm text-slate-500">Total time away</p></div>
        </div>
      </div>
    </section>
  );
}
