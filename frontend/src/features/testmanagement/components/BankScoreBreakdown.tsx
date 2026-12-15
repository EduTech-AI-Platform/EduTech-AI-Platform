import type { BankScoreDTO } from "@/features/testmanagement/types/attemptGrading";
import {
  bankScoreLabel,
  ungradedNote,
} from "@/features/testmanagement/utils/attemptGrading.utils";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";

export function BankScoreBreakdown({ banks }: { banks: BankScoreDTO[] }) {
  if (banks.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <h2 className="text-base font-semibold">Score by question bank</h2>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {banks.map((bank) => (
            <li
              key={bank.bankId}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
            >
              <span>{bank.bankName ?? "Question bank"}</span>
              <span className="flex items-center gap-3">
                {bank.ungradedCount > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {ungradedNote(bank)}
                  </span>
                )}
                <span className="font-medium">{bankScoreLabel(bank)}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
