import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Archive, Check, FileQuestion, Import, Pencil, Plus, RotateCcw } from "lucide-react";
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

function EssayQuestionBankSkeleton() {
  return <div className="space-y-6" role="status" aria-label="Loading essay question bank">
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
          <Skeleton className="h-9 w-28" />
        </div>)}
      </CardContent>
    </Card>
  </div>;
}

export default function EssayQuestionBankDetailPage() {
  const { bankId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission, activeRole } = usePermissions();
  const [questionPage, setQuestionPage] = useState(0);
  const bankQuery = useQuery({ queryKey: ["questionBank", bankId], queryFn: () => questionBankApi.getById(bankId), enabled: Boolean(bankId) });
  const questionsQuery = useQuery({ queryKey: ["questions", "bank", bankId, questionPage], queryFn: () => questionApi.getPage({ page: questionPage, size: 10, sort: ["createdAt,asc", "id,asc"] }, undefined, { bankId, type: "ESSAY" }), enabled: Boolean(bankId) });
  const questionCountQuery = useQuery({ queryKey: ["questionCounts", bankId], queryFn: async () => (await questionApi.countByBankIds([bankId]))[bankId] ?? 0, enabled: Boolean(bankId) });
  const tagsQuery = useQuery({ queryKey: ["questionTags", "bank-detail"], queryFn: () => questionTagApi.getPage({ page: 0, size: 100 }, "", { status: "ACTIVE" }) });
  const questions = (questionsQuery.data?.content ?? questionsQuery.data?.items ?? []) as QuestionDTO[];
  const tags = (tagsQuery.data?.content ?? tagsQuery.data?.items ?? []) as QuestionTagDTO[];
  const bank = bankQuery.data;
  const activeQuestionCount = questionCountQuery.data ?? bank?.questionCount ?? 0;
  const isAdmin = activeRole?.toUpperCase() === "ADMIN";
  const manage = Boolean(hasPermission("QUESTION_BANK_UPDATE") && bank && (isAdmin ? bank.shared === true || bank.createdBy == null : bank.shared !== true));

  const statusMutation = useMutation({
    mutationFn: (action: "publish" | "draft" | "archive" | "restore") => action === "draft"
      ? questionBankApi.moveToDraft(bankId, { expectedUpdatedAt: bank?.updatedAt })
      : questionBankApi[action](bankId, { expectedUpdatedAt: bank?.updatedAt }),
    onSuccess: async (_, action) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBank", bankId] }),
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
      ]);
      if (action === "draft") navigate(`/essay-question-banks/${bankId}`);
      toast.success(action === "draft" ? "Essay Question Bank moved to Draft." : action === "publish" || action === "restore" ? "Essay Question Bank published." : "Essay Question Bank archived.");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || error?.message || "Could not update Essay Question Bank."),
  });

  const loading = bankQuery.isLoading || questionsQuery.isLoading;
  const invalid = !bank || bank.questionType !== "ESSAY";
  const questionBankList = (location.state as { questionBankList?: { page?: number; search?: string; library?: "MY" | "FA" } } | null)?.questionBankList;
  const back = () => navigate("/essay-question-banks", { state: { restoreQuestionBankList: questionBankList } });

  return <MainLayout pathName={{ "question-banks": "Question Banks", "essay-question-banks": "Essay Question Banks", questions: bank?.name ?? "Question Bank" }}>
    <div className="mx-auto w-full max-w-6xl space-y-6 py-6"><Button type="button" variant="ghost" className="-ml-3" onClick={back}><ArrowLeft className="mr-2 size-4" />Back</Button>
      {loading ? <EssayQuestionBankSkeleton /> : invalid ? <Card><CardContent className="space-y-4 p-6"><p role="alert" className="text-sm text-destructive">Essay Question Bank could not be found.</p><Button variant="outline" onClick={back}>Return to question banks</Button></CardContent></Card> : <>
        <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-800">Essay Question Banks</p><h1 className="mt-2 text-3xl font-bold">{bank.name}</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground">{bank.description || "No description provided."}</p><div className="mt-3 flex flex-wrap items-center gap-2"><Badge variant={bank.status === "PUBLISHED" ? "default" : "secondary"}>{bank.status}</Badge>{(bank.tagIds ?? []).map((id) => tags.find((tag) => String(tag.id) === String(id))).filter((tag): tag is QuestionTagDTO => Boolean(tag)).map((tag) => <Badge key={String(tag.id)} variant="outline">{tag.name}</Badge>)}</div></div>
          <div className="flex flex-wrap gap-2">{hasPermission("QUESTION_BANK_IMPORT") && bank.status === "DRAFT" && <Button variant="outline" onClick={() => navigate(`/essay-question-banks/import?bankId=${bankId}`, { state: { questionBankList } })}><Import className="mr-2 size-4" />Import questions</Button>}{manage && bank.status === "PUBLISHED" && <Button variant="outline" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("draft")}><Pencil className="mr-2 size-4" />{statusMutation.isPending ? "Moving to Draft…" : "Move to Draft"}</Button>}{manage && bank.status === "DRAFT" && <Button variant="outline" onClick={() => navigate(`/essay-question-banks/${bankId}/edit`, { state: { questionBankList } })}><Pencil className="mr-2 size-4" />Edit bank</Button>}{manage && bank.status === "DRAFT" && activeQuestionCount > 0 && <Button disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("publish")}><Check className="mr-2 size-4" />Publish</Button>}{manage && bank.status === "ARCHIVED" && <Button disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("restore")}><RotateCcw className="mr-2 size-4" />Restore and publish</Button>}{manage && bank.status !== "ARCHIVED" && bank.status !== "DELETED" && <Button variant="outline" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate("archive")}><Archive className="mr-2 size-4" />Archive</Button>}</div>
        </header>
        <Card><CardHeader><div><CardTitle>Essay questions</CardTitle><p className="mt-1 text-sm text-muted-foreground">{activeQuestionCount} active questions · Rubrics are saved with each question.</p></div></CardHeader><CardContent className="space-y-3">{questionsQuery.isError ? <p role="alert" className="text-sm text-destructive">Unable to load questions in this bank.</p> : questionsQuery.isLoading ? <p className="py-6 text-center text-sm text-muted-foreground">Loading questions...</p> : questionsQuery.data?.totalElements === 0 ? <div className="rounded-lg border border-dashed p-10 text-center"><FileQuestion className="mx-auto mb-3 size-8 text-muted-foreground" /><p className="font-medium">No essay questions yet</p><p className="mt-1 text-sm text-muted-foreground">Save the bank, then add a question and its grading rubric.</p></div> : questions.map((question, index) => <article key={String(question.id)} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">Question {questionPage * 10 + index + 1}</Badge><Badge variant="secondary">{question.difficulty ?? "MEDIUM"}</Badge><span className="text-xs text-muted-foreground">{question.rubricCriteria?.length ?? 0} rubric criteria</span></div><p className="mt-3 whitespace-pre-wrap text-sm">{question.content}</p><p className="mt-2 text-xs text-muted-foreground">{question.rubricTitle || "No rubric name"} · {question.rubricCriteria?.reduce((sum, item) => sum + item.maxScore, 0).toFixed(2) ?? "0.00"} points</p></div>{manage && bank.status === "DRAFT" && hasPermission("QUESTION_UPDATE") && question.status !== "ARCHIVED" && <Button type="button" variant="outline" size="sm" onClick={() => navigate(`/question-banks/${bankId}/questions/${question.id}/edit`)}><Pencil className="mr-2 size-4" />Edit question</Button>}</article>)}</CardContent>{(questionsQuery.data?.totalPages ?? 1) > 1 && <div className="px-6 pb-4"><PaginationFooter page={questionPage} totalPages={questionsQuery.data?.totalPages ?? 1} onPageChange={setQuestionPage} /></div>}</Card>
        {manage && bank.status === "DRAFT" && hasPermission("QUESTION_CREATE") && <div className="sticky bottom-0 z-20 mx-auto flex w-fit flex-wrap justify-center gap-2 rounded-lg border bg-background/95 p-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur"><AiQuestionDialog bankType="ESSAY" bankId={bankId} bankName={bank.name ?? ""} tags={tags.filter(tag => (bank.tagIds ?? []).map(String).includes(String(tag.id))).map(tag => tag.name ?? "")} onGenerated={async (generated) => { await questionApi.createBatch(generated.map(question => ({ ...question, bankId }))); await Promise.all([queryClient.invalidateQueries({ queryKey: ["questions", "bank", bankId] }), queryClient.invalidateQueries({ queryKey: ["questionCounts", bankId] })]); }} /><Button className="w-72" onClick={() => navigate(`/question-banks/${bankId}/questions/create`)}><Plus className="mr-2 size-4" />Add question</Button></div>}
      </>}
    </div>
  </MainLayout>;
}
