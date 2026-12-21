import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from "@/shared/components/ui/card";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import { toast } from "sonner";
import { deliveryTypeApi } from "../../api/delivery-type.api";
import type { DeliveryTypeDetailDTO, DeliveryTypeRequestDTO } from "../../types/delivery-type.types";

function DeliveryTypeEditForm({ item }: { item: DeliveryTypeDetailDTO }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<DeliveryTypeRequestDTO>(() => ({
    code: item.code,
    name: item.name,
    description: item.description ?? "",
    isActive: item.isActive,
  }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const mutation = useMutation({
    mutationFn: (payload: DeliveryTypeRequestDTO) =>
      deliveryTypeApi.updateDeliveryType(item.id, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["delivery_type"] }),
        queryClient.invalidateQueries({ queryKey: ["delivery-types-select"] }),
        queryClient.invalidateQueries({ queryKey: ["relation", "topic_activity", "deliveryTypeId"] }),
        queryClient.invalidateQueries({ queryKey: ["delivery-type-edit", String(item.id)] }),
        queryClient.invalidateQueries({ queryKey: ["delivery-type-detail", String(item.id)] }),
      ]);
      toast.success("Delivery Type updated successfully.");
      navigate("/delivery-types");
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error)
        ? error.response?.data
        : undefined;
      setFieldErrors(body?.errors ?? {});
      toast.error(body?.message || "Failed to update delivery type.");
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
      description: form.description ?? "",
      isActive: form.isActive,
    });
  };

  return (
      <form onSubmit={handleSubmit} noValidate>
        <Card className="border shadow-xs">
          <CardHeader className="border-b bg-muted/10 pb-4">
            <CardTitle className="text-xl font-bold"><h1>Edit Delivery Type</h1></CardTitle>
            <CardDescription>Update the delivery code, name, description and status.</CardDescription>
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
                    placeholder={field === "code" ? "e.g. CONCEPT_LECTURE" : "e.g. Concept/Lecture"}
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
              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  rows={4}
                  value={form.description ?? ""}
                  placeholder="Describe this teaching activity type"
                  aria-invalid={!!fieldErrors.description?.length}
                  aria-describedby={fieldErrors.description?.length ? "description-error" : undefined}
                  onChange={(event) => {
                    setForm((previous) => ({ ...previous, description: event.target.value }));
                    setFieldErrors((previous) => ({ ...previous, description: [] }));
                  }}
                />
                {!!fieldErrors.description?.length && (
                  <p id="description-error" role="alert" className="text-sm text-destructive">
                    {fieldErrors.description.join(" ")}
                  </p>
                )}
              </div>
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
              onClick={() => navigate("/delivery-types")}>
              <ArrowLeft className="h-4 w-4" /> Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {mutation.isPending ? "Saving..." : "Save Delivery Type"}
            </Button>
          </CardFooter>
        </Card>
      </form>
  );
}

export function DeliveryTypeEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const query = useQuery({
    queryKey: ["delivery-type-edit", id],
    queryFn: () => deliveryTypeApi.getById(id ?? ""),
    enabled: validId,
  });

  return (
    <MainLayout pathName={{ "delivery-types": "Delivery Types", edit: "Edit" }}>
      <div className="mx-auto w-full max-w-2xl space-y-4 pb-8">
        <Button type="button" variant="ghost" onClick={() => navigate("/delivery-types")}>
          <ArrowLeft className="h-4 w-4" /> Back to Delivery Types
        </Button>
        {!validId ? (
          <Card className="p-6 text-center"><p role="alert">Invalid Delivery Type ID.</p></Card>
        ) : query.isLoading ? (
          <p role="status" className="flex items-center justify-center gap-2 p-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading delivery type...
          </p>
        ) : query.isError || !query.data ? (
          <Card className="space-y-3 p-6 text-center">
            <p role="alert" className="text-destructive">Failed to load delivery type.</p>
            <Button type="button" variant="outline" onClick={() => void query.refetch()}>Retry</Button>
          </Card>
        ) : (
          <DeliveryTypeEditForm key={query.data.id} item={query.data} />
        )}
      </div>
    </MainLayout>
  );
}
