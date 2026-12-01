import { Badge } from "@/shared/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { skillCategoryApi } from "@/features/usermanagement/api";
import type { SkillCategoryDTO } from "@/features/usermanagement/types/skill-category";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { ArrowLeft, Calendar, User, Tag, FileText, ShieldCheck, Clock } from "lucide-react";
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

  return (
    <PageScaffold
      title={category?.name || "Skill Category Details"}
      description="Detailed specifications and managed skill items."
      leading={<Button aria-label="Back to skill categories"
              variant="outline"
              size="icon"
              className="h-10 w-10 rounded-xl border-border/80 hover:bg-muted/60 transition-all shadow-sm"
              onClick={() => navigate("/skill-categories")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>}
      badge={category ? <Badge variant={category.isActive !== false ? "default" : "secondary"}>{category.isActive !== false ? "Active Status" : "Inactive"}</Badge> : undefined}
      width="reading" pathName={{ "skill-categories": "Skill Categories", detail: category?.name || "Details" }}>

        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-sm text-muted-foreground animate-pulse">
            Loading details...
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive shadow-sm">
            {error?.response?.data?.message || "Failed to load category details."}
          </div>
        ) : category ? (
          <div className="space-y-8">
            {/* Khối Thông tin tổng quan xịn xò */}
            <div className="grid gap-6 md:grid-cols-3">
              {/* Cột 1 & 2: Basic Information */}
              <div className="md:col-span-2 rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow space-y-5">
                <div className="flex items-center gap-2 border-b pb-3">
                  <Tag className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-foreground/80">
                    Basic Information
                  </h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1 bg-muted/20 p-3 rounded-xl border border-border/40">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      System ID
                    </span>
                    <p className="text-base font-mono font-bold text-primary">#{category.id ?? "N/A"}</p>
                  </div>

                  <div className="space-y-1 bg-muted/20 p-3 rounded-xl border border-border/40">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Category Name
                    </span>
                    <p className="text-base font-semibold text-foreground">{category.name || "N/A"}</p>
                  </div>
                </div>

                {category.description && (
                  <div className="space-y-1.5 pt-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <FileText className="h-3.5 w-3.5" /> Description
                    </span>
                    <div className="text-sm text-foreground/90 leading-relaxed bg-primary/5 border border-primary/10 p-4 rounded-xl font-normal">
                      {category.description}
                    </div>
                  </div>
                )}
              </div>

              {/* Cột 3: Audit Trail dạng Timeline dọc */}
              <div className="rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow space-y-5">
                <div className="flex items-center gap-2 border-b pb-3">
                  <Clock className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-foreground/80">
                    Audit Trail
                  </h2>
                </div>

                <div className="space-y-4">
                  {category.createdAt && (
                    <div className="flex items-start gap-3 bg-emerald-500/10">
                      <div className="p-2 rounded-lg  text-emerald-600">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Created At</p>
                        <p className="text-xs font-mono font-semibold text-foreground">
                          {new Date(category.createdAt).toLocaleString("en-US")}
                        </p>
                      </div>
                    </div>
                  )}

                  {category.updatedAt && (
                    <div className="flex items-start bg-blue-500/10 gap-3">
                      <div className="p-2 rounded-lg  text-blue-600">
                        <Clock className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Last Updated</p>
                        <p className="text-xs font-mono font-semibold text-foreground">
                          {new Date(category.updatedAt).toLocaleString("en-US")}
                        </p>
                      </div>
                    </div>
                  )}

                  {category.createdBy && (
                    <div className="flex items-start bg-purple-500/10 gap-3">
                      <div className="p-2 rounded-lg  text-purple-600">
                        <User className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Created By</p>
                        <p className="text-xs font-medium text-foreground">{category.createdBy}</p>
                      </div>
                    </div>
                  )}

                  {category.updatedBy && (
                    <div className="flex items-start bg-amber-500/10 gap-3">
                      <div className="p-2 rounded-lg  text-amber-600">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Updated By</p>
                        <p className="text-xs font-medium text-foreground">{category.updatedBy}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {categoryIdString && (
              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-3 border-b pb-3">
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      Associated Skills
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Manage and view all technical skills assigned to <span className="font-semibold text-foreground">{category.name}</span>
                    </p>
                  </div>
                </div>

                <CategorySkillList categoryIdString={categoryIdString} />
              </div>
            )}
          </div>
        ) : null}

    </PageScaffold>
  );
}