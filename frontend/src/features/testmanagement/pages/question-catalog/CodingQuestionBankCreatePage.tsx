import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { questionBankApi } from "@/features/testmanagement/api";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

export default function CodingQuestionBankCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const createMutation = useMutation({
    mutationFn: () => questionBankApi.create({ name: name.trim(), description, questionType: "CODING", tagIds: [] }),
    onSuccess: async (bank) => {
      await queryClient.invalidateQueries({ queryKey: ["questionBanks"] });
      toast.success("Coding Question Bank created.");
      navigate(`/coding-problems/create?bankId=${bank.id}`);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || error?.message || "Could not create Question Bank."),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return toast.error("Enter a Question Bank name.");
    createMutation.mutate();
  };

  return <MainLayout pathName={{ "coding-problems": "Coding Problems", "create-bank": "Create Question Bank" }}>
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex items-center justify-between gap-3"><div><p className="mb-2 text-sm text-muted-foreground">Coding Problems</p><h1 className="text-3xl font-semibold tracking-tight">Create coding Question Bank</h1><p className="mt-1 text-muted-foreground">Create a bank to organize coding problems.</p></div><Button asChild variant="outline"><Link to="/coding-problems"><ArrowLeft className="mr-2 h-4 w-4" />Back</Link></Button></div>
      <Card><CardHeader><CardTitle>Question Bank details</CardTitle><CardDescription>This bank is created with the Coding question type.</CardDescription></CardHeader><CardContent><form onSubmit={submit} className="space-y-5">
        <div className="grid gap-2"><Label htmlFor="coding-bank-name">Name</Label><Input id="coding-bank-name" autoFocus maxLength={200} required value={name} onChange={(event) => setName(event.target.value)} placeholder="Array problem" /></div>
        <div className="grid gap-2"><Label htmlFor="coding-bank-description">Description</Label><Textarea id="coding-bank-description" rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the topics in this Question Bank." /></div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => navigate("/coding-problems")}>Cancel</Button><Button type="submit" disabled={createMutation.isPending || !name.trim()}><Save className="mr-2 h-4 w-4" />{createMutation.isPending ? "Creating..." : "Create bank"}</Button></div>
      </form></CardContent></Card>
    </div>
  </MainLayout>;
}
