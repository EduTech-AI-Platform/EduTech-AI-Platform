import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Archive, Check, Code2, Eye, Import, Pencil, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { questionApi, questionBankApi, questionTagApi } from "@/features/testmanagement/api";
import type { QuestionDTO, QuestionTagDTO } from "@/features/testmanagement/types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";
import { AiQuestionDialog } from "@/features/testmanagement/components/AiQuestionDialog";

function CodingQuestionBankSkeleton() {
  return <div className="space-y-6" role="status" aria-label="Loading coding question bank">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1 space-y-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-2/3 max-w-lg" />
        <Skeleton className="h-4 w-full max-w-2xl" />
        <div className="flex gap-2"><Skeleton className="h-6 w-20 rounded-full" /><Skeleton className="h-6 w-24 rounded-full" /></div>
      </div>
      <div className="flex gap-2"><Skeleton className="h-10 w-28" /><Skeleton className="h-10 w-28" /></div>
    </header>
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-4">
        <div className="space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-64" /></div>
        <Skeleton className="h-10 w-28" />
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: 10 }, (_, index) => <div key={index} className="flex min-h-[140px] items-start justify-between gap-4 rounded-lg border p-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex gap-2"><Skeleton className="h-6 w-24 rounded-full" /><Skeleton className="h-6 w-20 rounded-full" /></div>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </div>
          <div className="flex gap-2"><Skeleton className="h-9 w-16" /><Skeleton className="h-9 w-16" /></div>
        </div>)}
      </CardContent>
    </Card>
  </div>;
}

export default function CodingQuestionBankDetailPage() {
  const { bankId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission, activeRole } = usePermissions();
  const [questionPage, setQuestionPage] = useState(0);
  const bankQuery = useQuery({ queryKey: ["questionBank", bankId], queryFn: () => questionBankApi.getById(bankId), enabled: Boolean(bankId) });
  const questionsQuery = useQuery({ queryKey: ["codingProblems", "bank", bankId, questionPage], queryFn: () => questionApi.getPage({ page: questionPage, size: 10, sort: ["createdAt,asc", "id,asc"] }, undefined, { type: "CODING", bankId }), enabled: Boolean(bankId) });
  const questionCountQuery = useQuery({ queryKey: ["questionCounts", bankId], queryFn: async () => (await questionApi.countByBankIds([bankId]))[bankId] ?? 0, enabled: Boolean(bankId) });
  const tagsQuery = useQuery({ queryKey: ["questionTags", "coding-bank-detail"], queryFn: () => questionTagApi.getPage({ page: 0, size: 100 }, "", { status: "ACTIVE" }) });
  const bank = bankQuery.data;
  const questions = useMemo(() => (questionsQuery.data?.content ?? questionsQuery.data?.items ?? []).filter((item: QuestionDTO) => item.type === "CODING"), [questionsQuery.data]);
  const tags = (tagsQuery.data?.content ?? tagsQuery.data?.items ?? []) as QuestionTagDTO[];
  const isAdmin = activeRole?.toUpperCase() === "ADMIN";
  const canManage = Boolean(hasPermission("QUESTION_BANK_UPDATE") && bank && (isAdmin ? bank.shared === true || bank.createdBy == null : bank.shared !== true));
  const statusMutation = useMutation({
    mutationFn: (action: "publish" | "draft" | "archive" | "restore") => action === "draft"
      ? questionBankApi.moveToDraft(bankId, { expectedUpdatedAt: bank?.updatedAt })
      : questionBankApi[action](bankId, { expectedUpdatedAt: bank?.updatedAt }),
    onSuccess: async (_, action) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["questionBank", bankId] }), queryClient.invalidateQueries({ queryKey: ["questionBanks"] })]);
      toast.success(action === "draft" ? "Coding Question Bank moved to Draft." : action === "publish" || action === "restore" ? "Coding Question Bank published." : "Coding Question Bank archived.");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || error?.message || "Could not update Coding Question Bank."),
  });
  const loading = bankQuery.isLoading || questionsQuery.isLoading;
  const invalid = !bank || bank.questionType !== "CODING";
  const listLocationState = location.state as { codingBankList?: { page?: number; search?: string; library?: "MY" | "FA" }; restoreCodingBankList?: { page?: number; search?: string; library?: "MY" | "FA" }; listPath?: string } | null;
  const codingBankList = listLocationState?.codingBankList ?? listLocationState?.restoreCodingBankList;
  const back = () => navigate(listLocationState?.listPath ?? "/coding-problems", { state: { restoreCodingBankList: codingBankList, restoreQuestionBankList: codingBankList } });

  return <MainLayout pathName={{ "coding-problems": "Coding Problems", "question-banks": bank?.name ?? "Question Bank" }}>
    <div className="mx-auto w-full max-w-6xl space-y-6 py-6"><Button type="button" variant="ghost" className="-ml-3" onClick={back}><ArrowLeft className="mr-2 size-4" />Back</Button>
      {loading ? <CodingQuestionBankSkeleton /> : invalid ? <Card><CardContent className="space-y-4 p-6"><p role="alert" className="text-sm text-destructive">Coding Question Bank could not be found.</p><Button variant="outline" onClick={back}>Return to coding problems</Button></CardContent></Card> : <>
        <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-800">Coding Question Banks</p><h1 className="mt-2 text-3xl font-bold">{bank.name}</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground">{bank.description || "No description provided."}</p><div className="mt-3 flex flex-wrap items-center gap-2"><Badge variant={bank.status === "PUBLISHED" ? "default" : "secondary"}>{bank.status}</Badge>{(bank.tagIds ?? []).map((id) => tags.find((tag) => String(tag.id) === String(id))).filter((tag): tag is QuestionTagDTO => Boolean(tag)).map((tag) => <Badge key={String(tag.id)} variant="outline">{tag.name}</Badge>)}</div></div>
          <div className="flex flex-wrap gap-2">{hasPermission("QUESTION_BANK_IMPORT") && bank.status === "DRAFT" && <Button variant="outline" onClick={() => navigate(`/coding-problems?importBankId=${bankId}`, { state: { restoreCodingBankList: codingBankList, listPath: listLocationState?.listPath } })}><Import className="mr-2 size-4" />Import problems</Button>}{canManage && bank.status === "PUBLISHED" && <Button variant="outline" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("draft")}><Pencil className="mr-2 size-4" />Move to Draft</Button>}{canManage && bank.status === "DRAFT" && <Button variant="outline" onClick={() => navigate(`/coding-problems/banks/${bankId}/edit`, { state: { codingBankList, listPath: listLocationState?.listPath } })}><Pencil className="mr-2 size-4" />Edit bank</Button>}{canManage && bank.status === "DRAFT" && questions.some((question: QuestionDTO) => question.status !== "ARCHIVED") && <Button disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("publish")}><Check className="mr-2 size-4" />Publish</Button>}{canManage && bank.status === "ARCHIVED" && <Button disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("restore")}><RotateCcw className="mr-2 size-4" />Restore and publish</Button>}{canManage && bank.status !== "ARCHIVED" && bank.status !== "DELETED" && <Button variant="outline" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("archive")}><Archive className="mr-2 size-4" />Archive</Button>}</div>
        </header>
        <Card><CardHeader><div><CardTitle>Coding problems</CardTitle><p className="mt-1 text-sm text-muted-foreground">{questionCountQuery.data ?? bank.questionCount ?? 0} active problems · Each problem includes its language configuration and test cases.</p></div></CardHeader><CardContent className="space-y-3">{questionsQuery.isError ? <p role="alert" className="text-sm text-destructive">Unable to load problems in this bank.</p> : questionsQuery.isLoading ? <p className="py-6 text-center text-sm text-muted-foreground">Loading problems...</p> : questionsQuery.data?.totalElements === 0 ? <div className="rounded-lg border border-dashed p-10 text-center"><Code2 className="mx-auto mb-3 size-8 text-muted-foreground" /><p className="font-medium">No coding problems yet</p><p className="mt-1 text-sm text-muted-foreground">Save the bank, then add coding problems with test cases.</p></div> : questions.map((question: QuestionDTO, index: number) => { const title = question.content?.split("\n").find((line) => line.trim())?.replace(/^#+\s*/, "") || "Untitled problem"; return <article key={String(question.id)} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">Problem {questionPage * 10 + index + 1}</Badge><Badge variant="secondary">{question.difficulty ?? "MEDIUM"}</Badge><span className="text-xs text-muted-foreground">{question.points} points · {question.status}</span></div><p className="mt-3 font-medium">{title}</p><p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{question.content}</p></div><div className="flex gap-2"><Button asChild variant="outline" size="sm"><Link to={`/coding-problems/${question.id}/review`} state={{ returnTo: location.pathname + location.search, returnState: location.state }}><Eye className="mr-2 size-4" />View</Link></Button>{canManage && bank.status === "DRAFT" && question.status !== "ARCHIVED" && hasPermission("QUESTION_UPDATE") && <Button variant="outline" size="sm" onClick={() => navigate(`/coding-problems/${question.id}/edit`, { state: { problem: question } })}><Pencil className="mr-2 size-4" />Edit</Button>}</div></article>; })}</CardContent>{(questionsQuery.data?.totalPages ?? 1) > 1 && <div className="px-6 pb-4"><PaginationFooter page={questionPage} totalPages={questionsQuery.data?.totalPages ?? 1} onPageChange={setQuestionPage} /></div>}</Card>
        {canManage && bank.status === "DRAFT" && hasPermission("QUESTION_CREATE") && <div className="sticky bottom-0 z-20 mx-auto flex w-fit flex-wrap justify-center gap-2 rounded-lg border bg-background/95 p-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur"><AiQuestionDialog bankType="CODING" bankId={bankId} bankName={bank.name ?? ""} tags={tags.filter(tag => (bank.tagIds ?? []).map(String).includes(String(tag.id))).map(tag => tag.name ?? "")} onGenerated={async (generated) => { await questionApi.createBatch(generated.map(question => ({ ...question, bankId }))); await Promise.all([queryClient.invalidateQueries({ queryKey: ["codingProblems", "bank", bankId] }), queryClient.invalidateQueries({ queryKey: ["questionCounts", bankId] })]); }} /><Button className="w-72" onClick={() => navigate(`/coding-problems/create?bankId=${bankId}`)}><Plus className="mr-2 size-4" />Add problem</Button></div>}
      </>}
    </div>
  </MainLayout>;
}
