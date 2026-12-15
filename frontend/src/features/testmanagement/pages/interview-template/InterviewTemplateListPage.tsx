import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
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
  const [archiveTarget, setArchiveTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const templates = useQuery({
    queryKey: ["interview-templates", page],
    queryFn: () => interviewTemplateApi.list(page),
  });
  const archive = useMutation({
    mutationFn: interviewTemplateApi.archive,
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["interview-templates"] });
      setArchiveTarget(null);
      toast.success("Đã lưu trữ mẫu phỏng vấn");
    },
    onError: () => toast.error("Không thể lưu trữ mẫu. Vui lòng thử lại."),
  });

  return (
    <MainLayout pathName={{ "interview-templates": "Mẫu phỏng vấn" }}>
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 p-4 md:p-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Mẫu phỏng vấn
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Quản lý cấu hình câu hỏi và thời lượng cho các cuộc phỏng vấn.
            </p>
          </div>
          {canEdit && (
            <Button onClick={() => navigate("/interview-templates/create")}>
              <Plus className="mr-2 size-4" />
              Tạo mẫu
            </Button>
          )}
        </header>
        <Card className="gap-0 overflow-hidden py-0">
          <div className="border-b p-5">
            <h2 className="font-semibold">Danh sách mẫu</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {templates.data
                ? `${templates.data.totalElements} mẫu`
                : "Các mẫu bạn có quyền xem"}
            </p>
          </div>
          {templates.isLoading ? (
            <p className="p-6 text-sm text-muted-foreground" role="status">
              Đang tải mẫu...
            </p>
          ) : templates.isError ? (
            <div className="space-y-3 p-6" role="alert">
              <p>Không thể tải mẫu phỏng vấn.</p>
              <Button
                variant="outline"
                onClick={() => void templates.refetch()}
              >
                Thử lại
              </Button>
            </div>
          ) : !templates.data?.content.length ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              Chưa có mẫu phỏng vấn.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="p-4 font-medium">Tên mẫu</th>
                    <th className="p-4 font-medium">Đơn vị</th>
                    <th className="p-4 font-medium">Bộ câu hỏi</th>
                    <th className="p-4 font-medium">Thời lượng</th>
                    <th className="p-4 font-medium">Số câu</th>
                    <th className="p-4">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {templates.data.content.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="p-4">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-muted-foreground">
                          {item.topic}
                        </div>
                      </td>
                      <td className="p-4">
                        {tenantOptions.find(
                          (tenant) => tenant.id === item.departmentId,
                        )?.name ?? "Không có thông tin đơn vị"}
                      </td>
                      <td className="p-4">{item.setTitle}</td>
                      <td className="p-4">{item.durationMinutes} phút</td>
                      <td className="p-4">{item.questionCount}</td>
                      <td className="p-4">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              navigate(`/interview-templates/${item.id}`)
                            }
                          >
                            Chi tiết
                          </Button>
                          {canEdit && !item.archived && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  navigate(
                                    `/interview-templates/${item.id}/edit`,
                                  )
                                }
                              >
                                Sửa
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setArchiveTarget(item)}
                              >
                                Lưu trữ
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
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm text-muted-foreground">
            <span>{templates.data?.totalElements ?? 0} mẫu</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((value) => value - 1)}
              >
                Trước
              </Button>
              <span>
                Trang {page + 1} /{" "}
                {Math.max(1, templates.data?.totalPages ?? 0)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= (templates.data?.totalPages ?? 0)}
                onClick={() => setPage((value) => value + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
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
            <DialogTitle>Lưu trữ mẫu phỏng vấn?</DialogTitle>
            <DialogDescription>
              Mẫu “{archiveTarget?.name}” sẽ được lưu trữ.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={archive.isPending}
              onClick={() => setArchiveTarget(null)}
            >
              Đóng
            </Button>
            <Button
              disabled={archive.isPending}
              onClick={() => {
                if (archiveTarget) archive.mutate(archiveTarget.id);
              }}
            >
              {archive.isPending ? "Đang lưu..." : "Lưu trữ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
