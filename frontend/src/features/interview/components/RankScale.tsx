import type { Rank } from "../api/interview_http.api";

const RANKS: Rank[] = ["Beginner", "Intermediate", "Experienced", "Proficient"];

/** Thang bốn mức, mỗi mức 25 điểm (xem rankOf). Điểm và tên mức đã có dạng chữ bên cạnh nên thang này chỉ để nhìn. */
export function RankScale({ score, rank, tone, labels = false }: { score: number; rank: Rank; tone: string; labels?: boolean }) {
  return <div aria-hidden className="relative">
    <div className="grid grid-cols-4 gap-[3px]">{RANKS.map(item => <div key={item}>
      <div className={`h-2 ${item === rank ? tone : "bg-slate-200 dark:bg-slate-700"} ${item === RANKS[0] ? "rounded-l" : ""} ${item === RANKS[3] ? "rounded-r" : ""}`} />
      {labels && <p className={`mt-2 text-[11px] sm:text-xs ${item === rank ? "font-semibold text-slate-900" : "text-slate-600"}`}>{item}</p>}
    </div>)}</div>
    <i data-testid="rank-marker" className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-sm bg-foreground ring-2 ring-card" style={{ left: `${score}%` }} />
  </div>;
}
