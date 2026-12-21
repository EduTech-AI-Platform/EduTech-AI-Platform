import {
  CodingBrief,
  CodingTask,
} from "@/features/testmanagement/components/exam/CodingTask";
import {
  QuestionHeader,
  renderQuestionContent,
} from "@/features/testmanagement/components/exam/ExamQuestionCard";
import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import { Card, CardContent } from "@/shared/components/ui/card";

const PANE_CLASS =
  "gap-0 overflow-hidden rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)] lg:min-h-0 lg:overflow-y-auto";

interface CodingWorkspaceProps {
  number: number;
  total: number;
  question: AttemptQuestionDTO;
  code: string;
  flagged: boolean;
  locked: boolean;
  onChange: (value: string) => void;
  onToggleFlag: () => void;
}

export function CodingWorkspace({
  number,
  total,
  question,
  code,
  flagged,
  locked,
  onChange,
  onToggleFlag,
}: CodingWorkspaceProps) {
  return (
    <div className="grid gap-4 lg:h-full lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
      <Card className={PANE_CLASS} aria-label="Problem statement">
        <QuestionHeader
          number={number}
          total={total}
          question={question}
          flagged={flagged}
          onToggleFlag={onToggleFlag}
        />
        <CardContent className="space-y-5 px-6 py-5">
          <div className="rounded-lg border border-[#E0EAF7] bg-[#EEF4FD] px-5 py-4">
            <div className="text-[15px] leading-7 whitespace-pre-wrap text-[#20334D]">
              {renderQuestionContent(question.content)}
            </div>
          </div>
          {question.coding && <CodingBrief coding={question.coding} />}
        </CardContent>
      </Card>
      <Card className={PANE_CLASS} aria-label="Code editor">
        <CardContent className="px-6 py-5">
          <CodingTask
            question={question}
            code={code}
            locked={locked}
            onChange={onChange}
            showBrief={false}
          />
        </CardContent>
      </Card>
    </div>
  );
}
