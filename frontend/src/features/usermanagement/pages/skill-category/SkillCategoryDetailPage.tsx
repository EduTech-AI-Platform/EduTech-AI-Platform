import { Badge } from "@/shared/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { skillCategoryApi } from "@/features/usermanagement/api";
import type { SkillCategoryDTO } from "@/features/usermanagement/types/skill-category";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { ArrowLeft, Calendar, Clock, Pencil } from "lucide-react";
import { AxiosError } from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { CategorySkillList } from "@/features/usermanagement/pages/skill-category/components/CategorySkillList";

interface ApiErrorResponse {
  message?: string;
  code?: string;
  status?: number;
}

export default function SkillCategoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const categoryIdString = id ?? "";

  const { data: category, isLoading, isError, error } = useQuery<SkillCategoryDTO, AxiosError<ApiErrorResponse>>({
    queryKey: ["skill-category", categoryIdString],
    queryFn: () => skillCategoryApi.getById(categoryIdString),
    enabled: !!categoryIdString,
  });

  const isActive = category?.isActive !== false;

  return (
    <PageScaffold
      title={category?.name || "Skill Category Details"}
      description={category?.description || "Detailed specifications and managed skill items."}
      leading={
        <Button
          aria-label="Back to skill categories"
          variant="outline"
          size="icon"
          className="h-10 w-10 rounded-xl border-border/80 hover:bg-muted/60 transition-all shadow-sm"
          onClick={() => navigate("/skill-categories")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
      }
      badge={
        category ? (
          <Badge
            variant="secondary"
            className={
              isActive
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
                : "bg-muted text-muted-foreground"
            }
          >
            {isActive ? "Active Status" : "Inactive"}
          </Badge>
        ) : undefined
      }
      actions={
        category ? (
          <Button
            variant="outline"
            onClick={() =>
              navigate(`/skill-categories/${category.id}/edit`, {
                state: { returnTo: `/skill-categories/${category.id}` },
              })
            }
          >
            <Pencil className="mr-2 h-4 w-4" />
            Edit Category
          </Button>
        ) : undefined
      }
      width="reading"
      pathName={{ "skill-categories": "Skill Categories", detail: category?.name || "Details" }}
    >
      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground animate-pulse">
          Loading details...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive shadow-sm">
          {error?.response?.data?.message || "Failed to load category details."}
        </div>
      ) : category ? (
        <div className="space-y-6">
          {(category.createdAt || category.updatedAt) && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
              {category.createdAt && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Created:</span>
                  <span className="font-mono font-semibold text-foreground">
                    {new Date(category.createdAt).toLocaleString("en-US")}
                  </span>
                </div>
              )}
              {category.updatedAt && (
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Updated:</span>
                  <span className="font-mono font-semibold text-foreground">
                    {new Date(category.updatedAt).toLocaleString("en-US")}
                  </span>
                </div>
              )}
            </div>
          )}

          {categoryIdString && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Associated Skills
                </h2>
                <p className="text-xs text-muted-foreground">
                  Manage and view all technical skills assigned to{" "}
                  <span className="font-semibold text-foreground">{category.name}</span>
                </p>
              </div>

              <CategorySkillList categoryIdString={categoryIdString} />
            </div>
          )}
        </div>
      ) : null}
    </PageScaffold>
  );
}
