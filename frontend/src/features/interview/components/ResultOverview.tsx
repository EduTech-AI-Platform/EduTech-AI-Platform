import type { ReactNode } from "react";
import type { Rank } from "../api/interview_http.api";
import { RankScale } from "./RankScale";

interface Props {
  score?: { score: number; rank: Rank | null };
  label: string;
  /** Hiện thay cho điểm khi chưa đủ điểm để tính tổng. */
  pending?: string;
  strengths?: string[];
  concerns?: string[];
  /** Phần tóm tắt: chữ khi xem, ô nhập khi duyệt. */
  children?: ReactNode;
}

function Points({ title, items, dot }: { title: string; items: string[]; dot: string }) {
  if (!items.length) return null;
  return <div><h3 className="text-sm font-semibold">{title}</h3>
    <ul className="mt-1.5 space-y-1.5 text-sm">{items.map(item => <li key={item} className="flex gap-2.5"><i aria-hidden className={`mt-[7px] size-[7px] shrink-0 rounded-[2px] ${dot}`} /><span>{item}</span></li>)}</ul></div>;
}

/** Kết luận của báo cáo, đặt đầu trang: điểm, mức, tóm tắt, điểm mạnh và điểm cần lưu ý. */
export function ResultOverview({ score, label, pending, strengths = [], concerns = [], children }: Props) {
  const showScore = !!score || !!pending;
  return <section aria-label="Result" className="rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className={showScore && children ? "grid gap-5 md:grid-cols-[220px_minmax(0,1fr)] md:gap-7" : ""}>
      {showScore && <div className="max-w-xs">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {score ? <>
          <p className="text-muted-foreground"><span className="text-5xl font-bold tracking-tighter text-foreground tabular-nums">{Number(score.score.toFixed(2))}</span> / 100</p>
          {score.rank && <><p className="mt-1 mb-4 font-semibold text-blue-800 dark:text-blue-300">{score.rank}</p><RankScale score={score.score} rank={score.rank} tone="bg-blue-800 dark:bg-blue-400" /></>}
        </> : <><p className="mt-1 text-xl font-semibold">No total yet</p><p className="mt-1 text-sm text-amber-800 dark:text-amber-300">{pending}</p></>}
      </div>}
      {children}
    </div>
    {(strengths.length > 0 || concerns.length > 0) && <div className="mt-5 grid gap-5 sm:grid-cols-2 sm:gap-7">
      <Points title="Strengths" items={strengths} dot="bg-emerald-600" /><Points title="Concerns" items={concerns} dot="bg-amber-500" /></div>}
  </section>;
}
