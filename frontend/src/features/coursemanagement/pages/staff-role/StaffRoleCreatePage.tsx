import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import { toast } from "sonner";
import { staffRoleApi } from "../../api/staff-role.api";
import type { StaffRoleRequestDTO } from "../../types/staff-role.types";

export function StaffRoleCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<StaffRoleRequestDTO>({
    code: "",
    name: "",
    description: "",
    isActive: true,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const mutation = useMutation({
    mutationFn: (payload: StaffRoleRequestDTO) =>
      staffRoleApi.createStaffRole(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["staff_role"] }),
        queryClient.invalidateQueries({ queryKey: ["staff-roles-select"] }),
      ]);
      toast.success("Staff role created successfully.");
      navigate("/staff-roles");
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error)
        ? error.response?.data
        : undefined;
      setFieldErrors(body?.errors ?? {});
      toast.error(body?.message || "Failed to create staff role.");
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
      else if (value.length > limit)
        errors[field] = [`${label} must not exceed ${limit} characters.`];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    mutation.mutate({
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description?.trim() || "",
      isActive: form.isActive,
    });
  };

  return (
    <MainLayout pathName={{ "staff-roles": "Staff Roles", create: "Create" }}>
      <div className="mx-auto w-full max-w-2xl pb-8">
        <form onSubmit={handleSubmit} noValidate>
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <CardTitle className="text-xl font-bold">
                <h1>Create Staff Role</h1>
              </CardTitle>
              <CardDescription>
                Define a new staff assignment role (e.g., Class Admin, Trainer, Master Trainer, PIC).
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <fieldset disabled={mutation.isPending} className="space-y-4">
                {(["code", "name"] as const).map((field) => (
                  <div key={field} className="space-y-1.5">
                    <Label htmlFor={field}>
                      {field === "code" ? "Code" : "Name"}{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id={field}
                      value={form[field]}
                      maxLength={field === "code" ? 50 : 255}
                      placeholder={
                        field === "code" ? "e.g. CLASS_ADMIN" : "e.g. Class Admin"
                      }
                      required
                      aria-invalid={!!fieldErrors[field]?.length}
                      aria-describedby={
                        fieldErrors[field]?.length ? `${field}-error` : undefined
                      }
                      onChange={(event) => {
                        setForm((previous) => ({
                          ...previous,
                          [field]: event.target.value,
                        }));
                        setFieldErrors((previous) => ({
                          ...previous,
                          [field]: [],
                        }));
                      }}
                    />
                    {!!fieldErrors[field]?.length && (
                      <p
                        id={`${field}-error`}
                        role="alert"
                        className="text-sm text-destructive"
                      >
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
                    placeholder="Describe responsibilities and scope of this role"
                    aria-invalid={!!fieldErrors.description?.length}
                    aria-describedby={
                      fieldErrors.description?.length
                        ? "description-error"
                        : undefined
                    }
                    onChange={(event) => {
                      setForm((previous) => ({
                        ...previous,
                        description: event.target.value,
                      }));
                      setFieldErrors((previous) => ({
                        ...previous,
                        description: [],
                      }));
                    }}
                  />
                  {!!fieldErrors.description?.length && (
                    <p
                      id="description-error"
                      role="alert"
                      className="text-sm text-destructive"
                    >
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
                  <p role="alert" className="text-sm text-destructive">
                    {fieldErrors.isActive.join(" ")}
                  </p>
                )}
              </fieldset>
            </CardContent>
            <CardFooter className="flex justify-end gap-3 border-t bg-muted/5 py-4">
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => navigate("/staff-roles")}
              >
                <ArrowLeft className="h-4 w-4" /> Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {mutation.isPending ? "Saving..." : "Save Staff Role"}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </MainLayout>
  );
}
