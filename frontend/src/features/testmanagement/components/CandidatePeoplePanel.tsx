import { candidateHubApi } from "@/features/testmanagement/api/candidateHub.api";
import type {
  CandidateLinkOverviewDTO,
  CandidatePeoplePageDTO,
  CandidatePersonDTO,
  PeopleQuery,
  PeopleSort,
  PersonStatus,
} from "@/features/testmanagement/types/candidateHub";
import {
  ATTEMPT_LABEL,
  attemptState,
  formatDateTime,
  scoreView,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import {
  pageCount,
  rangeText,
  SORT_LABEL,
  SORTS,
  STATUS_LABEL,
  STATUS_ORDER,
} from "@/features/testmanagement/utils/candidateHub.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { ScoreText } from "@/features/testmanagement/components/ScoreText";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { saveBlob } from "@/features/testmanagement/utils/fileDownload.utils";
import { Download, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const SEARCH_DELAY_MS = 300;

function PersonRow({
  person,
  assessmentId,
  showLink,
}: {
  person: CandidatePersonDTO;
  assessmentId: string;
  showLink: boolean;
}) {
  const member = person.member;
  const state = attemptState(member);
  const score = scoreView(member);
  return (
    <TableRow>
      <TableCell className="py-3 pl-6 whitespace-normal">
        <Link
          to={candidatePaths.member(assessmentId, person.linkId, member.id)}
          className="font-medium hover:text-primary hover:underline"
        >
          {member.fullName}
        </Link>
        <p className="text-xs text-muted-foreground">{member.email}</p>
        {member.invitationStatus === "REVOKED" && (
          <Badge variant="destructive" className="mt-1">
            Access revoked
          </Badge>
        )}
      </TableCell>
      {showLink && (
        <TableCell className="whitespace-normal text-sm">
          <Link
            to={candidatePaths.link(assessmentId, person.linkId)}
            className="hover:text-primary hover:underline"
          >
            {person.linkName}
          </Link>
        </TableCell>
      )}
      <TableCell className="text-sm tabular-nums">
        {formatDateTime(member.invitedAt)}
      </TableCell>
      <TableCell>
        {state === "NOT_STARTED" ? (
          <span className="text-muted-foreground">{ATTEMPT_LABEL[state]}</span>
        ) : (
          <div className="flex items-center gap-2">
            <Badge variant={state === "IN_PROGRESS" ? "default" : "secondary"}>
              {ATTEMPT_LABEL[state]}
            </Badge>
            {member.attemptsUsed > 1 && (
              <span className="text-xs text-muted-foreground">
                {member.attemptsUsed} attempts
              </span>
            )}
          </div>
        )}
      </TableCell>
      <TableCell>
        <ScoreText member={member} />
      </TableCell>
      <TableCell className="pr-6">
        {score.status ? (
          <Badge variant="outline" title={score.statusTitle}>
            {score.status}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
    </TableRow>
  );
}

export function CandidatePeoplePanel({
  assessmentId,
  links,
  query,
  data,
  loading,
  error,
  lockedLink = false,
  onQuery,
  onRetry,
}: {
  assessmentId: string;
  links: CandidateLinkOverviewDTO[];
  query: PeopleQuery;
  data?: CandidatePeoplePageDTO;
  loading: boolean;
  error?: string | null;
  lockedLink?: boolean;
  onQuery: (changes: Partial<PeopleQuery>) => void;
  onRetry: () => void;
}) {
  const [text, setText] = useState(query.q);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const type = (value: string) => {
    setText(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => onQuery({ q: value, page: 0 }),
      SEARCH_DELAY_MS,
    );
  };

  const counts = data?.statusCounts ?? {};
  const total = data?.total ?? 0;
  const pages = pageCount(total, query.size);
  const filtered = Boolean(
    query.q ||
    (!lockedLink && query.linkId) ||
    query.status ||
    query.needsGrading,
  );
  const countOf = (status: PersonStatus | "ALL") => counts[status] ?? 0;

  const clear = () => {
    window.clearTimeout(timer.current);
    setText("");
    onQuery({ q: "", linkId: "", status: "", needsGrading: false, page: 0 });
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const file = await candidateHubApi.exportCsv(assessmentId, query);
      saveBlob(file.blob, file.fileName);
    } catch (problem) {
      setExportError(
        getAssessmentErrorMessage(problem, "Could not export the candidates."),
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 px-6">
        {STATUS_ORDER.map((status) => {
          const active = (query.status || "ALL") === status;
          return (
            <Button
              key={status}
              size="sm"
              variant={active ? "default" : "outline"}
              aria-pressed={active}
              onClick={() =>
                onQuery({ status: status === "ALL" ? "" : status, page: 0 })
              }
            >
              {STATUS_LABEL[status]}
              {data ? " (" + countOf(status) + ")" : ""}
            </Button>
          );
        })}
        <Button
          size="sm"
          variant={query.needsGrading ? "default" : "outline"}
          aria-pressed={query.needsGrading}
          onClick={() =>
            onQuery({ needsGrading: !query.needsGrading, page: 0 })
          }
        >
          Needs grading
        </Button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search candidates"
              placeholder="Name or email"
              value={text}
              onChange={(event) => type(event.target.value)}
              className="w-52 pl-8"
            />
          </div>
          {!lockedLink && (
            <select
              aria-label="Filter by link"
              value={query.linkId}
              onChange={(event) =>
                onQuery({ linkId: event.target.value, page: 0 })
              }
              className="h-9 max-w-44 rounded-md border bg-background px-2 text-sm"
            >
              <option value="">All links</option>
              {links.map((row) => (
                <option key={row.link.id} value={row.link.id}>
                  {row.link.name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Sort"
            value={query.sort}
            onChange={(event) =>
              onQuery({ sort: event.target.value as PeopleSort, page: 0 })
            }
            className="h-9 rounded-md border bg-background px-2 text-sm"
          >
            {SORTS.map((value) => (
              <option key={value} value={value}>
                {SORT_LABEL[value]}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="outline"
            disabled={exporting || total === 0}
            onClick={exportCsv}
          >
            <Download className="h-4 w-4" />
            {exporting ? "Exporting..." : "Export CSV"}
          </Button>
        </div>
      </div>

      {exportError && (
        <p role="alert" className="px-6 text-sm text-destructive">
          {exportError}
        </p>
      )}
      {data &&
        !data.gradesAvailable &&
        (query.needsGrading || query.sort === "SCORE") && (
          <p role="status" className="px-6 text-sm text-muted-foreground">
            Grades are not available right now, so this filter or sort cannot be
            applied. Try again in a moment.
          </p>
        )}

      {error ? (
        <div className="space-y-3 px-6 py-4">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : loading && !data ? (
        <p className="px-6 py-6 text-sm text-muted-foreground">
          Loading candidates...
        </p>
      ) : total === 0 ? (
        <div className="px-6 py-8 text-center">
          <p className="font-medium">
            {query.needsGrading && !query.q && !query.status
              ? "Nothing is waiting to be graded"
              : filtered
                ? "No candidate matches"
                : "Nobody has joined yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered
              ? "Try another name or clear the filters."
              : lockedLink
                ? "Candidates appear here after they open this link."
                : "Candidates appear here after they open one of the links."}
          </p>
          {filtered && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={clear}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="min-w-52 pl-6">Candidate</TableHead>
              {!lockedLink && <TableHead>Link</TableHead>}
              <TableHead>Last joined</TableHead>
              <TableHead>Attempt</TableHead>
              <TableHead>Score</TableHead>
              <TableHead className="pr-6">Grading</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((person) => (
              <PersonRow
                key={person.member.id}
                person={person}
                assessmentId={assessmentId}
                showLink={!lockedLink}
              />
            ))}
          </TableBody>
        </Table>
      )}

      {!error && total > 0 && (
        <div className="flex items-center justify-between gap-3 px-6 pb-4 text-sm text-muted-foreground">
          <span>{rangeText(total, query.page, query.size)}</span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={query.page <= 0}
              onClick={() => onQuery({ page: query.page - 1 })}
            >
              Previous
            </Button>
            <span className="tabular-nums">
              {query.page + 1} / {pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={query.page + 1 >= pages}
              onClick={() => onQuery({ page: query.page + 1 })}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
