import { profileCvApi, type ProfileCvStatus } from "@/features/usermanagement/api/profile-cv.api";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Upload } from "lucide-react";
import { useRef, useState } from "react";

const maxBytes = 10 * 1024 * 1024;
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const statusLabel: Record<ProfileCvStatus, string> = {
  QUEUED: "Đang chờ",
  SCANNING: "Đang phân tích",
  COMPLETED: "Đã phân tích",
  OCR_REQUIRED: "Cần CV có chữ đọc được",
  NEEDS_REVIEW: "Cần kiểm tra",
  FAILED: "Phân tích thất bại",
  PROFILE_NOT_REQUESTED: "Chưa phân tích",
};

export function ProfileCvPanel({ accountId }: { accountId: number | string }) {
  const queryClient = useQueryClient();
  const access = useCurrentAccess();
  const canUpload = access.data?.permissionCodes.includes("CV_UPLOAD") ?? false;
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [removeId, setRemoveId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const queryKey = ["profile-cv", accountId];
  const current = useQuery({
    queryKey,
    queryFn: ({ signal }) => profileCvApi.current(signal),
    enabled: canUpload,
    refetchInterval: ({ state }) =>
      state.data?.status === "QUEUED" || state.data?.status === "SCANNING" ? 2500 : false,
  });
  const upload = useMutation({
    mutationFn: profileCvApi.upload,
    onSuccess: async () => {
      setFile(null);
      if (input.current) input.current.value = "";
      setMessage("Đã tải CV lên. Hệ thống sẽ phân tích trong nền.");
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });
  const remove = useMutation({
    mutationFn: profileCvApi.remove,
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
    onSuccess: () => {
      setRemoveId(null);
      setMessage("Đã bỏ CV. Bạn có thể tải CV mới.");
    },
    onError: () => setRemoveId(null),
  });
  const cv = current.data;

  function selectFile(selected: File | null) {
    setMessage("");
    upload.reset();
    setFile(null);
    if (!selected) return;
    if (!/\.(pdf|docx)$/i.test(selected.name) || selected.size === 0 || selected.size > maxBytes) {
      setMessage("Chọn tệp PDF hoặc DOCX có dung lượng lớn hơn 0 và tối đa 10 MiB.");
      if (input.current) input.current.value = "";
      return;
    }
    setFile(selected);
  }

  return (
    <Card className="gap-3 py-3.5 shadow-xs">
      <CardHeader className="gap-1 px-4 pb-0">
        <CardTitle className="text-sm font-semibold">CV của tôi</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-4">
        {access.isLoading && <p role="status" className="text-sm text-muted-foreground">Đang kiểm tra quyền.</p>}
        {access.isError && (
          <p role="alert" className="text-sm text-destructive">Chưa kiểm tra được quyền tải CV.</p>
        )}
        {!access.isLoading && !access.isError && !canUpload && (
          <p className="text-sm text-muted-foreground">Tài khoản của bạn chưa được cấp quyền tải CV.</p>
        )}
        {canUpload && (
          <>
            {current.isSuccess && cv === null && (
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (file && !upload.isPending) upload.mutate(file);
                }}
              >
                <Label htmlFor="profile-cv-file">Chọn CV</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="profile-cv-file"
                    ref={input}
                    type="file"
                    accept=".pdf,.docx"
                    aria-describedby="profile-cv-limit"
                    disabled={upload.isPending}
                    onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
                  />
                  <Button type="submit" disabled={!file || upload.isPending}>
                    <Upload className="size-4" />
                    {upload.isPending ? "Đang tải lên…" : "Tải CV lên"}
                  </Button>
                </div>
                <p id="profile-cv-limit" className="text-xs text-muted-foreground">PDF hoặc DOCX, tối đa 10 MiB.</p>
                {message && <p role="status" className="text-sm">{message}</p>}
                {upload.isError && (
                  <p role="alert" className="text-sm text-destructive">
                    {getApiErrorMessage(upload.error, "Không thể tải CV lên. Vui lòng thử lại.")}
                  </p>
                )}
              </form>
            )}
            {current.isPending && <p role="status" className="text-sm text-muted-foreground">Đang tải CV.</p>}
            {current.isError && (
              <div className="flex items-center gap-2">
                <p role="alert" className="text-sm text-destructive">Không tải được CV hiện tại.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void current.refetch()}>Thử lại</Button>
              </div>
            )}
            {cv && (
              <div className="space-y-3 rounded-md border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2">
                    <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="break-all text-sm font-medium">{cv.filename}</p>
                      <time dateTime={cv.uploadedAt} className="text-xs text-muted-foreground">
                        {dateFormat.format(new Date(cv.uploadedAt))}
                      </time>
                    </div>
                  </div>
                  <Badge variant={cv.status === "FAILED" ? "destructive" : "secondary"}>
                    {statusLabel[cv.status] ?? cv.status}
                  </Badge>
                </div>
                {cv.profile && (
                  <details className="text-sm text-muted-foreground">
                    <summary className="cursor-pointer">Xem kết quả phân tích</summary>
                    <p className="mt-2">Kỹ năng: {cv.profile.skills.join(", ") || "Chưa ghi nhận"}</p>
                    {!!cv.profile.projects.length && (
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {cv.profile.projects.map((project, index) => {
                          const dates = [project.startMonth, project.endMonth].filter(Boolean).join(" – ");
                          return (
                            <li key={index}>
                              {project.description}
                              {dates && <span className="ml-2 text-xs">({dates})</span>}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </details>
                )}
                {message && <p role="status" className="text-sm">{message}</p>}
                <Button type="button" variant="outline" size="sm" disabled={remove.isPending} onClick={() => {
                  remove.reset();
                  setMessage("");
                  setRemoveId(cv.documentId);
                }}>Bỏ CV</Button>
                {remove.isError && <p role="alert" className="text-sm text-destructive">
                  {getApiErrorMessage(remove.error, "Không thể bỏ CV. Vui lòng thử lại.")}
                </p>}
              </div>
            )}
            <ConfirmDialog
              open={removeId !== null}
              title="Bỏ CV hiện tại?"
              description="Sau khi bỏ CV này, bạn có thể tải một CV mới."
              confirmLabel="Bỏ CV"
              cancelLabel="Hủy"
              loading={remove.isPending}
              onCancel={() => setRemoveId(null)}
              onConfirm={() => { if (removeId) remove.mutate(removeId); }}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
