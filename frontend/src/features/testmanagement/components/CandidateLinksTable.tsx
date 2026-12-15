import { LinkStateLabel } from "@/features/testmanagement/components/LinkStateLabel";
import type { CandidateLinkOverviewDTO } from "@/features/testmanagement/types/candidateHub";
import {
  capacityShare,
  percentText,
} from "@/features/testmanagement/utils/candidateHub.utils";
import { formatLinkWindow } from "@/features/testmanagement/utils/inviteLink.utils";
import { limitsText } from "@/features/testmanagement/utils/scoreBand.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { cn } from "@/shared/lib/utils";
import { Copy } from "lucide-react";

export function CandidateLinksTable({
  rows,
  highlightId,
  onOpen,
  onCopy,
}: {
  rows: CandidateLinkOverviewDTO[];
  highlightId?: string | null;
  onOpen: (linkId: string) => void;
  onCopy: (row: CandidateLinkOverviewDTO) => void;
}) {
  return (
    <Table>
      <TableHeader className="bg-muted/40">
        <TableRow>
          <TableHead className="min-w-44 pl-6">Link</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="min-w-44">Open window</TableHead>
          <TableHead className="min-w-40">Joined</TableHead>
          <TableHead className="text-center">Submitted</TableHead>
          <TableHead className="text-center">In progress</TableHead>
          <TableHead className="text-center">To grade</TableHead>
          <TableHead className="text-center">Average</TableHead>
          <TableHead>Created by</TableHead>
          <TableHead className="w-12 pr-6">
            <span className="sr-only">Copy link</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const link = row.link;
          const limits = limitsText(
            link.passScorePercent,
            link.highScorePercent,
          );
          return (
            <TableRow
              key={link.id}
              className={cn(
                "cursor-pointer",
                link.id === highlightId && "bg-primary/10",
              )}
              onClick={() => onOpen(link.id)}
            >
              <TableCell className="whitespace-normal py-3 pl-6">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(link.id);
                  }}
                  className="text-left font-medium hover:text-primary hover:underline"
                >
                  {link.name}
                </button>
                {link.id === highlightId && (
                  <span className="ml-2 text-xs font-medium text-primary">
                    New
                  </span>
                )}
                {limits && (
                  <p className="text-xs text-muted-foreground">{limits}</p>
                )}
              </TableCell>
              <TableCell>
                <LinkStateLabel link={link} />
              </TableCell>
              <TableCell className="whitespace-normal text-sm">
                {formatLinkWindow(link.startsAt, link.endsAt)}
              </TableCell>
              <TableCell>
                <div className="space-y-1">
                  <div
                    role="img"
                    aria-label={
                      link.participantCount + " of " + link.maxParticipants
                    }
                    className="h-1.5 w-28 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full bg-primary"
                      style={{
                        width:
                          capacityShare(
                            link.participantCount,
                            link.maxParticipants,
                          ) + "%",
                      }}
                    />
                  </div>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {link.participantCount} / {link.maxParticipants}
                  </p>
                </div>
              </TableCell>
              <TableCell className="text-center tabular-nums">
                {row.submitted}
              </TableCell>
              <TableCell className="text-center tabular-nums">
                {row.inProgress}
              </TableCell>
              <TableCell
                className="text-center tabular-nums"
                title={
                  row.gradesAvailable
                    ? undefined
                    : "The grading service could not be reached"
                }
              >
                {row.gradesAvailable && row.toGrade != null ? row.toGrade : "—"}
              </TableCell>
              <TableCell className="text-center tabular-nums">
                {row.gradesAvailable ? percentText(row.averagePercent) : "—"}
              </TableCell>
              <TableCell className="text-sm">{link.ownerName || "—"}</TableCell>
              <TableCell className="pr-6">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={"Copy link " + link.name}
                  onClick={(event) => {
                    event.stopPropagation();
                    onCopy(row);
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
