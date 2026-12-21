import { InterviewSkeleton } from "@/features/interview/components/InterviewSkeleton";
import { ArrowLeft, Plus } from "lucide-react";
import { isDemoMode } from "../api/interview.api";
import { useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/shared/components/page/PageHeader";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { InterviewStatusBadge } from "../components/InterviewStatusBadge";
import { INTERVIEW_PATHS } from "../constants/interview.constants";
import { useInterviewList } from "../hooks/useInterviewQueries";
import { formatAgo } from "../utils/format";

export default function InterviewListPage() {
    const [page, setPage] = useState(0);
    const { data, isLoading, isError, refetch } = useInterviewList(page);
    const interviews = data?.items;
    const newestFirst = [...(interviews ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return (
        <div className="space-y-6">
            {!isDemoMode && <Link to="/interviews" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden="true" /> Interview schedules
            </Link>}
            <PageHeader title="Interviews" description="Track private invitations, live interviews and results." primaryAction={
                <Button asChild><Link to={INTERVIEW_PATHS.teacherNew}><Plus aria-hidden="true" /> New interview</Link></Button>
            } />

            <Card className="gap-0 overflow-hidden py-0">
                <CardContent className="p-0">
                    {isLoading && <InterviewSkeleton label="Loading interviews…" />}
                    {isError && <p role="alert" className="p-4 text-sm text-rose-700">The interviews could not be loaded. <button className="underline" onClick={() => void refetch()}>Retry</button></p>}
                    {interviews && newestFirst.length === 0 && (
                        <p className="p-6 text-sm text-muted-foreground">No interviews yet. Press New interview to invite your first candidate.</p>
                    )}
                    {newestFirst.length > 0 && (
                        <Table>
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead>Candidate</TableHead>
                                    <TableHead>Position</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Created</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {newestFirst.map((interview) => (
                                    <TableRow key={interview.id}>
                                        <TableCell className="font-medium">
                                            <Link className="inline-block max-w-64 truncate align-middle underline-offset-4 hover:underline focus-visible:underline" to={INTERVIEW_PATHS.teacherDetail(interview.id)}>
                                                {interview.candidateName ?? "Candidate"}
                                            </Link>
                                        </TableCell>
                                        <TableCell>{interview.position ?? "-"}</TableCell>
                                        <TableCell><InterviewStatusBadge status={interview.status} /></TableCell>
                                        <TableCell className="text-muted-foreground">{formatAgo(interview.createdAt)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                    {data && data.totalPages > 1 && (
                        <nav className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm" aria-label="Pages">
                            <span className="text-muted-foreground">Page {data.page + 1} of {data.totalPages} ({data.totalItems} interviews)</span>
                            <span className="flex gap-2">
                                <Button variant="outline" size="sm" disabled={data.page === 0} onClick={() => setPage(data.page - 1)}>Previous</Button>
                                <Button variant="outline" size="sm" disabled={data.page + 1 >= data.totalPages} onClick={() => setPage(data.page + 1)}>Next</Button>
                            </span>
                        </nav>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
