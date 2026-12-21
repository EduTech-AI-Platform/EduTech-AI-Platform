import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from "@/shared/components/ui/card";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import { toast } from "sonner";
import { traineeTypeApi } from "../../api/trainee-type.api";
import type { TraineeTypeDetailDTO, TraineeTypeRequestDTO } from "../../types/trainee-type.types";

function TraineeTypeEditForm({ item }: { item: TraineeTypeDetailDTO }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TraineeTypeRequestDTO>(() => ({
    code: item.code,
    name: item.name,
    isActive: item.isActive,
  }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const mutation = useMutation({
    mutationFn: (payload: TraineeTypeRequestDTO) =>
      traineeTypeApi.updateTraineeType(item.id, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["trainee_type"] }),
        queryClient.invalidateQueries({ queryKey: ["trainee-type-edit", String(item.id)] }),
        queryClient.invalidateQueries({ queryKey: ["trainee-type-detail", String(item.id)] }),
      ]);
      toast.success("Trainee Type updated successfully.");
      navigate("/trainee-types");
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error)
        ? error.response?.data
        : undefined;
      setFieldErrors(body?.errors ?? {});
      toast.error(body?.message || "Failed to update trainee type.");
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;

    const errors: Record<string, string[]> = {};
    for (const field of ["code", "name"] as const) {
      const value = form[field].trim();
      const limit = field === "code" ? 50 : 255;
      const label = field === "code" ? "Code" : "Name";
      if (!value) errors[field] = [`${label} is required.`];
      else if (value.length > limit) errors[field] = [`${label} must not exceed ${limit} characters.`];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    mutation.mutate({
      code: form.code.trim(),
      name: form.name.trim(),
      isActive: form.isActive,
    });
  };

  return (
      <form onSubmit={handleSubmit} noValidate>
        <Card className="border shadow-xs">
          <CardHeader className="border-b bg-muted/10 pb-4">
            <CardTitle className="text-xl font-bold"><h1>Edit Trainee Type</h1></CardTitle>
            <CardDescription>Update the trainee code, name and status.</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <fieldset disabled={mutation.isPending} className="space-y-4">
              {(["code", "name"] as const).map((field) => (
                <div key={field} className="space-y-1.5">
                  <Label htmlFor={field}>
                    {field === "code" ? "Code" : "Name"} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id={field}
                    value={form[field]}
                    maxLength={field === "code" ? 50 : 255}
                    placeholder={field === "code" ? "e.g. FRESHER" : "e.g. Fresher"}
                    required
                    aria-invalid={!!fieldErrors[field]?.length}
                    aria-describedby={fieldErrors[field]?.length ? `${field}-error` : undefined}
                    onChange={(event) => {
                      setForm((previous) => ({ ...previous, [field]: event.target.value }));
                      setFieldErrors((previous) => ({ ...previous, [field]: [] }));
                    }}
                  />
                  {!!fieldErrors[field]?.length && (
                    <p id={`${field}-error`} role="alert" className="text-sm text-destructive">
                      {fieldErrors[field].join(" ")}
                    </p>
                  )}
                </div>
              ))}
              <div className="flex items-center gap-3 pt-2">
                <Switch
                  id="isActive"
                  checked={form.isActive}
                  disabled={mutation.isPending}
                  onCheckedChange={(checked) =>
                    setForm((previous) => ({ ...previous, isActive: checked }))
                  }
                />
                <Label htmlFor="isActive">Active</Label>
              </div>
              {!!fieldErrors.isActive?.length && (
                <p role="alert" className="text-sm text-destructive">{fieldErrors.isActive.join(" ")}</p>
              )}
            </fieldset>
          </CardContent>
          <CardFooter className="flex justify-end gap-3 border-t bg-muted/5 py-4">
            <Button type="button" variant="outline" disabled={mutation.isPending}
              onClick={() => navigate("/trainee-types")}>
              <ArrowLeft className="h-4 w-4" /> Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {mutation.isPending ? "Saving..." : "Save Trainee Type"}
            </Button>
          </CardFooter>
        </Card>
      </form>
  );
}

export function TraineeTypeEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const query = useQuery({
    queryKey: ["trainee-type-edit", id],
    queryFn: () => traineeTypeApi.getById(id ?? ""),
    enabled: validId,
  });

  return (
    <MainLayout pathName={{ "trainee-types": "Trainee Types", edit: "Edit" }}>
      <div className="mx-auto w-full max-w-2xl space-y-4 pb-8">
        <Button type="button" variant="ghost" onClick={() => navigate("/trainee-types")}>
          <ArrowLeft className="h-4 w-4" /> Back to Trainee Types
        </Button>
        {!validId ? (
          <Card className="p-6 text-center"><p role="alert">Invalid Trainee Type ID.</p></Card>
        ) : query.isLoading ? (
          <p role="status" className="flex items-center justify-center gap-2 p-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading trainee type...
          </p>
        ) : query.isError || !query.data ? (
          <Card className="space-y-3 p-6 text-center">
            <p role="alert" className="text-destructive">Failed to load trainee type.</p>
            <Button type="button" variant="outline" onClick={() => void query.refetch()}>Retry</Button>
          </Card>
        ) : (
          <TraineeTypeEditForm key={query.data.id} item={query.data} />
        )}
      </div>
    </MainLayout>
  );
}
