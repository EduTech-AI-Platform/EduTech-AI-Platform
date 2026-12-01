import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { skillCategoryRules } from "../../validation/skill.validation";
import { skillCategoryApi } from "@/features/usermanagement/api";
import type { SkillCategoryDTO } from "@/features/usermanagement/types/skill-category";
import { FormPageScaffold } from "@/shared/components/form/FormPageScaffold";
import { Button } from "@/shared/components/ui/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

type CreateSkillCategoryPayload = Omit<SkillCategoryDTO, "id" | "createdAt" | "createdBy" | "updatedAt" | "updatedBy">;

interface ApiErrorResponse {
  message?: string;
  code?: string;
  status?: number;
}

export default function SkillCategoryCreatePage() {
  const validation = useFormValidation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");

  const createMutation = useMutation<SkillCategoryDTO, AxiosError<ApiErrorResponse>, CreateSkillCategoryPayload>({
    mutationFn: (payload: CreateSkillCategoryPayload) => skillCategoryApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skill-categories"] });
      toast.success("Tạo Skill Category thành công!");
      navigate("/skill-categories");
    },
    onError: (error: AxiosError<ApiErrorResponse>) => {
      validation.capture(error, document.getElementById("skill-category-create-form"));
      const errorMessage = error.response?.data?.message || "Không thể tạo Skill Category.";
      toast.error(errorMessage);
    },
  });

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (createMutation.isPending || !validation.check({ name, description }, skillCategoryRules, e.currentTarget)) return;

    if (!name.trim()) {
      toast.error("Vui lòng nhập tên danh mục!");
      return;
    }

    const payload: CreateSkillCategoryPayload = {
      name: name.trim(),
      description: description.trim(),
      isActive: true,
    };

    createMutation.mutate(payload);
  };

  return (
    <FormPageScaffold
      title="Add Skill Category"
      description="Create a new skill category for the system."
      leading={<Button aria-label="Back to skill categories" variant="outline" size="icon" onClick={() => navigate("/skill-categories")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>}
      width="form" pathName={{ "skill-categories": "Skill Categories", create: "Create" }} formId="skill-category-create-form" onSubmit={handleSubmit} actions={<>
            <Button type="button" variant="outline" onClick={() => navigate("/skill-categories")}>
              Cancel
            </Button>
            <Button type="submit" form="skill-category-create-form" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Create Category"}
            </Button>
          </>}><div className="space-y-5 rounded-xl border bg-card p-6"><FormValidationSummary errors={validation.errors} />
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">
              Category Name <span className="text-destructive">*</span>
            </label>
            <input name="name" aria-invalid={!!validation.errors["name"]?.length} aria-describedby={validation.errors["name"]?.length ? "name-error" : undefined} maxLength={skillCategoryRules["name"]?.maxLength}
              type="text"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Enter category name (e.g., Backend Development)"
              value={name}
              onChange={(e) => { setName(e.target.value); validation.clear("name"); }}
              required
            /><FieldError id="name-error" errors={validation.errors["name"]} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">Description</label>
            <textarea name="description" aria-invalid={!!validation.errors["description"]?.length} aria-describedby={validation.errors["description"]?.length ? "description-error" : undefined} maxLength={skillCategoryRules["description"]?.maxLength}
              className="flex min-h-25 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Enter a brief description..."
              value={description}
              onChange={(e) => { setDescription(e.target.value); validation.clear("description"); }}
            /><FieldError id="description-error" errors={validation.errors["description"]} />
          </div>

          {/* Form Actions */}
          </div></FormPageScaffold>
  );
}