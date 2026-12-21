import { Clock3, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { formatClock } from "@/features/testmanagement/utils/attempt.utils";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

interface ExamHeaderProps {
  title: string;
  answered: number;
  total: number;
  percent: number;
  secondsLeft: number;
  candidateName?: string;
  wide?: boolean;
  children?: ReactNode;
  onSubmit: () => void;
}

export function ExamHeader({
  title,
  answered,
  total,
  percent,
  secondsLeft,
  candidateName,
  wide = false,
  children,
  onSubmit,
}: ExamHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[#E3E9F1] bg-white/95 backdrop-blur-sm">
      <div
        className={cn(
          "mx-auto flex min-h-[62px] w-full items-center gap-5 px-5 lg:px-7",
          !wide && "max-w-[1480px]",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex shrink-0 items-center gap-1.5 text-sm font-bold tracking-tight text-[#14243B]">
            <span>Fsoft Learning</span>
            <span
              className="h-2 w-2 rounded-full bg-[#F37021]"
              aria-hidden="true"
            />
          </div>
          <span
            className="hidden h-6 w-px bg-[#E2E8F0] sm:block"
            aria-hidden="true"
          />
          <h1 className="truncate text-sm font-semibold text-[#34465D]">
            {title}
          </h1>
        </div>

        <div className="hidden w-[270px] shrink-0 items-center gap-3 md:flex">
          <span className="whitespace-nowrap text-[11px] font-medium text-[#536575]">
            Progress: {answered}/{total} questions
          </span>
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-[#E6EDF5]"
            role="progressbar"
            aria-label="Assessment progress"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[#0E817B] transition-[width]"
              style={{ width: percent + "%" }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-md border px-2.5 py-2 font-mono text-xs font-bold tabular-nums",
              secondsLeft < 300
                ? "border-[#F6C9AF] bg-[#FFF1E8] text-[#B84A0A]"
                : "border-[#D9E5F5] bg-[#EFF5FF] text-[#203A5B]",
            )}
            aria-label={"Time remaining " + formatClock(secondsLeft)}
          >
            <Clock3 className="h-3.5 w-3.5" />
            <span aria-live="off">{formatClock(secondsLeft)}</span>
          </div>
          <Button
            type="button"
            onClick={onSubmit}
            className="h-9 rounded-md bg-[#F37021] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#D95D12]"
          >
            Submit
          </Button>
          {candidateName && (
            <span className="hidden max-w-[160px] truncate text-xs font-medium text-[#34465D] lg:inline">
              {candidateName}
            </span>
          )}
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A94708] text-white"
            aria-label={
              candidateName ? "Candidate " + candidateName : "Student"
            }
          >
            <UserRound className="h-4 w-4" />
          </span>
        </div>
      </div>
      {children}
    </header>
  );
}
