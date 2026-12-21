import { purposeLabels, purposeOf } from "@/features/interviewmanagement/components/InterviewModeField";
import { InterviewSkeleton } from "@/features/interview/components/InterviewSkeleton";
import { PageHeader } from "@/shared/components/page/PageHeader";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eye, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Card } from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { usePermissions } from "@/shared/hooks/usePermissions";

export default function InterviewTemplateListPage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("INTERVIEW_CREATE");
  const { tenantOptions } = useAssessmentDepartments("INTERVIEW_READ", "tree");
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => { setPage(0); setDebouncedSearch(search.trim()); }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);
  const [archiveTarget, setArchiveTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const templates = useQuery({
    queryKey: ["interview-templates", page, debouncedSearch, departmentId],
    queryFn: () => interviewTemplateApi.list(page, { search: debouncedSearch, departmentId: departmentId ? Number(departmentId) : undefined }),
  });
  const archive = useMutation({
    mutationFn: interviewTemplateApi.archive,
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["interview-templates"] });
      setArchiveTarget(null);
      toast.success("Template archived");
    },
    onError: () => toast.error("Could not archive this template. Try again."),
  });

  return (
    <MainLayout pathName={{ "interview-templates": "Interview templates" }}>
      <div className="app-page">
        <PageHeader
          title="Interview templates"
          description="Reuse question sets, delivery settings and time limits across interviews."
          primaryAction={canEdit && (
            <Button onClick={() => navigate("/interview-templates/create")}>
              <Plus className="size-4" /> Create template
            </Button>
          )}
        />
        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <div className="flex flex-wrap items-end gap-3 border-b p-4">
            <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">Search
              <Input className="min-w-40" placeholder="Search by name or topic" maxLength={200} value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-medium">Department
              <select className="h-9 min-w-0 rounded-md border bg-background px-3" value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); setPage(0); }}>
                <option value="">All departments</option>
                {tenantOptions.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
              </select>
            </label>
          </div>
          {templates.isLoading ? (
            <InterviewSkeleton label="Loading template…" />
          ) : templates.isError ? (
            <div className="space-y-3 p-6" role="alert">
              <p>Could not load interview templates.</p>
              <Button
                variant="outline"
                onClick={() => void templates.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : !templates.data?.content.length ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              {debouncedSearch || departmentId ? "No templates match your filters." : "No interview templates yet."}
            </p>
          ) : (
            <div className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" tabIndex={0} role="region" aria-label="Interview templates">
              <table className="w-full min-w-[810px] text-left text-sm">
                <thead className="bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="p-4 font-medium">Template name</th>
                    <th className="p-4 font-medium">Department</th>
                    <th className="p-4 font-medium">Question set</th>
                    <th className="p-4 font-medium">Duration</th>
                    <th className="p-4 font-medium">Purpose and style</th>
                    <th className="p-4">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {templates.data.content.map((item) => (
                    <tr key={item.id} className="border-t hover:bg-muted/30">
                      <td className="max-w-64 break-words p-4">
                        <div className="font-medium">{item.name}{item.archived && <span className="ml-2 text-xs text-muted-foreground">Archived</span>}</div>
                        <div className="text-muted-foreground">
                          {item.topic}
                        </div>
                      </td>
                      <td className="p-4">
                        {tenantOptions.find(
                          (tenant) => tenant.id === item.departmentId,
                        )?.name ?? "Department unavailable"}
                      </td>
                      <td className="max-w-52 break-words p-4">{item.setTitle}
                        <div className="text-xs text-muted-foreground">{item.questionCount} guide {item.questionCount === 1 ? "question" : "questions"}</div>
                      </td>
                      <td className="p-4">{item.durationMinutes} min</td>
                      <td className="p-4">
                        {purposeLabels[purposeOf(item)]}
                        <div className="text-xs text-muted-foreground">{item.pressureProfileName || "Standard"}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="View template"
                            aria-label="View template"
                            onClick={() =>
                              navigate(`/interview-templates/${item.id}`)
                            }
                          >
                            <Eye className="size-4" />
                          </Button>
                          {canEdit && !item.archived && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Edit template"
                                aria-label="Edit template"
                                onClick={() =>
                                  navigate(
                                    `/interview-templates/${item.id}/edit`,
                                  )
                                }
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Archive template"
                                aria-label="Archive template"
                                onClick={() => setArchiveTarget(item)}
                              >
                                <Archive className="size-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {templates.isSuccess && <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm text-muted-foreground">
            <span>{templates.data.totalElements} {templates.data.totalElements === 1 ? "template" : "templates"}</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <span>
                Page {page + 1} /{" "}
                {Math.max(1, templates.data?.totalPages ?? 0)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= (templates.data?.totalPages ?? 0)}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>}
        </Card>
      </div>
      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open && !archive.isPending) setArchiveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive interview template?</DialogTitle>
            <DialogDescription>
              “{archiveTarget?.name}” will no longer be available for new interviews.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={archive.isPending}
              onClick={() => setArchiveTarget(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={archive.isPending}
              onClick={() => {
                if (archiveTarget) archive.mutate(archiveTarget.id);
              }}
            >
              {archive.isPending ? "Saving…" : "Archive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
