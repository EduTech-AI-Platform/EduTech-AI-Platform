import { useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Import } from "lucide-react";
import { toast } from "sonner";
import { questionApi, questionBankApi } from "@/features/testmanagement/api";
import type { QuestionBankDTO } from "@/features/testmanagement/types";
import { SearchableQuestionBankSelect } from "@/features/testmanagement/components/SearchableQuestionBankSelect";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { usePermissions } from "@/shared/hooks/usePermissions";

function downloadFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function EssayQuestionImportPage() {
  const { hasPermission } = usePermissions();
  const canImportQuestions = hasPermission("QUESTION_BANK_IMPORT");
  const navigate = useNavigate();
  const location = useLocation();
  const questionBankList = (location.state as { questionBankList?: { page?: number; search?: string; library?: "MY" | "FA" } } | null)?.questionBankList;
  const [searchParams] = useSearchParams();
  const presetBankId = searchParams.get("bankId") ?? "";
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [bankId, setBankId] = useState(presetBankId);
  const [file, setFile] = useState<File | null>(null);
  const banksQuery = useQuery({
    queryKey: ["questionBanks", "essay-import"],
    queryFn: async () => {
      const page = await questionBankApi.getVisiblePage({ page: 0, size: 100 }, undefined, { ids: [], questionTypes: ["ESSAY"], status: "DRAFT" });
      return (page.content ?? page.items ?? []) as QuestionBankDTO[];
    },
  });
  const banks = banksQuery.data ?? [];
  const importMutation = useMutation({
    mutationFn: () => {
      if (!bankId || !file) throw new Error("Select a Draft Essay Question Bank and choose a file.");
      return questionApi.importQuestions(bankId, file);
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
        queryClient.invalidateQueries({ queryKey: ["questions"] }),
      ]);
      toast.success(`Imported ${result.importedCount} questions.`);
      navigate(presetBankId ? `/essay-question-banks/${presetBankId}` : "/essay-question-banks", { state: presetBankId ? { questionBankList } : { restoreQuestionBankList: questionBankList } });
    },
    onError: (error: unknown) => toast.error(error instanceof Error ? error.message : "Unable to import essay questions."),
  });
  const downloadTemplate = async () => {
    try {
      const blob = await questionApi.getImportTemplate("ESSAY");
      downloadFile(blob, "essay-question-template.xlsx");
    } catch {
      toast.error("Unable to download the essay question template.");
    }
  };

  return <MainLayout pathName={{ "essay-question-banks": "Essay Question Banks", import: "Import Questions" }}>
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <Button variant="ghost" className="-ml-3" onClick={() => navigate(presetBankId ? `/essay-question-banks/${presetBankId}` : "/essay-question-banks", { state: presetBankId ? { questionBankList } : { restoreQuestionBankList: questionBankList } })}><ArrowLeft className="mr-2 size-4" />Back</Button>
      <header><p className="text-xs font-semibold uppercase tracking-wider text-blue-800">Essay Question Banks / Import</p><h1 className="mt-2 text-3xl font-bold">Import essay questions</h1><p className="mt-2 text-sm text-muted-foreground">Upload the completed spreadsheet to a Draft Essay Question Bank.</p></header>
      <Card><CardHeader><div className="flex items-center justify-between gap-3"><div><CardTitle>Import file</CardTitle><p className="mt-1 text-sm text-muted-foreground">Use the essay template to match the required columns.</p></div>{canImportQuestions && <Button variant="link" className="shrink-0" onClick={() => void downloadTemplate()}><Download className="mr-2 size-4" />Template</Button>}</div></CardHeader><CardContent className="space-y-5">
        <div className="space-y-2"><Label htmlFor="essay-import-bank">Question Bank *</Label><SearchableQuestionBankSelect value={bankId} banks={banks} onChange={setBankId} placeholder={banksQuery.isLoading ? "Loading Draft banks..." : "Select an Essay Question Bank"} disabled={Boolean(presetBankId) || banksQuery.isLoading || banks.length === 0} />{!banksQuery.isLoading && banks.length === 0 && <p className="text-sm text-amber-700">Create or move an Essay Question Bank to Draft before importing.</p>}</div>
        <div className="space-y-2"><Label htmlFor="essay-import-file">Excel or CSV file *</Label><input ref={fileRef} id="essay-import-file" className="block w-full rounded-md border bg-background p-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1.5" type="file" accept=".xlsx,.csv" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />{file && <p className="text-xs text-muted-foreground">Selected: {file.name}</p>}</div>
        <div className="flex justify-end gap-3 border-t pt-4"><Button variant="outline" onClick={() => navigate(presetBankId ? `/essay-question-banks/${presetBankId}` : "/essay-question-banks", { state: presetBankId ? { questionBankList } : { restoreQuestionBankList: questionBankList } })}>Cancel</Button>{canImportQuestions && <Button disabled={!bankId || !file || importMutation.isPending} onClick={() => importMutation.mutate()}><Import className="mr-2 size-4" />{importMutation.isPending ? "Importing…" : "Import questions"}</Button>}</div>
      </CardContent></Card>
    </div>
  </MainLayout>;
}
