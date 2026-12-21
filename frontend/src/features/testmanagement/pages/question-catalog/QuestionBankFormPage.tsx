import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Import, Save } from "lucide-react";
import { toast } from "sonner";
import { questionBankApi, questionTagApi, questionTagGroupApi } from "@/features/testmanagement/api";
import type { QuestionBankDTO, QuestionTagDTO, QuestionTagGroupDTO } from "@/features/testmanagement/types";
import { GroupedTagPicker } from "@/features/testmanagement/pages/question-catalog/QuestionBanksPage";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";

type BankQuestionType = "ESSAY" | "CODING";

const bankRoutes = {
  ESSAY: { list: "/essay-question-banks", detail: "/essay-question-banks", label: "Essay Question Banks", itemLabel: "essay questions" },
  CODING: { list: "/coding-problems", detail: "/coding-problems/banks", label: "Coding Question Banks", itemLabel: "coding problems" },
} satisfies Record<BankQuestionType, { list: string; detail: string; label: string; itemLabel: string }>;

export default function QuestionBankFormPage({ questionType }: { questionType: BankQuestionType }) {
  const { bankId } = useParams();
  const location = useLocation();
  const { hasPermission } = usePermissions();
  const editing = Boolean(bankId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const routes = bankRoutes[questionType];
  const listState = location.state as { questionBankList?: { page?: number; search?: string; library?: "MY" | "FA" }; codingBankList?: { page?: number; search?: string; library?: "MY" | "FA" }; listPath?: string } | null;
  const returnState = { ...(listState?.questionBankList ? { questionBankList: listState.questionBankList } : {}), ...(listState?.codingBankList ? { codingBankList: listState.codingBankList } : {}), listPath: listState?.listPath };
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const bankQuery = useQuery({ queryKey: ["questionBank", bankId], queryFn: () => questionBankApi.getById(bankId!), enabled: editing });
  const tagsQuery = useQuery({ queryKey: ["questionTags", "active"], queryFn: () => questionTagApi.getPage({ page: 0, size: 100 }, "", { status: "ACTIVE" }) });
  const groupsQuery = useQuery({ queryKey: ["questionTagGroups", "active"], queryFn: () => questionTagGroupApi.getPage({ page: 0, size: 100 }, "", { status: "ACTIVE" }) });
  const tags = (tagsQuery.data?.content ?? tagsQuery.data?.items ?? []) as QuestionTagDTO[];
  const groups = (groupsQuery.data?.content ?? groupsQuery.data?.items ?? []) as QuestionTagGroupDTO[];
  const currentName = editing ? (name || bankQuery.data?.name || "").trim() : name.trim();
  const titleQuery = useQuery({
    queryKey: ["questionBankTitleAvailability", currentName, bankId],
    queryFn: () => questionBankApi.checkTitleAvailable(currentName, bankId),
    enabled: currentName.length > 0 && currentName.length <= 200 && (!editing || Boolean(bankQuery.data)),
    staleTime: 0,
  });

  useEffect(() => {
    if (!bankQuery.data) return;
    setName(bankQuery.data.name ?? "");
    setDescription(bankQuery.data.description ?? "");
    setTagIds((bankQuery.data.tagIds ?? []).map(String));
  }, [bankQuery.data]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (editing && (bankQuery.data?.questionType !== questionType || bankQuery.data.status !== "DRAFT")) {
        throw new Error(`Only Draft ${questionType === "ESSAY" ? "Essay" : "Coding"} Question Banks can be edited.`);
      }
      const normalizedName = name.trim();
      if (!normalizedName || normalizedName.length > 200) throw new Error("Enter a Question Bank name of at most 200 characters.");
      if (!titleQuery.data) throw new Error("This Question Bank name is already in use or could not be checked.");
      if (description.length > 2000) throw new Error("Description must be at most 2000 characters.");
      const payload: QuestionBankDTO = { name: normalizedName, description: description.trim(), questionType, tagIds, expectedUpdatedAt: bankQuery.data?.updatedAt };
      return editing ? questionBankApi.update(bankId!, payload) : questionBankApi.create(payload);
    },
    onSuccess: async (bank) => {
      await queryClient.invalidateQueries({ queryKey: ["questionBanks"] });
      await queryClient.invalidateQueries({ queryKey: ["questionBank", bankId] });
      const kindLabel = questionType === "ESSAY" ? "Essay" : "Coding";
      toast.success(editing ? `${kindLabel} Question Bank updated.` : `${kindLabel} Question Bank created as Draft.`);
      navigate(`${routes.detail}/${bank.id}`, { state: returnState });
    },
    onError: (error: unknown) => toast.error(error instanceof Error ? error.message : `Unable to save ${questionType === "ESSAY" ? "Essay" : "Coding"} Question Bank.`),
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); mutation.mutate(); };
  const loading = bankQuery.isLoading || tagsQuery.isLoading || groupsQuery.isLoading;
  const invalidBank = editing && (!bankQuery.data || bankQuery.data.questionType !== questionType || bankQuery.data.status !== "DRAFT");
  const bankKind = questionType === "ESSAY" ? "Essay" : "Coding";
  const back = () => navigate(editing ? `${routes.detail}/${bankId}` : routes.list, { state: returnState });
  const pathName: Record<string, string> = questionType === "ESSAY"
    ? { "question-banks": "Question Banks", "essay-question-banks": "Essay Question Banks", create: editing ? "Edit bank" : "Create bank" }
    : { "coding-problems": "Coding Problems", create: editing ? "Edit bank" : "Create bank" };

  return <MainLayout pathName={pathName}>
    <div className="mx-auto w-full max-w-3xl space-y-6 py-6">
      <Button type="button" variant="ghost" className="-ml-3" onClick={back}><ArrowLeft className="mr-2 size-4" />Back</Button>
      <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-800">{routes.label} / {editing ? "Edit" : "Create"}</p><h1 className="mt-2 text-3xl font-bold">{editing ? `Edit ${bankKind} Question Bank` : `Create ${bankKind} Question Bank`}</h1><p className="mt-2 text-sm text-muted-foreground">Set up the bank first, then add {routes.itemLabel}.</p></div>{editing && hasPermission("QUESTION_BANK_IMPORT") && <Button type="button" variant="outline" onClick={() => navigate(questionType === "ESSAY" ? `/essay-question-banks/import?bankId=${bankId}` : `/coding-problems?importBankId=${bankId}`, { state: returnState })}><Import className="mr-2 size-4" />Import {routes.itemLabel}</Button>}</header>
      {loading ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading bank and tags…</CardContent></Card> : invalidBank ? <Card><CardContent className="p-6"><p role="alert" className="text-sm text-destructive">This Draft {bankKind} Question Bank could not be found.</p></CardContent></Card> : <Card><CardHeader><CardTitle>Bank information</CardTitle></CardHeader><CardContent><form onSubmit={submit} className="space-y-5">
        <div className="grid gap-2"><div className="flex justify-between"><Label htmlFor="question-bank-name">Name *</Label><span className="text-xs text-muted-foreground">{name.length} / 200</span></div><Input id="question-bank-name" required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} placeholder={questionType === "ESSAY" ? "e.g. Japanese Essay Practice" : "e.g. Data Structures Coding Practice"} />{currentName && <p className={`text-xs ${titleQuery.isLoading ? "text-muted-foreground" : titleQuery.data ? "text-emerald-700" : "text-destructive"}`}>{titleQuery.isLoading ? "Checking name…" : titleQuery.data ? "Name is available." : "This name is already in use."}</p>}</div>
        <div className="grid gap-2"><Label htmlFor="question-bank-description">Description</Label><Textarea id="question-bank-description" maxLength={2000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the purpose or scope of this bank." /></div>
        <div className="grid gap-2"><Label>Add tags</Label><GroupedTagPicker groups={groups} tags={tags} selectedIds={tagIds} onChange={setTagIds} placeholder="Choose tags" multiple triggerClassName="w-full" />{tagIds.length > 0 && <p className="text-xs text-muted-foreground">{tagIds.map((id) => tags.find((tag) => String(tag.id) === id)?.name).filter(Boolean).join(", ")}</p>}</div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={back}>Cancel</Button><Button type="submit" disabled={mutation.isPending || titleQuery.isLoading || titleQuery.data !== true}><Save className="mr-2 size-4" />{mutation.isPending ? "Saving…" : "Save bank"}</Button></div>
      </form></CardContent></Card>}
    </div>
  </MainLayout>;
}
