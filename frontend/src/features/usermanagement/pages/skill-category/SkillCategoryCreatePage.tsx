import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { skillCategoryRules } from "../../validation/skill.validation";
import { skillCategoryApi } from "@/features/usermanagement/api";
import type { SkillCategoryDTO } from "@/features/usermanagement/types/skill-category";
import { FormPageScaffold } from "@/shared/components/form/FormPageScaffold";
import { Button } from "@/shared/components/ui/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { toast } from "sonner";
import { useConsumeCopilotDraft } from "@/shared/components/copilot/CopilotContext";
import type { CopilotPendingDraft } from "@/shared/components/copilot/copilot.types";

type SkillCategoryPayload = Omit<SkillCategoryDTO, "id" | "createdAt" | "createdBy" | "updatedAt" | "updatedBy">;

interface ApiErrorResponse {
  message?: string;
  code?: string;
  status?: number;
}

export default function SkillCategoryCreatePage() {
  const validation = useFormValidation();
  const { hasPermission } = usePermissions();
  const hasCreatePermission = hasPermission("SKILL_CATEGORY_CREATE");
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo || "/skill-categories";

  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [copilotPrefillActive, setCopilotPrefillActive] = useState(false);

  const {
    data: existingCategory,
    isLoading: isLoadingDetail,
    isError: isLoadError,
    error: loadError,
  } = useQuery<SkillCategoryDTO, AxiosError<ApiErrorResponse>>({
    queryKey: ["skill-category", id],
    queryFn: () => skillCategoryApi.getById(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingCategory) {
      setName(existingCategory.name ?? "");
      setDescription(existingCategory.description ?? "");
    }
  }, [existingCategory]);

  const applyCopilotDraft = (draft: CopilotPendingDraft) => {
    if (isEdit || !hasCreatePermission) return;
    if (typeof draft.fields.name === "string") setName(draft.fields.name);
    if (typeof draft.fields.description === "string") setDescription(draft.fields.description);
    setCopilotPrefillActive(true);
  };
  useConsumeCopilotDraft("CREATE_SKILL_CATEGORY", applyCopilotDraft, !isEdit);

  const formId = isEdit ? "skill-category-edit-form" : "skill-category-create-form";

  const saveMutation = useMutation<SkillCategoryDTO, AxiosError<ApiErrorResponse>, SkillCategoryPayload>({
    mutationFn: (payload: SkillCategoryPayload) =>
      isEdit ? skillCategoryApi.update(id!, payload) : skillCategoryApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skill-categories"] });
      if (isEdit && id) {
        queryClient.invalidateQueries({ queryKey: ["skill-category", id] });
      }
      toast.success(isEdit ? "Skill category updated successfully!" : "Skill category created successfully!");
      navigate(returnTo);
    },
    onError: (error: AxiosError<ApiErrorResponse>) => {
      validation.capture(error, document.getElementById(formId));
      const errorMessage =
        error.response?.data?.message ||
        (isEdit ? "Unable to update the skill category." : "Unable to create the skill category.");
      toast.error(errorMessage);
    },
  });

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saveMutation.isPending || !validation.check({ name, description }, skillCategoryRules, e.currentTarget)) return;

    if (!name.trim()) {
      toast.error("Please enter a category name!");
      return;
    }

    const payload: SkillCategoryPayload = {
      name: name.trim(),
      description: description.trim(),
      isActive: isEdit ? (existingCategory?.isActive ?? true) : true,
    };

    saveMutation.mutate(payload);
  };

  const pathName: Record<string, string> = isEdit
    ? {
        "skill-categories": "Skill Categories",
        [id!]: existingCategory?.name || "Details",
        edit: "Edit",
      }
    : {
        "skill-categories": "Skill Categories",
        create: "Create",
      };

  return (
    <FormPageScaffold
      title={isEdit ? "Edit Skill Category" : "Add Skill Category"}
      description={isEdit ? "Update skill category details." : "Create a new skill category for the system."}
      leading={
        <Button
          aria-label="Back to skill categories"
          variant="outline"
          size="icon"
          onClick={() => navigate(returnTo)}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
      }
      width="form"
      pathName={pathName}
      formId={formId}
      onSubmit={handleSubmit}
      actions={
        <>
          <Button type="button" variant="outline" onClick={() => navigate(returnTo)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={saveMutation.isPending || (isEdit && (isLoadingDetail || isLoadError))}
          >
            {saveMutation.isPending ? "Saving..." : isEdit ? "Save Changes" : "Create Category"}
          </Button>
        </>
      }
    >
      {copilotPrefillActive && <div role="status" className="mb-4 flex items-center justify-between rounded-md border border-primary/30 bg-primary/5 p-3 text-sm"><span>Prefilled by AI Copilot — Review before creating</span><Button type="button" variant="ghost" size="sm" onClick={() => setCopilotPrefillActive(false)}>Dismiss</Button></div>}
      {isEdit && isLoadingDetail ? (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground animate-pulse">
          Loading category details...
        </div>
      ) : isEdit && isLoadError ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-sm text-destructive">
          {loadError?.response?.data?.message || "Failed to load skill category details."}
        </div>
      ) : (
        <div className="space-y-5 rounded-xl border bg-card p-6">
          <FormValidationSummary errors={validation.errors} />
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">
              Category Name <span className="text-destructive">*</span>
            </label>
            <input
              data-copilot-prefilled={copilotPrefillActive ? "true" : undefined}
              name="name"
              aria-invalid={!!validation.errors["name"]?.length}
              aria-describedby={validation.errors["name"]?.length ? "name-error" : undefined}
              maxLength={skillCategoryRules["name"]?.maxLength}
              type="text"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Enter category name (e.g., Backend Development)"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                validation.clear("name");
              }}
              required
            />
            <FieldError id="name-error" errors={validation.errors["name"]} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium leading-none">Description</label>
              {skillCategoryRules["description"]?.maxLength && (
                <span className="text-xs text-muted-foreground">
                  {description.length}/{skillCategoryRules["description"].maxLength} characters
                </span>
              )}
            </div>
            <textarea
              data-copilot-prefilled={copilotPrefillActive ? "true" : undefined}
              name="description"
              aria-invalid={!!validation.errors["description"]?.length}
              aria-describedby={validation.errors["description"]?.length ? "description-error" : undefined}
              maxLength={skillCategoryRules["description"]?.maxLength}
              className="flex min-h-25 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Enter a brief description (max 500 characters)..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                validation.clear("description");
              }}
            />
            <FieldError id="description-error" errors={validation.errors["description"]} />
          </div>
        </div>
      )}
    </FormPageScaffold>
  );
}
