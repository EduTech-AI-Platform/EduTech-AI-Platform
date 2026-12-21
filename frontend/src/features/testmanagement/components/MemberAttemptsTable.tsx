import { ScoreText } from "@/features/testmanagement/components/ScoreText";
import type { MemberAttemptDTO } from "@/features/testmanagement/types/candidateMember";
import {
  formatDateTime,
  scoreView,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import {
  durationText,
  SUBMIT_REASON_LABEL,
} from "@/features/testmanagement/utils/candidateMember.utils";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { Link } from "react-router-dom";

export function MemberAttemptsTable({
  attempts,
  assessmentId,
  linkId,
}: {
  attempts: MemberAttemptDTO[];
  assessmentId: string;
  linkId: string;
}) {
  if (attempts.length === 0) {
    return (
      <p className="px-6 pb-6 text-sm text-muted-foreground">
        This candidate has not started an attempt yet.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader className="bg-muted/40">
        <TableRow>
          <TableHead className="pl-6">Attempt</TableHead>
          <TableHead>Started</TableHead>
          <TableHead>Submitted</TableHead>
          <TableHead>Time used</TableHead>
          <TableHead>How it ended</TableHead>
          <TableHead>Score</TableHead>
          <TableHead>Grading</TableHead>
          <TableHead className="w-24 pr-6 text-right">
            <span className="sr-only">Review</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {attempts.map((attempt) => {
          const view = scoreView(attempt);
          const finished = attempt.status === "SUBMITTED";
          return (
            <TableRow key={attempt.id}>
              <TableCell className="py-3 pl-6 font-medium">
                #{attempt.number}
              </TableCell>
              <TableCell className="text-sm tabular-nums">
                {formatDateTime(attempt.startedAt)}
              </TableCell>
              <TableCell className="text-sm tabular-nums">
                {formatDateTime(attempt.submittedAt)}
              </TableCell>
              <TableCell className="text-sm tabular-nums">
                {durationText(attempt.durationSeconds)}
              </TableCell>
              <TableCell>
                {finished ? (
                  <span className="text-sm">
                    {attempt.submitReason
                      ? SUBMIT_REASON_LABEL[attempt.submitReason]
                      : "Submitted"}
                  </span>
                ) : (
                  <Badge>In progress</Badge>
                )}
              </TableCell>
              <TableCell>
                {finished ? (
                  <ScoreText member={attempt} />
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell>
                {finished && view.status ? (
                  <Badge variant="outline" title={view.statusTitle}>
                    {view.status}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="pr-6 text-right">
                {finished ? (
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        to={candidatePaths.attempt(
                          assessmentId,
                          linkId,
                          attempt.id,
                        )}
                      >
                        View answers
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        to={candidatePaths.grade(
                          assessmentId,
                          linkId,
                          attempt.id,
                        )}
                      >
                        Review
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
